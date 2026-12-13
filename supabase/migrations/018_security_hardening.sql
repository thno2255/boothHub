-- 018: سدّ ثغرات مراجعة الأمان
-- 1. البريد ونوع الحساب في profiles لا يغيّرهما المستخدم (البريد يتبع حساب الدخول دائماً)
-- 2. المنظم لا يقرر حجوزات المعارض التي تديرها المنصة، ولا يغيّر جهة الإدارة بعد الاعتماد
-- 3. إنشاء الجهات عبر الدالة الآمنة فقط
-- 4. رفع صور المعارض داخل مجلد المستخدم فقط
-- 5. تثبيت search_path لدالة إنشاء الملف الشخصي
-- 6. إلغاء معارض التجربة القديمة في القاعدة بدل ملف على الخادم
BEGIN;

-- 1 ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_admin_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_email TEXT;
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  SELECT u.email INTO v_auth_email FROM auth.users u WHERE u.id = NEW.id;

  IF TG_OP = 'INSERT' THEN
    NEW.suspended_at := NULL;
    NEW.suspended_reason := NULL;
    NEW.email := COALESCE(NULLIF(v_auth_email, ''), NEW.email);
  ELSE
    IF (NEW.suspended_at, NEW.suspended_reason) IS DISTINCT FROM (OLD.suspended_at, OLD.suspended_reason) THEN
      RAISE EXCEPTION 'إيقاف الحسابات من صلاحية إدارة المنصة فقط';
    END IF;
    -- البريد من حساب الدخول، ونوع الحساب ثابت بعد التسجيل
    NEW.email := COALESCE(NULLIF(v_auth_email, ''), OLD.email);
    NEW.account_type := OLD.account_type;
  END IF;
  RETURN NEW;
END;
$$;

-- 2 ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Organizers can decide bookings of own exhibitions" ON public.bookings;
CREATE POLICY "Organizers can decide bookings of own exhibitions"
ON public.bookings FOR UPDATE TO authenticated
USING (
  public.is_exhibition_organizer(exhibition_id)
  AND EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = exhibition_id AND e.booking_management = 'organizer')
)
WITH CHECK (
  public.is_exhibition_organizer(exhibition_id)
  AND EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = exhibition_id AND e.booking_management = 'organizer')
  AND status IN ('confirmed', 'rejected', 'cancelled')
);

CREATE OR REPLACE FUNCTION public.guard_booking_management()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.booking_management IS DISTINCT FROM OLD.booking_management
     AND (OLD.review_status = 'approved' OR OLD.status = 'published') THEN
    RAISE EXCEPTION 'جهة إدارة الحجوزات لا تتغير بعد اعتماد المعرض. تواصل مع إدارة المنصة';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_booking_management ON public.exhibitions;
CREATE TRIGGER guard_booking_management
BEFORE UPDATE OF booking_management ON public.exhibitions
FOR EACH ROW EXECUTE FUNCTION public.guard_booking_management();

-- 3 ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can create organization" ON public.organizations;

-- 4 ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Organizers can upload exhibition covers" ON storage.objects;
CREATE POLICY "Organizers can upload exhibition covers"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'exhibitions'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- 5 ---------------------------------------------------------------------------
ALTER FUNCTION public.handle_new_user() SET search_path = '';

-- 6 ---------------------------------------------------------------------------
-- معارض التجربة القديمة: كانت تُلغى من ملف على الخادم عند كل فتح للوحة المنظم
UPDATE public.exhibitions
SET status = 'cancelled', updated_at = pg_catalog.now()
WHERE status <> 'cancelled'
  AND id IN (
    '7acf3dde-268b-4a0e-91e8-37b7f1b7b2dd',
    '7344b7b5-38b1-42fc-94cc-b4c0045df35e',
    '7a5fa51b-4797-4565-a3ab-dc97f4ff9756',
    '14ea5a76-abbb-4014-a516-a604cbba0daa',
    'a7569820-9fc0-4bcd-bb0a-ad37f6d39f37',
    'bde40e86-72c3-47f3-b90f-ed4510e4298b',
    'e06ecf0a-421d-431a-9fb7-72e2405ff77d',
    'd1823810-9069-43fa-bef8-485c95863d98',
    '6581a3d2-28c4-49f4-8661-b143d8b21dcd',
    '2401aaf6-817b-4b8f-89e6-ff211fdd091c',
    'db07f0eb-c002-4ac9-8785-85d4b0df5246'
  );

COMMIT;
