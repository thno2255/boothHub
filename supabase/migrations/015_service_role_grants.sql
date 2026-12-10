-- =========================================================================
-- بوث هب | Booth Hub — Migration 015: صلاحيات service_role
-- =========================================================================
-- مثل 014: المشروع الجديد لم يمنح service_role صلاحيات الجداول، فكانت أي قراءة من الخادم
-- بمفتاح الخدمة ترجع «permission denied» (ومنها صفحة مخطط المعرض للمنظم).
-- service_role يتجاوز RLS أصلاً، ومفتاحه لا يُستخدم إلا في الخادم. قابل لإعادة التشغيل.
-- =========================================================================

BEGIN;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- الجداول التي تُنشأ لاحقاً تحصل على نفس الصلاحية لـ service_role تلقائياً
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

COMMIT;
