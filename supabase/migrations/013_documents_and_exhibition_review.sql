-- =========================================================================
-- بوث هب | Booth Hub — Migration 013: الوثائق ومراجعة المعارض
-- =========================================================================
-- يُطبّق بعد 012. قابل لإعادة التشغيل.
--   - مخزن ملفات خاص «documents»: كل مستخدم يرفع داخل مجلده فقط، ولا أحد يقرأ إلا صاحبه أو الأدمن.
--     المنظم يفتح وثيقة العارض عبر رابط مؤقت ينشئه الخادم بعد التحقق من صلاحيته.
--   - وثائق المعرض (سجل تجاري، ترخيص، إثبات الموقع، تصريح بلدي) في جدول منفصل غير عام.
--   - كل معرض جديد «بانتظار المراجعة» ولا يُنشر قبل اعتماد الأدمن. المعارض الموجودة تُعتمد تلقائياً.
--   - وثيقة العارض (سجل تجاري / عمل حر / أسر منتجة) إلزامية مع كل طلب حجز.
-- =========================================================================

BEGIN;

-- 0. أعمدة وثيقة العارض في الحجز (قبل سياسات التخزين التي تعتمد عليها)
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS exhibitor_doc_type TEXT
    CHECK (exhibitor_doc_type IN ('commercial_register', 'freelance', 'productive_family')),
  ADD COLUMN IF NOT EXISTS exhibitor_doc_file TEXT,
  ADD COLUMN IF NOT EXISTS tax_cert_file TEXT;

-- 1. مخزن الوثائق الخاص
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('documents', 'documents', false, 10485760,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Documents: upload to own folder" ON storage.objects;
CREATE POLICY "Documents: upload to own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Documents: owner or platform admin reads" ON storage.objects;
CREATE POLICY "Documents: owner or platform admin reads"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'documents' AND ((storage.foldername(name))[1] = auth.uid()::TEXT OR public.is_platform_admin()));

-- المنظم يفتح وثيقة العارض المرفقة بطلب حجز في معرض يديره
DROP POLICY IF EXISTS "Documents: organizers read booking documents" ON storage.objects;
CREATE POLICY "Documents: organizers read booking documents"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'documents'
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE (b.exhibitor_doc_file = storage.objects.name OR b.tax_cert_file = storage.objects.name)
      AND public.is_exhibition_organizer(b.exhibition_id)
  )
);

-- مسار الملف يجب أن يكون داخل مجلد المستخدم نفسه، حتى لا يشير أحد لملف غيره
CREATE OR REPLACE FUNCTION public.is_own_document_path(p_path TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT p_path IS NOT NULL AND pg_catalog.split_part(p_path, '/', 1) = auth.uid()::TEXT
    AND p_path !~ '\.\.';
$$;

-- 2. حالة مراجعة المعرض
ALTER TABLE public.exhibitions
  ADD COLUMN IF NOT EXISTS review_note TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'exhibitions' AND column_name = 'review_status'
  ) THEN
    -- المعارض الموجودة قبل هذا التحديث تُعتبر معتمدة
    ALTER TABLE public.exhibitions
      ADD COLUMN review_status TEXT NOT NULL DEFAULT 'approved'
      CHECK (review_status IN ('pending', 'approved', 'rejected'));
    ALTER TABLE public.exhibitions ALTER COLUMN review_status SET DEFAULT 'pending';
  END IF;
END $$;

