-- 028: الدفع في المعارض التي يديرها المنظم — العربون مع طلب الحجز لحساب المنظم، والمنظم يتحقق
--
-- المسار (booking_management = 'organizer'):
--   0. المنظم يكمل ملف جهته (الاسم والجوال والبنك واسم الحساب والآيبان) قبل أن ينشئ أي معرض،
--      ويحدد نسبة العربون لمعارضه (10% إلى 100%).
--   1. العارض يرسل طلب الحجز مع وثيقته وإيصال تحويل العربون لحساب المنظم. الحجز يبقى معلقاً.
--   2. المنظم يراجع الوثيقة والإيصال: يقبل فيتحقق العربون ويتأكد الحجز، أو يرفض الإيصال فيرفع
--      العارض إيصالاً صحيحاً خلال 3 أيام، أو يرفض الطلب كله ويرجّع العربون بنفسه.
--   3. قبل المعرض يرفع العارض إيصال باقي المبلغ، والمنظم يتحقق منه. تذكيرات آلية كما في معارض الفريق.
-- المعارض التي يديرها فريق بوث هب لا يتغير فيها شيء.
-- الطلبات القديمة في معارض المنظم (بلا عربون، payment_stage = 'none') تُقبل وتُرفض كما كانت.
-- المعارض المنشورة قبل هذا الملف: إذا لم تضف جهتها حسابها البنكي بعد، تبقى طلباتها بلا عربون
-- (المسار القديم) حتى تضيفه، ويصل الجهة تنبيه بذلك. فلا يتوقف الحجز في معرض قائم.
BEGIN;

-- 1. الحساب البنكي للجهة المنظمة ------------------------------------------------------
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS bank_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_name TEXT,
  ADD COLUMN IF NOT EXISTS iban TEXT;

-- آيبان سعودي صحيح: SA و22 رقماً، ورقم التحقق (mod 97) سليم
CREATE OR REPLACE FUNCTION public.is_valid_saudi_iban(p_iban TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_iban ~ '^SA[0-9]{22}$'
     AND pg_catalog.mod((pg_catalog.substr(p_iban, 5) || '2810' || pg_catalog.substr(p_iban, 3, 2))::NUMERIC, 97) = 1;
$$;

ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_bank_check;
ALTER TABLE public.organizations ADD CONSTRAINT organizations_bank_check CHECK (
  (iban IS NULL OR public.is_valid_saudi_iban(iban))
  AND (bank_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(bank_name)) BETWEEN 2 AND 100)
  AND (bank_account_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(bank_account_name)) BETWEEN 2 AND 150)
);

-- الملف مكتمل: الاسم والجوال وبيانات الحساب البنكي
CREATE OR REPLACE FUNCTION public.organization_profile_complete(p_org UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = p_org
      AND NULLIF(pg_catalog.btrim(o.name), '') IS NOT NULL
      AND NULLIF(pg_catalog.btrim(o.phone), '') IS NOT NULL
      AND NULLIF(pg_catalog.btrim(o.bank_name), '') IS NOT NULL
      AND NULLIF(pg_catalog.btrim(o.bank_account_name), '') IS NOT NULL
      AND o.iban IS NOT NULL
  );
