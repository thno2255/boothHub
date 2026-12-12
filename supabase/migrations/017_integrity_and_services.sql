-- =========================================================================
-- بوث هب | Booth Hub — Migration 017: سلامة البيانات والخدمات الجديدة
-- =========================================================================
-- يُطبّق بعد 016. قابل لإعادة التشغيل.
--   1. انتقالات حالة الحجز المسموحة فقط (لا يُعاد تأكيد حجز أُلغي أو رُفض)
--   2. سبب قرار الحجز يصل للعارض في الإشعار
--   3. إلغاء المعرض بدالة واحدة: يلغي الحجوزات القائمة فقط ويرجع خطأ حقيقياً عند الفشل
--   4. تعديل بيانات معرض معتمد (المدينة، المقر، التواريخ) يعيده للمراجعة، والترخيص يغطي التواريخ الجديدة
--   5. تاريخ النهاية بعد البداية، والأسعار والمساحات موجبة
--   6. اسم الجهة المعتمدة لا يتغير إلا من الإدارة
--   7. الحساب الموقوف لا يحجز
--   8. إدارة الحجوزات: المنظم بنفسه أو إدارة المنصة (برسوم إضافية)
--   9. رسائل «تواصل معنا»
-- =========================================================================

BEGIN;

-- 1. انتقالات حالة الحجز -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_booking_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF (OLD.status = 'pending' AND NEW.status IN ('confirmed', 'rejected', 'cancelled'))
     OR (OLD.status = 'confirmed' AND NEW.status = 'cancelled') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'لا يمكن تغيير حالة هذا الحجز من «%» إلى «%»', OLD.status, NEW.status;
END;
$$;

DROP TRIGGER IF EXISTS guard_booking_status ON public.bookings;
CREATE TRIGGER guard_booking_status
BEFORE UPDATE OF status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.guard_booking_status();

-- 2. سبب القرار ---------------------------------------------------------------
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS decision_note TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'bookings_decision_note_len') THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_decision_note_len CHECK (decision_note IS NULL OR pg_catalog.length(decision_note) <= 500);
  END IF;
END $$;
GRANT UPDATE (status, updated_at, decision_note) ON public.bookings TO authenticated;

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
  v_note TEXT := NULLIF(pg_catalog.btrim(COALESCE(NEW.decision_note, '')), '');
BEGIN
  SELECT e.organization_id, e.title INTO v_org, v_title FROM public.exhibitions e WHERE e.id = NEW.exhibition_id;
  SELECT b.booth_number INTO v_booth FROM public.booths b WHERE b.id = NEW.booth_id;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_organization(v_org, 'طلب حجز جديد',
      'وصل طلب حجز للبوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» برقم ' || NEW.booking_reference || '.',
      'info');
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF auth.uid() = NEW.exhibitor_id THEN
      IF NEW.status = 'cancelled' THEN
        PERFORM public.notify_organization(v_org, 'ألغى العارض طلبه',
          'ألغى العارض الحجز ' || NEW.booking_reference || ' للبوث ' || COALESCE(v_booth, '') || '.', 'warning');
      END IF;
    ELSE
      INSERT INTO public.notifications (user_id, title, message, type)
      VALUES (
        NEW.exhibitor_id,
        CASE NEW.status WHEN 'confirmed' THEN 'تأكّد حجزك' WHEN 'rejected' THEN 'لم يُقبل طلب الحجز' ELSE 'أُلغي الحجز' END,
        CASE NEW.status
          WHEN 'confirmed' THEN 'تأكّد حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ').'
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

-- 3. إلغاء المعرض --------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_exhibition(p_exhibition UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_title TEXT;
  v_count INT;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.is_exhibition_organizer(p_exhibition) OR public.is_platform_admin()) THEN
    RAISE EXCEPTION 'ليس لديك صلاحية لحذف هذا المعرض';
  END IF;

  SELECT e.title INTO v_title FROM public.exhibitions e WHERE e.id = p_exhibition AND e.status <> 'cancelled' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'المعرض غير موجود أو محذوف مسبقاً';
  END IF;

  -- الحجوزات القائمة فقط؛ المرفوضة والمنتهية تبقى كما هي في السجل
  UPDATE public.bookings SET status = 'cancelled', updated_at = pg_catalog.now()
  WHERE exhibition_id = p_exhibition AND status IN ('pending', 'confirmed');
  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.exhibitions SET status = 'cancelled', updated_at = pg_catalog.now() WHERE id = p_exhibition;

  PERFORM public.write_audit_log('exhibition.cancelled', 'exhibition', p_exhibition::TEXT,
    pg_catalog.jsonb_build_object('title', v_title, 'cancelled_bookings', v_count));
  RETURN pg_catalog.jsonb_build_object('cancelled_bookings', v_count);
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_exhibition(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_exhibition(UUID) TO authenticated;

-- 4 و5. تواريخ المعرض ومراجعة التعديل ------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'exhibitions_dates_order') THEN
    ALTER TABLE public.exhibitions ADD CONSTRAINT exhibitions_dates_order CHECK (end_date >= start_date) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'booths_price_non_negative') THEN
    ALTER TABLE public.booths ADD CONSTRAINT booths_price_non_negative CHECK (price >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'booths_size_positive') THEN
    ALTER TABLE public.booths ADD CONSTRAINT booths_size_positive CHECK (size_sqm > 0 AND width > 0 AND height > 0) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.exhibitions
  ADD COLUMN IF NOT EXISTS booking_management TEXT NOT NULL DEFAULT 'organizer';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'exhibitions_booking_management_check') THEN
    ALTER TABLE public.exhibitions ADD CONSTRAINT exhibitions_booking_management_check CHECK (booking_management IN ('organizer', 'platform'));
  END IF;