-- 3. وثائق المعرض
CREATE TABLE IF NOT EXISTS public.exhibition_documents (
  exhibition_id UUID PRIMARY KEY REFERENCES public.exhibitions(id) ON DELETE CASCADE,
  cr_number TEXT NOT NULL CHECK (pg_catalog.btrim(cr_number) <> ''),
  cr_file TEXT NOT NULL,
  license_number TEXT NOT NULL CHECK (pg_catalog.btrim(license_number) <> ''),
  license_file TEXT NOT NULL,
  license_expiry DATE NOT NULL,
  venue_proof_file TEXT NOT NULL,
  municipal_permit_file TEXT NOT NULL,
  submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.exhibition_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exhibition_documents FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.exhibition_documents TO authenticated;

DROP POLICY IF EXISTS "Exhibition documents: organizers and admins read" ON public.exhibition_documents;
CREATE POLICY "Exhibition documents: organizers and admins read"
ON public.exhibition_documents FOR SELECT TO authenticated
USING (public.is_exhibition_organizer(exhibition_id) OR public.is_platform_admin());

DROP POLICY IF EXISTS "Exhibition documents: organizers submit" ON public.exhibition_documents;
CREATE POLICY "Exhibition documents: organizers submit"
ON public.exhibition_documents FOR INSERT TO authenticated
WITH CHECK (public.is_exhibition_organizer(exhibition_id));

DROP POLICY IF EXISTS "Exhibition documents: organizers update" ON public.exhibition_documents;
CREATE POLICY "Exhibition documents: organizers update"
ON public.exhibition_documents FOR UPDATE TO authenticated
USING (public.is_exhibition_organizer(exhibition_id))
WITH CHECK (public.is_exhibition_organizer(exhibition_id));

-- عند تقديم الوثائق أو تغييرها: تحقق من الملفات والتاريخ، وأعد المعرض للمراجعة
CREATE OR REPLACE FUNCTION public.on_exhibition_documents_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_end DATE;
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF (TG_OP = 'INSERT' OR NEW.cr_file IS DISTINCT FROM OLD.cr_file) AND NOT public.is_own_document_path(NEW.cr_file)
     OR (TG_OP = 'INSERT' OR NEW.license_file IS DISTINCT FROM OLD.license_file) AND NOT public.is_own_document_path(NEW.license_file)
     OR (TG_OP = 'INSERT' OR NEW.venue_proof_file IS DISTINCT FROM OLD.venue_proof_file) AND NOT public.is_own_document_path(NEW.venue_proof_file)
     OR (TG_OP = 'INSERT' OR NEW.municipal_permit_file IS DISTINCT FROM OLD.municipal_permit_file) AND NOT public.is_own_document_path(NEW.municipal_permit_file)
  THEN
    RAISE EXCEPTION 'ملف وثيقة غير صالح. ارفع الملف من جديد';
  END IF;

  SELECT e.end_date INTO v_end FROM public.exhibitions e WHERE e.id = NEW.exhibition_id;
  IF NEW.license_expiry < v_end THEN
    RAISE EXCEPTION 'الترخيص ينتهي قبل نهاية المعرض. ارفع ترخيصاً سارياً حتى %', v_end;
  END IF;

  NEW.submitted_by := auth.uid();
  NEW.updated_at := pg_catalog.now();

  -- السماح لهذا المشغّل وحده بتغيير حالة المراجعة
  PERFORM pg_catalog.set_config('app.exhibition_review_reset', 'on', true);
  UPDATE public.exhibitions
  SET review_status = 'pending', review_note = NULL, reviewed_at = NULL, reviewed_by = NULL,
      status = CASE WHEN status = 'published' THEN 'draft' ELSE status END
  WHERE id = NEW.exhibition_id;
  PERFORM pg_catalog.set_config('app.exhibition_review_reset', 'off', true);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_exhibition_documents_change ON public.exhibition_documents;
CREATE TRIGGER on_exhibition_documents_change
BEFORE INSERT OR UPDATE ON public.exhibition_documents
FOR EACH ROW EXECUTE FUNCTION public.on_exhibition_documents_change();

-- 4. حارس النشر: يضيف شرط اعتماد المعرض نفسه على شروط 012
CREATE OR REPLACE FUNCTION public.guard_exhibition_publishing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_approval TEXT;
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.admin_hidden := false;
    NEW.admin_hidden_reason := NULL;
    NEW.admin_hidden_at := NULL;
    NEW.review_status := 'pending';
    NEW.review_note := NULL;
    NEW.reviewed_at := NULL;
    NEW.reviewed_by := NULL;
  ELSE
    IF (NEW.admin_hidden, NEW.admin_hidden_reason, NEW.admin_hidden_at)
       IS DISTINCT FROM (OLD.admin_hidden, OLD.admin_hidden_reason, OLD.admin_hidden_at) THEN
      RAISE EXCEPTION 'الإخفاء الإداري تغيّره إدارة المنصة فقط';
    END IF;
    IF (NEW.review_status, NEW.review_note, NEW.reviewed_at, NEW.reviewed_by)
       IS DISTINCT FROM (OLD.review_status, OLD.review_note, OLD.reviewed_at, OLD.reviewed_by)
       AND COALESCE(pg_catalog.current_setting('app.exhibition_review_reset', true), 'off') <> 'on' THEN
      RAISE EXCEPTION 'مراجعة المعرض من صلاحية إدارة المنصة فقط';
    END IF;
  END IF;

  -- القيد عند الانتقال إلى «منشور» فقط، حتى لا يُمنع تعديل معرض منشور أصلاً
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    IF NEW.admin_hidden THEN
      RAISE EXCEPTION 'أخفت إدارة المنصة هذا المعرض. تواصل معها لإعادة نشره';
    END IF;
    IF NEW.review_status IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'المعرض بانتظار مراجعة إدارة المنصة لوثائقه، ويُنشر بعد الاعتماد';
    END IF;
    SELECT o.approval_status INTO v_approval FROM public.organizations o WHERE o.id = NEW.organization_id;
    IF v_approval IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'لا يمكن نشر المعرض قبل اعتماد جهتك من إدارة المنصة';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 5. قرار الأدمن في المعرض
CREATE OR REPLACE FUNCTION public.admin_review_exhibition(p_exhibition UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ex RECORD;
  v_published BOOLEAN := false;
BEGIN
  PERFORM public.require_platform_admin();
  IF NOT p_approve AND NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '') IS NULL THEN
    RAISE EXCEPTION 'اكتب سبب الرفض، لأنه يصل للمنظم';
  END IF;

  SELECT e.id, e.title, e.status, e.organization_id INTO v_ex
  FROM public.exhibitions e WHERE e.id = p_exhibition FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'المعرض غير موجود';
  END IF;

  IF p_approve THEN
    IF NOT EXISTS (SELECT 1 FROM public.exhibition_documents d WHERE d.exhibition_id = p_exhibition) THEN
      RAISE EXCEPTION 'المعرض ما فيه وثائق مرفوعة';
    END IF;

    -- اعتماد المعرض يعتمد جهته إذا كانت بانتظار الاعتماد
    UPDATE public.organizations
    SET approval_status = 'approved', reviewed_at = pg_catalog.now(), reviewed_by = auth.uid(), review_note = NULL
    WHERE id = v_ex.organization_id AND approval_status = 'pending';
    IF FOUND THEN
      PERFORM public.write_audit_log('organization.approved', 'organization', v_ex.organization_id::TEXT,
        pg_catalog.jsonb_build_object('via_exhibition', v_ex.title));
    END IF;

    -- المنظم أنشأ المعرض بنية النشر: يُنشر مباشرة إذا كان فيه بوثات
    v_published := v_ex.status = 'draft'
      AND EXISTS (SELECT 1 FROM public.booths b WHERE b.exhibition_id = p_exhibition)
      AND EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = v_ex.organization_id AND o.approval_status = 'approved');

    UPDATE public.exhibitions
    SET review_status = 'approved', review_note = NULL, reviewed_at = pg_catalog.now(), reviewed_by = auth.uid(),
        status = CASE WHEN v_published THEN 'published' ELSE status END
    WHERE id = p_exhibition;

    PERFORM public.notify_organization(v_ex.organization_id, 'اعتُمد معرضك',
      CASE WHEN v_published THEN 'راجعت الإدارة وثائق «' || v_ex.title || '» ونُشر المعرض للعارضين.'
           ELSE 'راجعت الإدارة وثائق «' || v_ex.title || '». تقدر تنشره من لوحة المنظم بعد إضافة البوثات.' END,
      'success');
  ELSE
    UPDATE public.exhibitions
    SET review_status = 'rejected', review_note = pg_catalog.btrim(p_note), reviewed_at = pg_catalog.now(), reviewed_by = auth.uid(),
        status = CASE WHEN status = 'published' THEN 'draft' ELSE status END
    WHERE id = p_exhibition;

    PERFORM public.notify_organization(v_ex.organization_id, 'لم يُعتمد معرضك',
      'راجعت الإدارة وثائق «' || v_ex.title || '». السبب: ' || pg_catalog.btrim(p_note) || '. عدّل الوثائق من لوحة المنظم لإعادة المراجعة.',
      'error');
  END IF;

  PERFORM public.write_audit_log(CASE WHEN p_approve THEN 'exhibition.approved' ELSE 'exhibition.rejected' END,
    'exhibition', p_exhibition::TEXT,
    pg_catalog.jsonb_build_object('title', v_ex.title, 'note', p_note, 'published', v_published));

  RETURN pg_catalog.jsonb_build_object('published', v_published);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_exhibition(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_exhibition(UUID, BOOLEAN, TEXT) TO authenticated;

-- 6. نظرة الأدمن: إضافة عدد المعارض بانتظار المراجعة
CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.require_platform_admin();
  RETURN pg_catalog.jsonb_build_object(
    'users', (SELECT count(*) FROM public.profiles),
    'exhibitors', (SELECT count(*) FROM public.profiles WHERE account_type = 'exhibitor'),
    'organizers', (SELECT count(*) FROM public.profiles WHERE account_type = 'organizer'),
    'new_users_7d', (SELECT count(*) FROM public.profiles WHERE created_at > pg_catalog.now() - interval '7 days'),
    'suspended_users', (SELECT count(*) FROM public.profiles WHERE suspended_at IS NOT NULL),
    'organizations_pending', (SELECT count(*) FROM public.organizations WHERE approval_status = 'pending'),
    'organizations_approved', (SELECT count(*) FROM public.organizations WHERE approval_status = 'approved'),
    'exhibitions_pending_review', (SELECT count(*) FROM public.exhibitions e
                                   WHERE e.review_status = 'pending' AND e.status <> 'cancelled'
                                     AND EXISTS (SELECT 1 FROM public.exhibition_documents d WHERE d.exhibition_id = e.id)),
    'exhibitions_published', (SELECT count(*) FROM public.exhibitions WHERE status = 'published'),
    'exhibitions_total', (SELECT count(*) FROM public.exhibitions WHERE status <> 'cancelled'),
    'exhibitions_admin_hidden', (SELECT count(*) FROM public.exhibitions WHERE admin_hidden),
    'bookings_pending', (SELECT count(*) FROM public.bookings WHERE status = 'pending'),
    'bookings_confirmed', (SELECT count(*) FROM public.bookings WHERE status = 'confirmed'),
    'bookings_total', (SELECT count(*) FROM public.bookings),
    'confirmed_value', (SELECT COALESCE(sum(total_amount), 0) FROM public.bookings WHERE status = 'confirmed'),
    'newsletter', (SELECT count(*) FROM public.newsletter_subscribers WHERE status = 'active')
  );
END;
$$;

-- 7. وثيقة العارض في طلب الحجز

DROP FUNCTION IF EXISTS public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT);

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

    IF NOT EXISTS (
        SELECT 1 FROM public.exhibitions e
        WHERE e.id = p_exhibition_id AND e.status = 'published'
    ) THEN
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
        'وصل طلبك لحجز البوث ' || v_booth.booth_number || '، وهو الحين عند المنظم للمراجعة.',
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

COMMIT;