$$;
REVOKE ALL ON FUNCTION public.organization_profile_complete(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.organization_profile_complete(UUID) TO authenticated;

-- تغيير الحساب البنكي يُسجَّل (آخر 4 أرقام فقط)
CREATE OR REPLACE FUNCTION public.audit_organization_bank()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (NEW.iban, NEW.bank_name, NEW.bank_account_name) IS DISTINCT FROM (OLD.iban, OLD.bank_name, OLD.bank_account_name) THEN
    PERFORM public.write_audit_log('organization.bank_account', 'organization', NEW.id::TEXT,
      pg_catalog.jsonb_build_object('iban_last4', pg_catalog.right(COALESCE(NEW.iban, ''), 4),
                                    'previous_last4', pg_catalog.right(COALESCE(OLD.iban, ''), 4)));
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS audit_organization_bank ON public.organizations;
CREATE TRIGGER audit_organization_bank
AFTER UPDATE OF iban, bank_name, bank_account_name ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.audit_organization_bank();

-- 2. لا معرض جديد قبل اكتمال ملف الجهة --------------------------------------------------
CREATE OR REPLACE FUNCTION public.require_complete_organizer_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  IF NOT public.organization_profile_complete(NEW.organization_id) THEN
    RAISE EXCEPTION 'PROFILE_INCOMPLETE: أكمل ملف جهتك (الجوال والحساب البنكي والآيبان) قبل إنشاء معرض';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS require_complete_organizer_profile ON public.exhibitions;
CREATE TRIGGER require_complete_organizer_profile
BEFORE INSERT ON public.exhibitions
FOR EACH ROW EXECUTE FUNCTION public.require_complete_organizer_profile();

-- 3. نسبة العربون: المنظم يحددها لمعارضه، والفريق لمعارضه ---------------------------------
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
    IF NEW.booking_management = 'organizer' THEN
      IF NEW.deposit_percent IS NULL OR NEW.deposit_percent < 10 OR NEW.deposit_percent > 100 THEN
        RAISE EXCEPTION 'DEPOSIT_PERCENT: نسبة العربون من 10%% إلى 100%%';
      END IF;
    ELSE
      NEW.deposit_percent := 30;
    END IF;
    NEW.deposit_due_days := 3;
    NEW.balance_due_days := 7;
    RETURN NEW;
  END IF;

  -- تحويل المعرض لإدارة الفريق (قبل اعتماده) يرجّع شروط الدفع الافتراضية، والفريق يعدّلها
  IF NEW.booking_management = 'platform' AND OLD.booking_management IS DISTINCT FROM 'platform' THEN
    NEW.deposit_percent := 30;
    NEW.deposit_due_days := 3;
    NEW.balance_due_days := 7;
    RETURN NEW;
  END IF;
  IF (NEW.deposit_due_days, NEW.balance_due_days) IS DISTINCT FROM (OLD.deposit_due_days, OLD.balance_due_days) THEN
    RAISE EXCEPTION 'PAYMENT_TERMS: شروط الدفع يحددها فريق بوث هب';
  END IF;
  IF NEW.deposit_percent IS DISTINCT FROM OLD.deposit_percent THEN
    IF NEW.booking_management <> 'organizer' THEN
      RAISE EXCEPTION 'PAYMENT_TERMS: شروط الدفع يحددها فريق بوث هب';
    END IF;
    IF NEW.deposit_percent < 10 OR NEW.deposit_percent > 100 THEN
      RAISE EXCEPTION 'DEPOSIT_PERCENT: نسبة العربون من 10%% إلى 100%%';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 4. بيانات الدفع التي يحتاجها العارض: الحساب ونسبة العربون -----------------------------------
-- لمعارض المنظم فقط (حساب بوث هب في platform_bank_account). يراها أي مستخدم مسجّل للمعرض المنشور،
-- ومن له حجز في المعرض حتى بعد انتهائه، والمنظم والفريق.
CREATE OR REPLACE FUNCTION public.exhibition_payment_details(p_exhibition UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT e.id, e.status, e.booking_management, e.deposit_percent, e.organization_id,
         o.bank_name, o.bank_account_name, o.iban
  INTO v
  FROM public.exhibitions e
  JOIN public.organizations o ON o.id = e.organization_id
  WHERE e.id = p_exhibition;
  IF NOT FOUND OR NOT (
       v.status = 'published'
    OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.exhibition_id = v.id AND b.exhibitor_id = auth.uid())
    OR public.is_exhibition_organizer(v.id)
    OR public.is_platform_admin()) THEN
    RETURN NULL;
  END IF;
  IF v.booking_management <> 'organizer' THEN
    RETURN pg_catalog.jsonb_build_object('managed_by', 'platform');
  END IF;
  RETURN pg_catalog.jsonb_build_object(
    'managed_by', 'organizer',
    'deposit_percent', v.deposit_percent,
    'bank_name', v.bank_name,
    'account_name', v.bank_account_name,
    'iban', v.iban);
END;
$$;
REVOKE ALL ON FUNCTION public.exhibition_payment_details(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exhibition_payment_details(UUID) TO authenticated;

-- 5. طلب الحجز: في معارض المنظم يصل معه إيصال العربون ------------------------------------
DROP FUNCTION IF EXISTS public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.create_booth_booking(
    p_booth_id UUID,
    p_exhibition_id UUID,
    p_organization_name TEXT,
    p_contact_name TEXT,
    p_contact_phone TEXT,
    p_doc_type TEXT,
    p_doc_file TEXT,
    p_tax_cert_file TEXT DEFAULT NULL,
    p_receipt_file TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_booth RECORD;
    v_ex RECORD;
    v_booking_ref TEXT;
    v_booking_id UUID;
    v_deposit NUMERIC;
    v_with_deposit BOOLEAN;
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

    SELECT e.booking_management = 'platform' AS managed, e.deposit_percent, e.start_date, e.balance_due_days,
           e.organization_id, o.iban
    INTO v_ex
    FROM public.exhibitions e
    JOIN public.organizations o ON o.id = e.organization_id
    WHERE e.id = p_exhibition_id AND e.status = 'published';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'هذا المعرض غير متاح للحجز حالياً';
    END IF;

    -- العربون مع الطلب: معارض المنظم التي أضافت جهتها حسابها البنكي. غيرها على المسار القديم
    v_with_deposit := NOT v_ex.managed AND v_ex.iban IS NOT NULL;
    IF v_with_deposit THEN
        IF NOT public.is_own_document_path(p_receipt_file)
           OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'documents' AND o.name = p_receipt_file) THEN
            RAISE EXCEPTION 'PAYMENT: receipt not uploaded';
        END IF;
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

    IF v_with_deposit THEN
        v_deposit := LEAST(pg_catalog.round(v_booth.price * v_ex.deposit_percent / 100, 2), v_booth.price);
    END IF;

    INSERT INTO public.bookings (
        booking_reference, booth_id, exhibition_id, exhibitor_id,
        organization_name, contact_name, contact_phone,
        total_amount, currency, status,
        exhibitor_doc_type, exhibitor_doc_file, tax_cert_file,
        payment_stage, deposit_amount, deposit_due_at, balance_due_date
    ) VALUES (
        v_booking_ref, p_booth_id, p_exhibition_id, v_user_id,
        p_organization_name, p_contact_name, p_contact_phone,
        v_booth.price, v_booth.currency, 'pending',
        p_doc_type, p_doc_file, p_tax_cert_file,
        CASE WHEN v_with_deposit THEN 'awaiting_deposit' ELSE 'none' END,
        v_deposit,
        CASE WHEN v_with_deposit THEN pg_catalog.now() + INTERVAL '3 days' END,
        CASE WHEN v_with_deposit THEN v_ex.start_date - v_ex.balance_due_days END
    ) RETURNING id INTO v_booking_id;

    IF v_with_deposit THEN
        INSERT INTO public.booking_payments (booking_id, kind, amount, receipt_file, submitted_by)
        VALUES (v_booking_id, CASE WHEN v_deposit >= v_booth.price THEN 'full' ELSE 'deposit' END,
                v_deposit, p_receipt_file, v_user_id);
    END IF;

    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        'تم استلام طلب الحجز',
        CASE WHEN v_ex.managed
          THEN 'وصل طلبك لحجز البوث ' || v_booth.booth_number || '، ويراجع فريق بوث هب وثائقك الحين. بعد القبول يصلك مبلغ العربون لتأكيد الحجز.'
          WHEN v_with_deposit
          THEN 'وصل طلبك لحجز البوث ' || v_booth.booth_number || ' مع إيصال العربون (' || pg_catalog.trim_scale(v_deposit) ||
               ' ريال)، والمنظم يراجع وثيقتك والإيصال الحين. إذا ما قُبل الطلب يرجّع لك المنظم العربون.'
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

REVOKE ALL ON FUNCTION public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 6. لا تأكيد مباشر لطلب فيه عربون قبل التحقق منه، في معارض المنظم أيضاً ----------------------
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
  -- يسري على الجميع حتى المهام الآلية: التأكيد يأتي من قبول دفعة (apply_verified_payment).
  -- الطلبات القديمة في معارض المنظم (بلا عربون) تتأكد مباشرة كما كانت.
  IF OLD.status = 'pending' AND NEW.status = 'confirmed'
     AND COALESCE(NEW.payment_stage, 'none') NOT IN ('deposit_paid', 'paid_in_full')
     AND (COALESCE(NEW.payment_stage, 'none') <> 'none'
          OR EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = NEW.exhibition_id AND e.booking_management = 'platform')) THEN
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

-- 7. الإشعارات: من يستلم المال يُذكر باسمه، والمرفوض يعرف أن عربونه يرجع -------------------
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
  v_who TEXT;
  v_paid BOOLEAN;
BEGIN
  SELECT e.organization_id, e.title, e.booking_management = 'platform'
  INTO v_org, v_title, v_managed
  FROM public.exhibitions e WHERE e.id = NEW.exhibition_id;
  SELECT b.booth_number INTO v_booth FROM public.booths b WHERE b.id = NEW.booth_id;
  v_who := CASE WHEN v_managed THEN 'فريق بوث هب' ELSE 'المنظم' END;

  IF TG_OP = 'INSERT' THEN
    IF v_managed THEN
      PERFORM public.notify_platform_admins('طلب حجز جديد',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference ||
        '. راجع وثائق العارض ثم اقبل الطلب ليصله طلب العربون.', 'info');
      PERFORM public.notify_organization(v_org, 'طلب حجز جديد',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference ||
        '. يراجعه فريق بوث هب ويتابع الدفع.', 'info');
    ELSIF NEW.payment_stage = 'awaiting_deposit' THEN
      PERFORM public.notify_organization(v_org, 'طلب حجز جديد مع عربون',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference ||
        ' مع إيصال عربون ' || pg_catalog.trim_scale(COALESCE(NEW.deposit_amount, 0)) ||
        ' ريال. تأكد أن المبلغ وصل حسابك وراجع الوثيقة، ثم اقبل الطلب أو ارفضه.', 'info');
    ELSE
      PERFORM public.notify_organization(v_org, 'طلب حجز جديد',
        'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference || '.',
        'info');
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    -- في معارض المنظم: هل حوّل العارض شيئاً؟ (مدفوع متحقق منه، أو إيصال لم يُراجع)
    v_paid := NOT v_managed AND (NEW.amount_paid > 0 OR EXISTS (
      SELECT 1 FROM public.booking_payments p WHERE p.booking_id = NEW.id AND p.status = 'submitted'));
    IF NEW.status = 'expired' THEN
      INSERT INTO public.notifications (user_id, title, message, type)
      VALUES (NEW.exhibitor_id, 'انتهى طلب الحجز',
        'انتهى طلب حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ')' ||
        CASE WHEN v_note IS NOT NULL THEN '. السبب: ' || v_note ELSE ' لأن ' || v_who || ' لم يرد عليه.' END ||
        CASE WHEN v_paid THEN ' أي مبلغ حوّلته يرجّعه لك المنظم.' ELSE '' END, 'warning');
      PERFORM public.notify_organization(v_org, 'انتهى طلب بلا رد',
        'انتهى الطلب ' || NEW.booking_reference || ' للبوث ' || COALESCE(v_booth, '') || ' وعاد البوث متاحاً.' ||
        CASE WHEN v_paid THEN ' إذا وصلك من العارض مبلغ فأرجعه له.' ELSE '' END, 'warning');
    ELSIF auth.uid() = NEW.exhibitor_id THEN
      IF NEW.status = 'cancelled' THEN
        PERFORM public.notify_organization(v_org, 'ألغى العارض طلبه',
          'ألغى العارض الحجز ' || NEW.booking_reference || ' للبوث ' || COALESCE(v_booth, '') || '.', 'warning');
      END IF;
    ELSE
      IF NEW.status = 'confirmed' AND NEW.payment_stage IN ('deposit_paid', 'paid_in_full') THEN
        v_extra := CASE WHEN NEW.payment_stage = 'paid_in_full'
          THEN CASE WHEN v_managed THEN ' استلمنا كامل المبلغ، نراك في المعرض.' ELSE ' استلم المنظم كامل المبلغ، نراك في المعرض.' END
          ELSE CASE WHEN v_managed THEN ' استلمنا العربون.' ELSE ' استلم المنظم العربون.' END ||
               ' لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً: الباقي ' ||
               pg_catalog.trim_scale(GREATEST(NEW.total_amount - NEW.amount_paid, 0)) || ' ريال قبل ' ||
               COALESCE(pg_catalog.to_char(NEW.balance_due_date, 'YYYY-MM-DD'), 'بداية المعرض') || '.' ||
               CASE WHEN v_managed THEN '' ELSE ' ارفع إيصاله من لوحتك.' END
        END;
      ELSIF NEW.status IN ('rejected', 'cancelled') AND v_paid THEN
        v_extra := ' أي مبلغ حوّلته يرجّعه لك المنظم.';
      END IF;
      INSERT INTO public.notifications (user_id, title, message, type)
      VALUES (
        NEW.exhibitor_id,
        CASE NEW.status WHEN 'confirmed' THEN 'تأكّد حجزك' WHEN 'rejected' THEN 'لم يُقبل طلب الحجز' ELSE 'أُلغي الحجز' END,
        CASE NEW.status
          WHEN 'confirmed' THEN 'تأكّد حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').'
          WHEN 'rejected' THEN 'لم يُقبل طلب حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').'
          ELSE 'أُلغي حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').'
        END || CASE WHEN v_note IS NOT NULL THEN ' السبب: ' || v_note ELSE '' END || v_extra,
        CASE NEW.status WHEN 'confirmed' THEN 'success' WHEN 'rejected' THEN 'error' ELSE 'warning' END
      );
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

