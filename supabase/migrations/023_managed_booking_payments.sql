-- 023: الحجوزات التي يديرها فريق بوث هب — عربون ثم باقي المبلغ بتحويل بنكي وإيصال
--
-- المسار (للمعارض booking_management = 'platform' فقط):
--   1. العارض يرسل الطلب (pending) كما كان.
--   2. الفريق يقبل الطلب: يبقى pending مع payment_stage = 'awaiting_deposit'، ويُحجز البوث له،
--      ويُحسب العربون من نسبة المعرض، وله موعد. لا ينتهي بعد 3 أيام مثل الطلب العادي.
--   3. العارض يحوّل لحساب بوث هب ويرفع الإيصال. الفريق يتحقق: يتأكد الحجز (confirmed / deposit_paid).
--   4. قبل موعد التسديد (بداية المعرض ناقص balance_due_days) يرفع إيصال الباقي، والفريق يتحقق: paid_in_full.
--   5. تذكيرات آلية قبل المواعيد. المتأخر لا يُلغى تلقائياً: الفريق يقرر.
-- المعارض التي يديرها المنظم لا يتغير فيها شيء.
-- لا تعديل على سياسات الجداول الموجودة. الأعمدة الجديدة لا تُعدّل إلا من الدوال أدناه
-- (صلاحية التعديل المباشر على bookings محصورة في status و updated_at و decision_note منذ 017).
BEGIN;

-- 1. شروط الدفع لكل معرض (يضبطها فريق المنصة فقط) -------------------------------
ALTER TABLE public.exhibitions
  ADD COLUMN IF NOT EXISTS deposit_percent NUMERIC(5,2) NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS deposit_due_days INT NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS balance_due_days INT NOT NULL DEFAULT 7;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'exhibitions_payment_terms_check') THEN
    ALTER TABLE public.exhibitions ADD CONSTRAINT exhibitions_payment_terms_check CHECK (
      deposit_percent > 0 AND deposit_percent <= 100
      AND deposit_due_days BETWEEN 1 AND 14
      AND balance_due_days BETWEEN 0 AND 60
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.guard_payment_terms()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.deposit_percent := 30;
    NEW.deposit_due_days := 3;
    NEW.balance_due_days := 7;
  ELSIF (NEW.deposit_percent, NEW.deposit_due_days, NEW.balance_due_days)
        IS DISTINCT FROM (OLD.deposit_percent, OLD.deposit_due_days, OLD.balance_due_days) THEN
    RAISE EXCEPTION 'PAYMENT_TERMS: شروط الدفع يحددها فريق بوث هب';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_payment_terms ON public.exhibitions;
CREATE TRIGGER guard_payment_terms
BEFORE INSERT OR UPDATE ON public.exhibitions
FOR EACH ROW EXECUTE FUNCTION public.guard_payment_terms();

CREATE OR REPLACE FUNCTION public.admin_set_payment_terms(p_exhibition UUID, p_deposit_percent NUMERIC, p_deposit_due_days INT, p_balance_due_days INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  UPDATE public.exhibitions
  SET deposit_percent = p_deposit_percent,
      deposit_due_days = p_deposit_due_days,
      balance_due_days = p_balance_due_days,
      updated_at = pg_catalog.now()
  WHERE id = p_exhibition;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: exhibition not found';
  END IF;
  PERFORM public.write_audit_log('exhibition.payment_terms', 'exhibition', p_exhibition::TEXT,
    pg_catalog.jsonb_build_object('deposit_percent', p_deposit_percent, 'deposit_due_days', p_deposit_due_days, 'balance_due_days', p_balance_due_days));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_payment_terms(UUID, NUMERIC, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_payment_terms(UUID, NUMERIC, INT, INT) TO authenticated;

-- 2. حساب بوث هب البنكي (صف واحد) ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_bank_account (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  bank_name TEXT NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(bank_name)) BETWEEN 2 AND 100),
  account_name TEXT NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(account_name)) BETWEEN 2 AND 150),
  iban TEXT NOT NULL CHECK (iban ~ '^SA[0-9]{22}$'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.platform_bank_account ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_bank_account FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.platform_bank_account TO authenticated;
DROP POLICY IF EXISTS "Bank account: signed-in users read" ON public.platform_bank_account;
CREATE POLICY "Bank account: signed-in users read"
ON public.platform_bank_account FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.admin_set_bank_account(p_bank_name TEXT, p_account_name TEXT, p_iban TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_iban TEXT := pg_catalog.upper(pg_catalog.regexp_replace(COALESCE(p_iban, ''), '\s', '', 'g'));
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  INSERT INTO public.platform_bank_account (id, bank_name, account_name, iban, updated_at, updated_by)
  VALUES (true, pg_catalog.btrim(p_bank_name), pg_catalog.btrim(p_account_name), v_iban, pg_catalog.now(), auth.uid())
  ON CONFLICT (id) DO UPDATE SET
    bank_name = EXCLUDED.bank_name,
    account_name = EXCLUDED.account_name,
    iban = EXCLUDED.iban,
    updated_at = EXCLUDED.updated_at,
    updated_by = EXCLUDED.updated_by;
  PERFORM public.write_audit_log('platform.bank_account', 'platform', 'bank_account',
    pg_catalog.jsonb_build_object('iban_last4', pg_catalog.right(v_iban, 4)));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_bank_account(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_bank_account(TEXT, TEXT, TEXT) TO authenticated;

-- 3. حالة الدفع في الحجز ------------------------------------------------------------
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS payment_stage TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC,
  ADD COLUMN IF NOT EXISTS deposit_due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS balance_due_date DATE,
  ADD COLUMN IF NOT EXISTS amount_paid NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deposit_reminded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS balance_reminded_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'bookings_payment_stage_check') THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_payment_stage_check
      CHECK (payment_stage IN ('none', 'awaiting_deposit', 'deposit_paid', 'paid_in_full'));
  END IF;
END $$;

-- 4. الإيصالات والمدفوعات -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('deposit', 'balance')),
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  receipt_file TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'verified', 'rejected')),
  note TEXT CHECK (note IS NULL OR pg_catalog.length(note) <= 500),
  submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS booking_payments_booking_idx ON public.booking_payments (booking_id);
