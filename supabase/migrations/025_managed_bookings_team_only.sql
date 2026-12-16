-- 025: المعارض التي يديرها فريق بوث هب — الفريق وحده يقرر، ولا تأكيد قبل الدفع، وخيار الدفع الكامل
--
-- المسار (booking_management = 'platform'):
--   1. العارض يرسل الطلب مع وثيقته. يصله أن فريق بوث هب يراجع وثائقه، ويصل الفريقَ إشعار.
--      المنظم يُبلَّغ بالطلب للعلم فقط (لا يقرر فيه منذ 018).
--   2. الفريق يراجع الوثائق ويقبل: يصل العارض طلب العربون، ومعه خيار دفع المبلغ كاملاً،
--      وتنبيه أن البوث لا يُسلَّم إلا بعد الدفع الكامل قبل المعرض.
--   3. العارض يرفع إيصال العربون أو إيصال كامل المبلغ (نوع جديد «full»). الفريق يتحقق فيتأكد الحجز.
--   4. لا يتأكد حجز في هذه المعارض إلا بعد العربون أو الدفع الكامل، حتى لو عدّل أحد الحالة مباشرة.
-- المعارض التي يديرها المنظم لا يتغير فيها شيء. لا تغيير على سياسات الجداول.
BEGIN;

-- 1. نوع دفعة جديد: كامل المبلغ بدل العربون ------------------------------------------
ALTER TABLE public.booking_payments DROP CONSTRAINT IF EXISTS booking_payments_kind_check;
ALTER TABLE public.booking_payments ADD CONSTRAINT booking_payments_kind_check CHECK (kind IN ('deposit', 'balance', 'full'));

-- 2. لا تأكيد قبل الدفع في المعارض التي يديرها الفريق -------------------------------------
CREATE OR REPLACE FUNCTION public.guard_booking_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start DATE;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;
  -- يسري على الجميع حتى المهام الآلية: التأكيد يأتي من قبول دفعة (apply_verified_payment)
  IF OLD.status = 'pending' AND NEW.status = 'confirmed'
     AND COALESCE(NEW.payment_stage, 'none') NOT IN ('deposit_paid', 'paid_in_full')
     AND EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = NEW.exhibition_id AND e.booking_management = 'platform') THEN
    RAISE EXCEPTION 'PAYMENT: confirm after the deposit';
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT ((OLD.status = 'pending' AND NEW.status IN ('confirmed', 'rejected', 'cancelled'))
          OR (OLD.status = 'confirmed' AND NEW.status = 'cancelled')) THEN
    RAISE EXCEPTION 'لا يمكن تغيير حالة هذا الحجز من «%» إلى «%»', OLD.status, NEW.status;
  END IF;

  -- العارض نفسه: الحجز المؤكد يُلغى حتى 7 أيام قبل البداية (الإدارة والمنظم غير مقيدين)
  IF OLD.status = 'confirmed' AND NEW.status = 'cancelled'
     AND auth.uid() = OLD.exhibitor_id AND NOT public.is_platform_admin() THEN
    SELECT e.start_date INTO v_start FROM public.exhibitions e WHERE e.id = OLD.exhibition_id;
    IF v_start IS NOT NULL AND v_start - 7 < public.today_riyadh() THEN
      RAISE EXCEPTION 'CANCEL_CUTOFF: الإلغاء متاح حتى 7 أيام قبل بداية المعرض. تواصل مع المنظم';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 3. الإشعارات: الطلب الجديد يصل للفريق، والتأكيد يذكر شرط الدفع الكامل --------------------
CREATE OR REPLACE FUNCTION public.notify_booking_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_org UUID;
  v_title TEXT;
  v_booth TEXT;
  v_managed BOOLEAN;
  v_note TEXT := NULLIF(pg_catalog.btrim(COALESCE(NEW.decision_note, '')), '');
  v_extra TEXT := '';