-- 8. العارض يرفع الإيصال (عربون بديل بعد رفض، أو الباقي) في معارض المنظم أيضاً ------------------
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
  v_msg TEXT;
BEGIN
  SELECT b.id, b.status, b.payment_stage, b.exhibitor_id, b.total_amount, b.amount_paid, b.deposit_amount,
         b.booking_reference, e.booking_management, e.title, e.organization_id
  INTO v
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE b.id = p_booking
  FOR UPDATE OF b;
  IF NOT FOUND OR v.exhibitor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'not allowed';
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

  v_msg := 'رفع العارض إيصال ' || CASE p_kind WHEN 'deposit' THEN 'العربون' WHEN 'full' THEN 'كامل المبلغ' ELSE 'باقي المبلغ' END ||
    ' (' || pg_catalog.trim_scale(v_amount) || ' ريال) للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '».';
  IF v.booking_management = 'platform' THEN
    PERFORM public.notify_platform_admins('وصل إيصال دفع', v_msg, 'info');
  ELSE
    PERFORM public.notify_organization(v.organization_id, 'وصل إيصال دفع',
      v_msg || ' تأكد أن المبلغ وصل حسابك ثم اقبل الإيصال من لوحتك.', 'info');
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_booking_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_booking_payment(UUID, TEXT, TEXT) TO authenticated;

