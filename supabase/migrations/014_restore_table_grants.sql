-- =========================================================================
-- بوث هب | Booth Hub — Migration 014: استعادة صلاحيات الجداول الأساسية
-- =========================================================================
-- مشاريع Supabase الجديدة لا تمنح anon و authenticated صلاحيات الجداول تلقائياً،
-- فكان المستخدم المسجّل يقرأ فقط (لا ينشئ معرضاً ولا بوثاً)، والزائر لا يقرأ شيئاً.
-- هذا التحديث يعيد الصلاحيات المعتادة، وسياسات RLS تبقى هي التي تحدد الصفوف المسموحة.
-- يُطبّق فقط على الجداول المفعّل فيها RLS، ويحافظ على القيود المقصودة:
--   bookings: الإنشاء عبر create_booth_booking فقط، والتعديل على الحالة فقط (010)
--   platform_admins: مغلق تماماً (012)
--   exhibition_documents: قراءة وإضافة وتعديل بدون حذف، وبدون زائر (013)
--   audit_logs: قراءة فقط، والكتابة من دوال الإدارة
-- قابل لإعادة التشغيل.
-- =========================================================================

BEGIN;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$
DECLARE
  t RECORD;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
      AND c.relname NOT IN ('bookings', 'platform_admins', 'exhibition_documents', 'audit_logs')
  LOOP
    EXECUTE pg_catalog.format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t.relname);
    EXECUTE pg_catalog.format('GRANT SELECT ON public.%I TO anon', t.relname);
  END LOOP;
END $$;

-- الاشتراك في النشرة من أسفل الموقع بدون تسجيل دخول
GRANT INSERT ON public.newsletter_subscribers TO anon;

-- كما في 010
REVOKE ALL ON public.bookings FROM anon;
GRANT SELECT ON public.bookings TO authenticated;
GRANT UPDATE (status, updated_at) ON public.bookings TO authenticated;

GRANT SELECT ON public.audit_logs TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

COMMIT;