BEGIN
  SELECT e.organization_id, e.title, e.booking_management = 'platform'
  INTO v_org, v_title, v_managed
  FROM public.exhibitions e WHERE e.id = NEW.exhibition_id;
  SELECT b.booth_number INTO v_booth FROM public.booths b WHERE b.id = NEW.booth_id;

  IF TG_OP = 'INSERT' THEN
    IF v_managed THEN
      PERFORM public.notify_platform_admins('طلب حجز جديد',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference ||
        '. راجع وثائق العارض ثم اقبل الطلب ليصله طلب العربون.', 'info');
      PERFORM public.notify_organization(v_org, 'طلب حجز جديد',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference ||
        '. يراجعه فريق بوث هب ويتابع الدفع.', 'info');
    ELSE
      PERFORM public.notify_organization(v_org, 'طلب حجز جديد',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference || '.',
        'info');
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'expired' THEN
      INSERT INTO public.notifications (user_id, title, message, type)
      VALUES (NEW.exhibitor_id, 'انتهى طلب الحجز',
        'انتهى طلب حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ') لأن ' ||
        CASE WHEN v_managed THEN 'فريق بوث هب' ELSE 'المنظم' END || ' لم يرد عليه.' ||
        CASE WHEN v_note IS NOT NULL THEN ' السبب: ' || v_note ELSE '' END, 'warning');
      PERFORM public.notify_organization(v_org, 'انتهى طلب بلا رد',
        'انتهى الطلب ' || NEW.booking_reference || ' للبوث ' || COALESCE(v_booth, '') || ' دون رد، وعاد البوث متاحاً.', 'warning');
    ELSIF auth.uid() = NEW.exhibitor_id THEN
      IF NEW.status = 'cancelled' THEN
        PERFORM public.notify_organization(v_org, 'ألغى العارض طلبه',
          'ألغى العارض الحجز ' || NEW.booking_reference || ' للبوث ' || COALESCE(v_booth, '') || '.', 'warning');
      END IF;
    ELSE
      IF NEW.status = 'confirmed' AND v_managed THEN
        v_extra := CASE WHEN NEW.payment_stage = 'paid_in_full'
          THEN ' استلمنا كامل المبلغ، نراك في المعرض.'
          ELSE ' استلمنا العربون. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً: الباقي ' ||
               pg_catalog.trim_scale(GREATEST(NEW.total_amount - NEW.amount_paid, 0)) || ' ريال قبل ' ||
               COALESCE(pg_catalog.to_char(NEW.balance_due_date, 'YYYY-MM-DD'), 'بداية المعرض') || '.'
        END;
      END IF;
      INSERT INTO public.notifications (user_id, title, message, type)
      VALUES (
        NEW.exhibitor_id,
        CASE NEW.status WHEN 'confirmed' THEN 'تأكّد حجزك' WHEN 'rejected' THEN 'لم يُقبل طلب الحجز' ELSE 'أُلغي الحجز' END,
        CASE NEW.status
          WHEN 'confirmed' THEN 'تأكّد حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').' || v_extra
          WHEN 'rejected' THEN 'لم يُقبل طلب حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').'
          ELSE 'أُلغي حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').'
        END || CASE WHEN v_note IS NOT NULL THEN ' السبب: ' || v_note ELSE '' END,
        CASE NEW.status WHEN 'confirmed' THEN 'success' WHEN 'rejected' THEN 'error' ELSE 'warning' END
      );
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