-- 9. المنظم يراجع الإيصال: القبول يتحقق الدفعة (ويتأكد الحجز مع العربون)، والرفض يطلب إيصالاً صحيحاً --
-- p_expected_amount: المبلغ الذي رآه المنظم. إذا استبدل العارض الإيصال بمبلغ آخر في اللحظة نفسها يُرفض القبول
CREATE OR REPLACE FUNCTION public.organizer_review_booking_payment(p_payment UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL, p_expected_amount NUMERIC DEFAULT NULL)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_note TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '');
  v_stage TEXT;
  v_label TEXT;
BEGIN
  SELECT p.id, p.status AS payment_status, p.kind, p.amount, p.booking_id,
         b.exhibitor_id, b.booking_reference, b.status AS booking_status, b.payment_stage,
         e.id AS exhibition_id, e.title, e.booking_management
  INTO v
  FROM public.booking_payments p
  JOIN public.bookings b ON b.id = p.booking_id
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE p.id = p_payment
  FOR UPDATE OF p, b;
  IF NOT FOUND OR v.booking_management <> 'organizer' OR NOT public.is_exhibition_organizer(v.exhibition_id) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF v.payment_status <> 'submitted' THEN
    RAISE EXCEPTION 'PAYMENT: already reviewed';
  END IF;
  IF v.booking_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  IF p_expected_amount IS NOT NULL AND v.amount IS DISTINCT FROM p_expected_amount THEN
    RAISE EXCEPTION 'PAYMENT: receipt changed';
  END IF;
  v_label := CASE v.kind WHEN 'deposit' THEN 'العربون' WHEN 'full' THEN 'كامل المبلغ' ELSE 'باقي المبلغ' END;

  IF NOT p_approve THEN
    IF v_note IS NULL OR pg_catalog.length(v_note) < 3 THEN
      RAISE EXCEPTION 'PAYMENT: write the reason';
    END IF;
    UPDATE public.booking_payments
    SET status = 'rejected', note = pg_catalog.left(v_note, 500), reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
    WHERE id = p_payment;
    -- مهلة جديدة لإيصال صحيح، وبعدها ينتهي الطلب تلقائياً
    UPDATE public.bookings
    SET deposit_due_at = CASE WHEN v.kind IN ('deposit', 'full') THEN pg_catalog.now() + INTERVAL '3 days' ELSE deposit_due_at END,
        deposit_reminded_at = CASE WHEN v.kind IN ('deposit', 'full') THEN NULL ELSE deposit_reminded_at END,
        balance_reminded_at = CASE WHEN v.kind = 'balance' THEN NULL ELSE balance_reminded_at END,
        updated_at = pg_catalog.now()
    WHERE id = v.booking_id;
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'لم يُقبل إيصال الدفع',
      'لم يقبل المنظم إيصال ' || v_label || ' للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». السبب: ' || v_note ||
      CASE WHEN v.kind IN ('deposit', 'full') THEN ' ارفع إيصالاً صحيحاً من لوحتك خلال 3 أيام وإلا ينتهي الطلب.' ELSE ' ارفع إيصالاً صحيحاً من لوحتك.' END, 'error');
    PERFORM public.write_audit_log('payment.rejected', 'booking', v.booking_id::TEXT,
      pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'reason', v_note, 'by', 'organizer'));
    RETURN 'rejected';
  END IF;

  IF (v.kind IN ('deposit', 'full') AND v.payment_stage <> 'awaiting_deposit')
     OR (v.kind = 'balance' AND v.payment_stage <> 'deposit_paid') THEN
    RAISE EXCEPTION 'PAYMENT: nothing of this kind is due';
  END IF;
  UPDATE public.booking_payments
  SET status = 'verified', note = v_note, reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE id = p_payment;
  -- قبول العربون يؤكد الحجز المعلق (إشعار التأكيد يصل من تغيير الحالة)
  v_stage := public.apply_verified_payment(v.booking_id, v.kind, v.amount);

  IF v.booking_status = 'confirmed' AND v_stage = 'paid_in_full' THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'اكتمل دفع الحجز',
      'استلم المنظم كامل مبلغ الحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». نراك في المعرض.', 'success');
  END IF;
  PERFORM public.write_audit_log('payment.verified', 'booking', v.booking_id::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'amount', v.amount, 'by', 'organizer'));
  RETURN v_stage;