-- إيصال واحد قيد المراجعة لكل حجز ونوع
CREATE UNIQUE INDEX IF NOT EXISTS booking_payments_one_open_idx ON public.booking_payments (booking_id, kind) WHERE status = 'submitted';

ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.booking_payments TO authenticated;
DROP POLICY IF EXISTS "Booking payments: exhibitor, organizer or admin reads" ON public.booking_payments;
CREATE POLICY "Booking payments: exhibitor, organizer or admin reads"
ON public.booking_payments FOR SELECT TO authenticated
USING (
  public.is_platform_admin()
  OR EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_id
      AND (b.exhibitor_id = auth.uid() OR public.is_exhibition_organizer(b.exhibition_id))
  )
);

-- إشعار كل أدمن للمنصة (داخلية)
CREATE OR REPLACE FUNCTION public.notify_platform_admins(p_title TEXT, p_message TEXT, p_type TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT a.user_id, p_title, p_message, p_type FROM public.platform_admins a;
$$;
REVOKE ALL ON FUNCTION public.notify_platform_admins(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- تطبيق دفعة مقبولة على الحجز (داخلية): العربون يؤكد الحجز، واكتمال المبلغ يُنهي الدفع
CREATE OR REPLACE FUNCTION public.apply_verified_payment(p_booking UUID, p_kind TEXT, p_amount NUMERIC)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total NUMERIC;
  v_paid NUMERIC;
  v_status TEXT;
  v_stage TEXT;
BEGIN
  SELECT total_amount, amount_paid + COALESCE(p_amount, 0), status
  INTO v_total, v_paid, v_status
  FROM public.bookings WHERE id = p_booking;

  v_stage := CASE WHEN v_paid >= v_total THEN 'paid_in_full'
                  WHEN p_kind = 'deposit' THEN 'deposit_paid'
                  ELSE 'deposit_paid' END;

  UPDATE public.bookings
  SET amount_paid = v_paid,
      payment_stage = v_stage,
      status = CASE WHEN v_status = 'pending' THEN 'confirmed' ELSE status END,
      updated_at = pg_catalog.now()
  WHERE id = p_booking;
  RETURN v_stage;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_verified_payment(UUID, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;

-- 4أ. الفريق يقبل طلب حجز في معرض يديره ويطلب العربون
CREATE OR REPLACE FUNCTION public.admin_accept_managed_booking(p_booking UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_deposit NUMERIC;
  v_due TIMESTAMPTZ;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT b.id, b.status, b.payment_stage, b.total_amount, b.exhibitor_id, b.booking_reference,
         e.booking_management, e.deposit_percent, e.deposit_due_days, e.balance_due_days, e.start_date, e.title,
         bo.booth_number
  INTO v
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  LEFT JOIN public.booths bo ON bo.id = b.booth_id
  WHERE b.id = p_booking
  FOR UPDATE OF b;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: booking not found';
  END IF;
  IF v.booking_management <> 'platform' THEN
    RAISE EXCEPTION 'PAYMENT: not managed by the platform';
  END IF;
  IF v.status <> 'pending' OR v.payment_stage <> 'none' THEN
    RAISE EXCEPTION 'PAYMENT: already handled';
  END IF;

  v_deposit := pg_catalog.round(v.total_amount * v.deposit_percent / 100, 2);
  v_due := pg_catalog.now() + pg_catalog.make_interval(days => v.deposit_due_days);

  UPDATE public.bookings
  SET payment_stage = 'awaiting_deposit',
      accepted_at = pg_catalog.now(),
      deposit_amount = v_deposit,
      deposit_due_at = v_due,
      balance_due_date = v.start_date - v.balance_due_days,
      updated_at = pg_catalog.now()
  WHERE id = p_booking;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (v.exhibitor_id, 'قُبل طلبك: حوّل العربون',
    'قبل فريق بوث هب طلب حجز البوث ' || COALESCE(v.booth_number, '') || ' في «' || COALESCE(v.title, '') || '» (' || v.booking_reference || '). ' ||
    'حوّل العربون ' || v_deposit || ' ريال وارفع الإيصال من لوحتك قبل ' ||
    pg_catalog.to_char(v_due AT TIME ZONE 'Asia/Riyadh', 'YYYY-MM-DD') || ' ليتأكد الحجز.', 'success');

  PERFORM public.write_audit_log('booking.accepted', 'booking', p_booking::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'deposit', v_deposit));
  RETURN pg_catalog.jsonb_build_object('deposit_amount', v_deposit, 'deposit_due_at', v_due);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_accept_managed_booking(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_accept_managed_booking(UUID) TO authenticated;

-- 4ب. العارض يرفع إيصال العربون أو الباقي
CREATE OR REPLACE FUNCTION public.submit_booking_payment(p_booking UUID, p_kind TEXT, p_file TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_amount NUMERIC;
  v_id UUID;
BEGIN
  SELECT b.id, b.status, b.payment_stage, b.exhibitor_id, b.total_amount, b.amount_paid, b.deposit_amount,
         b.booking_reference, e.booking_management, e.title
  INTO v
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE b.id = p_booking
  FOR UPDATE OF b;
  IF NOT FOUND OR v.exhibitor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF v.booking_management <> 'platform' THEN
    RAISE EXCEPTION 'PAYMENT: not managed by the platform';
  END IF;
  IF v.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  IF p_kind = 'deposit' THEN
    IF v.payment_stage <> 'awaiting_deposit' THEN RAISE EXCEPTION 'PAYMENT: no deposit is due'; END IF;
    v_amount := v.deposit_amount;
  ELSIF p_kind = 'balance' THEN
    IF v.payment_stage <> 'deposit_paid' THEN RAISE EXCEPTION 'PAYMENT: no balance is due'; END IF;
    v_amount := GREATEST(v.total_amount - v.amount_paid, 0);
  ELSE
    RAISE EXCEPTION 'PAYMENT: unknown payment kind';
  END IF;
  IF NOT public.is_own_document_path(p_file)
     OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'documents' AND o.name = p_file) THEN
    RAISE EXCEPTION 'PAYMENT: receipt not uploaded';
  END IF;

  -- إيصال جديد يحل محل إيصال لم يُراجع بعد
  UPDATE public.booking_payments
  SET receipt_file = p_file, amount = v_amount, created_at = pg_catalog.now()
  WHERE booking_id = p_booking AND kind = p_kind AND status = 'submitted'
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    INSERT INTO public.booking_payments (booking_id, kind, amount, receipt_file, submitted_by)
    VALUES (p_booking, p_kind, v_amount, p_file, auth.uid())
    RETURNING id INTO v_id;
  END IF;

  PERFORM public.notify_platform_admins('وصل إيصال دفع',
    'رفع العارض إيصال ' || CASE p_kind WHEN 'deposit' THEN 'العربون' ELSE 'باقي المبلغ' END ||
    ' (' || v_amount || ' ريال) للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '».', 'info');
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_booking_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_booking_payment(UUID, TEXT, TEXT) TO authenticated;

-- 4ج. الفريق يقبل الإيصال أو يرفضه
CREATE OR REPLACE FUNCTION public.admin_review_booking_payment(p_payment UUID, p_approve BOOLEAN, p_note TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_note TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '');
  v_stage TEXT;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT p.id, p.status AS payment_status, p.kind, p.amount, p.booking_id,
         b.exhibitor_id, b.booking_reference, b.status AS booking_status, e.title
  INTO v
  FROM public.booking_payments p
  JOIN public.bookings b ON b.id = p.booking_id
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE p.id = p_payment
  FOR UPDATE OF p, b;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: receipt not found';
  END IF;
  IF v.payment_status <> 'submitted' THEN
    RAISE EXCEPTION 'PAYMENT: already reviewed';
  END IF;

  IF NOT p_approve THEN
    IF v_note IS NULL OR pg_catalog.length(v_note) < 3 THEN
      RAISE EXCEPTION 'PAYMENT: write the reason';
    END IF;
    UPDATE public.booking_payments
    SET status = 'rejected', note = pg_catalog.left(v_note, 500), reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
    WHERE id = p_payment;
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'لم يُقبل إيصال الدفع',
      'لم يقبل فريق بوث هب إيصال ' || CASE v.kind WHEN 'deposit' THEN 'العربون' ELSE 'باقي المبلغ' END ||
      ' للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». السبب: ' || v_note || ' ارفع إيصالاً صحيحاً من لوحتك.', 'error');
    PERFORM public.write_audit_log('payment.rejected', 'booking', v.booking_id::TEXT,
      pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'reason', v_note));
    RETURN 'rejected';
  END IF;

  IF v.booking_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  UPDATE public.booking_payments
  SET status = 'verified', note = v_note, reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE id = p_payment;
  v_stage := public.apply_verified_payment(v.booking_id, v.kind, v.amount);

  -- تأكيد الحجز يصل للعارض من إشعار تغيير الحالة؛ هنا إشعار اكتمال الدفع فقط
  IF v.kind = 'balance' OR (v_stage = 'paid_in_full' AND v.booking_status = 'confirmed') THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'اكتمل دفع الحجز',
      'استلم فريق بوث هب كامل مبلغ الحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». نراك في المعرض.', 'success');
  END IF;
  PERFORM public.write_audit_log('payment.verified', 'booking', v.booking_id::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'amount', v.amount));
  RETURN v_stage;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_review_booking_payment(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_booking_payment(UUID, BOOLEAN, TEXT) TO authenticated;

-- 4د. الفريق يسجّل دفعة استلمها بدون إيصال على المنصة (مثلاً حوّلها العارض وأرسل الإيصال بالواتساب)
CREATE OR REPLACE FUNCTION public.admin_record_booking_payment(p_booking UUID, p_kind TEXT, p_note TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_amount NUMERIC;
  v_stage TEXT;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT b.id, b.status, b.payment_stage, b.total_amount, b.amount_paid, b.deposit_amount, b.exhibitor_id,
         b.booking_reference, e.booking_management, e.title
  INTO v
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE b.id = p_booking
  FOR UPDATE OF b;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: booking not found';
  END IF;
  IF v.booking_management <> 'platform' THEN
    RAISE EXCEPTION 'PAYMENT: not managed by the platform';
  END IF;
  IF v.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  IF p_kind = 'deposit' AND v.payment_stage = 'awaiting_deposit' THEN
    v_amount := v.deposit_amount;
  ELSIF p_kind = 'balance' AND v.payment_stage = 'deposit_paid' THEN
    v_amount := GREATEST(v.total_amount - v.amount_paid, 0);
  ELSE
    RAISE EXCEPTION 'PAYMENT: nothing of this kind is due';
  END IF;

  -- أي إيصال معلّق من نفس النوع يُعتبر مقبولاً معها
  UPDATE public.booking_payments
  SET status = 'verified', note = NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), ''), reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE booking_id = p_booking AND kind = p_kind AND status = 'submitted';
  IF NOT FOUND THEN
    INSERT INTO public.booking_payments (booking_id, kind, amount, status, note, submitted_by, reviewed_by, reviewed_at)
    VALUES (p_booking, p_kind, v_amount, 'verified', NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), ''), auth.uid(), auth.uid(), pg_catalog.now());
  END IF;
  v_stage := public.apply_verified_payment(p_booking, p_kind, v_amount);

  IF p_kind = 'balance' OR (v_stage = 'paid_in_full' AND v.status = 'confirmed') THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'اكتمل دفع الحجز',
      'استلم فريق بوث هب كامل مبلغ الحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». نراك في المعرض.', 'success');
  END IF;
  PERFORM public.write_audit_log('payment.recorded', 'booking', p_booking::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', p_kind, 'amount', v_amount));
  RETURN v_stage;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_record_booking_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_record_booking_payment(UUID, TEXT, TEXT) TO authenticated;

-- 5. الصيانة الدورية: الطلب المقبول بانتظار العربون لا ينتهي بعد 3 أيام، وتذكيرات المواعيد ---------
CREATE OR REPLACE FUNCTION public.run_booking_housekeeping()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired INT;
  v_completed INT;
  v_deposit_reminders INT;
  v_balance_reminders INT;
BEGIN
  UPDATE public.bookings b
  SET status = 'expired',
      updated_at = pg_catalog.now(),
      decision_note = CASE WHEN e.start_date <= public.today_riyadh()
                           THEN 'بدأ المعرض قبل الرد على الطلب'
                           ELSE 'انتهت مهلة الرد (3 أيام)' END
  FROM public.exhibitions e
  WHERE e.id = b.exhibition_id
    AND b.status = 'pending'
    AND ((b.payment_stage = 'none' AND b.created_at < pg_catalog.now() - INTERVAL '3 days')
         OR e.start_date <= public.today_riyadh());
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  UPDATE public.exhibitions
  SET status = 'completed', updated_at = pg_catalog.now()
  WHERE status = 'published' AND end_date < public.today_riyadh();
  GET DIAGNOSTICS v_completed = ROW_COUNT;

  -- باقي يوم أو أقل على موعد العربون، ولم يُرفع إيصال
  WITH due AS (
    UPDATE public.bookings b
    SET deposit_reminded_at = pg_catalog.now()
    FROM public.exhibitions e
    WHERE e.id = b.exhibition_id
      AND b.status = 'pending'
      AND b.payment_stage = 'awaiting_deposit'
      AND b.deposit_reminded_at IS NULL
      AND b.deposit_due_at <= pg_catalog.now() + INTERVAL '1 day'
      AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.kind = 'deposit' AND p.status = 'submitted')
    RETURNING b.exhibitor_id, b.booking_reference, b.deposit_amount, b.deposit_due_at, e.title
  )
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT exhibitor_id, 'تذكير: موعد العربون',
    'موعد تحويل عربون الحجز ' || booking_reference || ' في «' || COALESCE(title, '') || '» (' || deposit_amount || ' ريال) ' ||
    pg_catalog.to_char(deposit_due_at AT TIME ZONE 'Asia/Riyadh', 'YYYY-MM-DD') || '. حوّله وارفع الإيصال من لوحتك.', 'warning'
  FROM due;
  GET DIAGNOSTICS v_deposit_reminders = ROW_COUNT;

  -- 3 أيام أو أقل على موعد تسديد الباقي، ولم يُرفع إيصال
  WITH due AS (
    UPDATE public.bookings b
    SET balance_reminded_at = pg_catalog.now()
    FROM public.exhibitions e
    WHERE e.id = b.exhibition_id
      AND b.status = 'confirmed'
      AND b.payment_stage = 'deposit_paid'
      AND b.balance_reminded_at IS NULL
      AND b.balance_due_date IS NOT NULL
      AND b.balance_due_date - 3 <= public.today_riyadh()
      AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.kind = 'balance' AND p.status = 'submitted')
    RETURNING b.exhibitor_id, b.booking_reference, b.total_amount - b.amount_paid AS remaining, b.balance_due_date, e.title
  )
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT exhibitor_id, 'تذكير: باقي مبلغ الحجز',
    'آخر موعد لتحويل باقي مبلغ الحجز ' || booking_reference || ' في «' || COALESCE(title, '') || '» (' || remaining || ' ريال) هو ' ||
    balance_due_date || '. حوّله وارفع الإيصال من لوحتك.', 'warning'
  FROM due;
  GET DIAGNOSTICS v_balance_reminders = ROW_COUNT;

  RETURN pg_catalog.jsonb_build_object(
    'expired_bookings', v_expired,
    'completed_exhibitions', v_completed,
    'deposit_reminders', v_deposit_reminders,
    'balance_reminders', v_balance_reminders);
END;
$$;
REVOKE ALL ON FUNCTION public.run_booking_housekeeping() FROM PUBLIC, anon, authenticated;

COMMIT;