-- 4. رسالة العارض عند إرسال الطلب: في المعارض التي يديرها الفريق، الفريق يراجع الوثائق ------
CREATE OR REPLACE FUNCTION public.create_booth_booking(
    p_booth_id UUID,
    p_exhibition_id UUID,
    p_organization_name TEXT,
    p_contact_name TEXT,
    p_contact_phone TEXT,
    p_doc_type TEXT,
    p_doc_file TEXT,
    p_tax_cert_file TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_booth RECORD;
    v_booking_ref TEXT;
    v_booking_id UUID;
    v_managed BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'المستخدم غير مسجل الدخول';
    END IF;

    IF p_doc_type IS NULL OR p_doc_type NOT IN ('commercial_register', 'freelance', 'productive_family') THEN
        RAISE EXCEPTION 'اختر نوع الوثيقة: سجل تجاري، أو وثيقة عمل حر، أو شهادة أسر منتجة';
    END IF;
    IF NOT public.is_own_document_path(p_doc_file) THEN
        RAISE EXCEPTION 'ارفع ملف الوثيقة قبل إرسال الطلب';
    END IF;
    IF p_tax_cert_file IS NOT NULL AND (p_doc_type <> 'commercial_register' OR NOT public.is_own_document_path(p_tax_cert_file)) THEN
        RAISE EXCEPTION 'ملف الشهادة الضريبية غير صالح';
    END IF;

    IF public.is_exhibition_organizer(p_exhibition_id) THEN
        RAISE EXCEPTION 'لا يمكنك حجز بوث في معرض تديره. يمكنك إدارة البوثات والحجوزات من لوحة تحكم المنظم.';
    END IF;

    SELECT e.booking_management = 'platform' INTO v_managed
    FROM public.exhibitions e
    WHERE e.id = p_exhibition_id AND e.status = 'published';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'هذا المعرض غير متاح للحجز حالياً';
    END IF;

    -- قفل سجل البوث لمنع الحجز المتزامن
    SELECT * INTO v_booth
    FROM public.booths
    WHERE id = p_booth_id AND exhibition_id = p_exhibition_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البوث غير موجود في هذا المعرض';
    END IF;

    IF v_booth.operational_status <> 'operational' THEN
        RAISE EXCEPTION 'البوث غير متاح حالياً للحجز (تحت الصيانة أو مغلق)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.bookings
        WHERE booth_id = p_booth_id AND status IN ('pending', 'confirmed')
    ) THEN
        RAISE EXCEPTION 'عذراً، هذا البوث محجوز بالفعل أو قيد المراجعة';
    END IF;

    v_booking_ref := 'BH-' || pg_catalog.to_char(pg_catalog.now(), 'YYMM') || '-'
        || pg_catalog.upper(pg_catalog.substr(pg_catalog.md5(pg_catalog.random()::TEXT), 1, 6));

    INSERT INTO public.bookings (
        booking_reference, booth_id, exhibition_id, exhibitor_id,
        organization_name, contact_name, contact_phone,
        total_amount, currency, status,
        exhibitor_doc_type, exhibitor_doc_file, tax_cert_file
    ) VALUES (
        v_booking_ref, p_booth_id, p_exhibition_id, v_user_id,
        p_organization_name, p_contact_name, p_contact_phone,
        v_booth.price, v_booth.currency, 'pending',
        p_doc_type, p_doc_file, p_tax_cert_file
    ) RETURNING id INTO v_booking_id;

    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        'تم استلام طلب الحجز',
        CASE WHEN v_managed
          THEN 'وصل طلبك لحجز البوث ' || v_booth.booth_number || '، ويراجع فريق بوث هب وثائقك الحين. بعد القبول يصلك مبلغ العربون لتأكيد الحجز.'
          ELSE 'وصل طلبك لحجز البوث ' || v_booth.booth_number || '، وهو الحين عند المنظم للمراجعة.'
        END,
        'success'
    );

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'booking_id', v_booking_id,
        'booking_reference', v_booking_ref
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 5. القبول بعد مراجعة الوثائق: العربون أو المبلغ كاملاً، والتسليم بعد الدفع الكامل -----------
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
  PERFORM public.require_admin_permission('bookings');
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
    'راجع فريق بوث هب وثائقك وقبل طلب حجز البوث ' || COALESCE(v.booth_number, '') || ' في «' || COALESCE(v.title, '') || '» (' || v.booking_reference || '). ' ||
    'ادفع العربون ' || pg_catalog.trim_scale(v_deposit) || ' ريال لتأكيد الطلب، أو ادفع المبلغ كاملاً ' || pg_catalog.trim_scale(v.total_amount) ||
    ' ريال، وارفع الإيصال من لوحتك قبل ' || pg_catalog.to_char(v_due AT TIME ZONE 'Asia/Riyadh', 'YYYY-MM-DD') ||
    '. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً قبل المعرض.', 'success');

  PERFORM public.write_audit_log('booking.accepted', 'booking', p_booking::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'deposit', v_deposit));
  RETURN pg_catalog.jsonb_build_object('deposit_amount', v_deposit, 'deposit_due_at', v_due);
END;
$$;