END $$;

-- حارس النشر من 013 مع: إعادة المراجعة عند تعديل بيانات أساسية، وتغطية الترخيص للتواريخ
CREATE OR REPLACE FUNCTION public.guard_exhibition_publishing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_approval TEXT;
  v_expiry DATE;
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

    -- تغيير المكان أو التواريخ بعد الاعتماد يحتاج مراجعة جديدة (المعرض يبقى ظاهراً للعارضين)
    IF OLD.review_status = 'approved'
       AND (NEW.city, NEW.venue, NEW.start_date, NEW.end_date) IS DISTINCT FROM (OLD.city, OLD.venue, OLD.start_date, OLD.end_date) THEN
      NEW.review_status := 'pending';
      NEW.review_note := 'عدّل المنظم المكان أو التواريخ بعد الاعتماد';
      NEW.reviewed_at := NULL;
      NEW.reviewed_by := NULL;
    END IF;

    IF NEW.end_date IS DISTINCT FROM OLD.end_date THEN
      SELECT d.license_expiry INTO v_expiry FROM public.exhibition_documents d WHERE d.exhibition_id = NEW.id;
      IF v_expiry IS NOT NULL AND v_expiry < NEW.end_date THEN
        RAISE EXCEPTION 'الترخيص ينتهي في % قبل نهاية المعرض الجديدة. حدّث وثيقة الترخيص أولاً', v_expiry;
      END IF;
    END IF;
  END IF;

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

-- 6. اسم الجهة المعتمدة --------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_organization_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  IF OLD.approval_status = 'approved' AND NEW.name IS DISTINCT FROM OLD.name THEN
    RAISE EXCEPTION 'اسم الجهة المعتمدة يتغير عن طريق إدارة المنصة. راسلنا من صفحة التواصل';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_organization_name ON public.organizations;
CREATE TRIGGER guard_organization_name
BEFORE UPDATE OF name ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.guard_organization_name();

-- 7. الحساب الموقوف لا يحجز -------------------------------------------------
CREATE OR REPLACE FUNCTION public.reject_suspended_booking()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.exhibitor_id AND p.suspended_at IS NOT NULL) THEN
    RAISE EXCEPTION 'حسابك موقوف من إدارة المنصة';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS reject_suspended_booking ON public.bookings;
CREATE TRIGGER reject_suspended_booking
BEFORE INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_booking();

-- 8. الأدمن يقرر في حجوزات المعارض التي تديرها المنصة ---------------------------
DROP POLICY IF EXISTS "Platform admins decide bookings of managed exhibitions" ON public.bookings;
CREATE POLICY "Platform admins decide bookings of managed exhibitions"
ON public.bookings FOR UPDATE TO authenticated
USING (public.is_platform_admin() AND EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = exhibition_id AND e.booking_management = 'platform'))
WITH CHECK (public.is_platform_admin() AND status IN ('confirmed', 'rejected', 'cancelled'));

-- 9. رسائل «تواصل معنا» ------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND pg_catalog.length(email) <= 200),
  phone TEXT CHECK (phone IS NULL OR pg_catalog.length(phone) <= 20),
  topic TEXT NOT NULL DEFAULT 'general' CHECK (topic IN ('general', 'exhibitor', 'organizer', 'managed_service', 'technical', 'other')),
  message TEXT NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(message)) BETWEEN 10 AND 3000),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  handled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contact_messages FROM anon, authenticated;
GRANT SELECT, UPDATE (handled_at) ON public.contact_messages TO authenticated;
GRANT ALL ON public.contact_messages TO service_role;

DROP POLICY IF EXISTS "Contact messages: admins read" ON public.contact_messages;
CREATE POLICY "Contact messages: admins read"
ON public.contact_messages FOR SELECT TO authenticated USING (public.is_platform_admin());
DROP POLICY IF EXISTS "Contact messages: admins mark handled" ON public.contact_messages;
CREATE POLICY "Contact messages: admins mark handled"
ON public.contact_messages FOR UPDATE TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- الإرسال من الخادم بمفتاح الخدمة بعد التحقق وحد الطلبات؛ بريد الأدمنين لإرسال الإشعار
CREATE OR REPLACE FUNCTION public.platform_admin_emails()
RETURNS SETOF TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.email::TEXT FROM public.platform_admins a JOIN auth.users u ON u.id = a.user_id WHERE u.email IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.platform_admin_emails() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_admin_emails() TO service_role;

COMMIT;