END;
$$;
REVOKE ALL ON FUNCTION public.organizer_review_booking_payment(UUID, BOOLEAN, TEXT, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.organizer_review_booking_payment(UUID, BOOLEAN, TEXT, NUMERIC) TO authenticated;

-- 9ب. مراجعة الفريق للإيصالات: لمعارض الفريق فقط ---------------------------------------------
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
         b.exhibitor_id, b.booking_reference, b.status AS booking_status, b.payment_stage, e.title, e.booking_management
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
  -- إيصالات معارض المنظم يراجعها المنظم نفسه (organizer_review_booking_payment)
  IF v.booking_management <> 'platform' THEN
    RAISE EXCEPTION 'PAYMENT: not managed by the platform';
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

-- 10. المنظم يفتح إيصالات الحجوزات في معارضه ----------------------------------------------
DROP POLICY IF EXISTS "Documents: organizers read booking receipts" ON storage.objects;
CREATE POLICY "Documents: organizers read booking receipts"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'documents'
  AND EXISTS (
    SELECT 1 FROM public.booking_payments p
    JOIN public.bookings b ON b.id = p.booking_id
    JOIN public.exhibitions e ON e.id = b.exhibition_id
    WHERE p.receipt_file = storage.objects.name
      AND e.booking_management = 'organizer'
      AND public.is_exhibition_organizer(b.exhibition_id)
  )
);