-- 6. العارض يرفع إيصال العربون أو كامل المبلغ أو الباقي --------------------------------------
-- العربون والمبلغ الكامل خانة واحدة: إيصال جديد لأيهما يحل محل إيصال لم يُراجع بعد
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
  IF p_kind IN ('deposit', 'full') THEN
    IF v.payment_stage <> 'awaiting_deposit' THEN RAISE EXCEPTION 'PAYMENT: no deposit is due'; END IF;
    v_amount := CASE p_kind WHEN 'deposit' THEN v.deposit_amount ELSE GREATEST(v.total_amount - v.amount_paid, 0) END;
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

  UPDATE public.booking_payments
  SET kind = p_kind, receipt_file = p_file, amount = v_amount, created_at = pg_catalog.now()
  WHERE booking_id = p_booking AND status = 'submitted'
    AND kind = ANY (CASE WHEN p_kind = 'balance' THEN ARRAY['balance'] ELSE ARRAY['deposit', 'full'] END)
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    INSERT INTO public.booking_payments (booking_id, kind, amount, receipt_file, submitted_by)
    VALUES (p_booking, p_kind, v_amount, p_file, auth.uid())
    RETURNING id INTO v_id;
  END IF;

  PERFORM public.notify_platform_admins('وصل إيصال دفع',
    'رفع العارض إيصال ' || CASE p_kind WHEN 'deposit' THEN 'العربون' WHEN 'full' THEN 'كامل المبلغ' ELSE 'باقي المبلغ' END ||
    ' (' || pg_catalog.trim_scale(v_amount) || ' ريال) للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '».', 'info');
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_booking_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_booking_payment(UUID, TEXT, TEXT) TO authenticated;

-- 7. مراجعة الإيصال: يُقبل فقط إذا كان نوعه هو المطلوب الآن ---------------------------------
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
  PERFORM public.require_admin_permission('payments');
  SELECT p.id, p.status AS payment_status, p.kind, p.amount, p.booking_id,
         b.exhibitor_id, b.booking_reference, b.status AS booking_status, b.payment_stage, e.title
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
      'لم يقبل فريق بوث هب إيصال ' || CASE v.kind WHEN 'deposit' THEN 'العربون' WHEN 'full' THEN 'كامل المبلغ' ELSE 'باقي المبلغ' END ||
      ' للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». السبب: ' || v_note || ' ارفع إيصالاً صحيحاً من لوحتك.', 'error');
    PERFORM public.write_audit_log('payment.rejected', 'booking', v.booking_id::TEXT,
      pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'reason', v_note));
    RETURN 'rejected';
  END IF;

  IF v.booking_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  IF (v.kind IN ('deposit', 'full') AND v.payment_stage <> 'awaiting_deposit')
     OR (v.kind = 'balance' AND v.payment_stage <> 'deposit_paid') THEN
    RAISE EXCEPTION 'PAYMENT: nothing of this kind is due';
  END IF;
  UPDATE public.booking_payments
  SET status = 'verified', note = v_note, reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE id = p_payment;
  v_stage := public.apply_verified_payment(v.booking_id, v.kind, v.amount);

  -- تأكيد الحجز يصل للعارض من إشعار تغيير الحالة؛ هنا إشعار اكتمال الدفع لحجز كان مؤكداً
  IF v.booking_status = 'confirmed' AND v_stage = 'paid_in_full' THEN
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

-- 8. تسجيل دفعة وصلت خارج المنصة: العربون أو كامل المبلغ أو الباقي ---------------------------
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
  v_note TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '');
BEGIN
  PERFORM public.require_admin_permission('payments');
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
  ELSIF p_kind = 'full' AND v.payment_stage = 'awaiting_deposit' THEN
    v_amount := GREATEST(v.total_amount - v.amount_paid, 0);
  ELSIF p_kind = 'balance' AND v.payment_stage = 'deposit_paid' THEN
    v_amount := GREATEST(v.total_amount - v.amount_paid, 0);
  ELSE
    RAISE EXCEPTION 'PAYMENT: nothing of this kind is due';
  END IF;

  -- إيصال معلّق في نفس الخانة يُعتبر هو الدفعة المسجلة
  UPDATE public.booking_payments
  SET status = 'verified', kind = p_kind, amount = v_amount, note = v_note, reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE booking_id = p_booking AND status = 'submitted'
    AND kind = ANY (CASE WHEN p_kind = 'balance' THEN ARRAY['balance'] ELSE ARRAY['deposit', 'full'] END);
  IF NOT FOUND THEN
    INSERT INTO public.booking_payments (booking_id, kind, amount, status, note, submitted_by, reviewed_by, reviewed_at)
    VALUES (p_booking, p_kind, v_amount, 'verified', v_note, auth.uid(), auth.uid(), pg_catalog.now());
  END IF;
  v_stage := public.apply_verified_payment(p_booking, p_kind, v_amount);

  IF v.status = 'confirmed' AND v_stage = 'paid_in_full' THEN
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

COMMIT;