-- 11. المهمة الآلية: طلب في معرض المنظم رُفض إيصاله ولم يُرفع غيره خلال المهلة ينتهي ----------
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
      decision_note = CASE WHEN e.start_date <= public.today_riyadh() THEN 'بدأ المعرض قبل الرد على الطلب'
                           WHEN b.payment_stage = 'awaiting_deposit' THEN 'لم يصل إيصال عربون صحيح في المهلة'
                           ELSE 'انتهت مهلة الرد (3 أيام)' END
  FROM public.exhibitions e
  WHERE e.id = b.exhibition_id
    AND b.status = 'pending'
    AND ((b.payment_stage = 'none' AND b.created_at < pg_catalog.now() - INTERVAL '3 days')
         OR (b.payment_stage = 'awaiting_deposit' AND e.booking_management = 'organizer' AND b.deposit_due_at < pg_catalog.now())
         OR e.start_date <= public.today_riyadh())
    -- A receipt nobody has reviewed yet: leave the decision to whoever reviews it instead of expiring a paid request
    AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.status = 'submitted');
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
      AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.kind IN ('deposit', 'full') AND p.status = 'submitted')
    RETURNING b.exhibitor_id, b.booking_reference, b.deposit_amount, b.deposit_due_at, e.title
  )
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT exhibitor_id, 'تذكير: موعد العربون',
    'موعد تحويل عربون الحجز ' || booking_reference || ' في «' || COALESCE(title, '') || '» (' || pg_catalog.trim_scale(deposit_amount) || ' ريال) ' ||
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
    'آخر موعد لتحويل باقي مبلغ الحجز ' || booking_reference || ' في «' || COALESCE(title, '') || '» (' || pg_catalog.trim_scale(remaining) || ' ريال) هو ' ||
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

-- 12. تنبيه الجهات التي لها معارض منشورة يديرها المنظم ولم تضف حسابها البنكي -----------------
DO $$
DECLARE
  v_org UUID;
BEGIN
  FOR v_org IN
    SELECT DISTINCT e.organization_id FROM public.exhibitions e
    JOIN public.organizations o ON o.id = e.organization_id
    WHERE e.booking_management = 'organizer' AND e.status = 'published' AND o.iban IS NULL
  LOOP
    PERFORM public.notify_organization(v_org, 'أضف حسابك البنكي لاستلام العربون',
      'صار العارض يحوّل العربون لحسابك ويرفع الإيصال مع طلب الحجز، وتتحقق منه قبل القبول. أضف اسم البنك والآيبان من «الإعدادات» في لوحتك. حتى تضيفه تصلك الطلبات بلا عربون كما كانت، ولن تقدر تنشئ معرضاً جديداً.',
      'warning');
  END LOOP;
END $$;

COMMIT;
