-- =========================================================================
-- بوث هب | Booth Hub — Migration 016: تصميم القاعة
-- =========================================================================
--   - exhibition_plans.layout: الممرات والمداخل والمخارج وخدمات القاعة (JSON يرسمه المنظم)
--   - exhibition_plans.plan_mode: «مخطط» أو «قائمة» (كان يُحفظ في ملف على الخادم ويضيع مع كل نشر)
--   - exhibition_plans.background_url: صورة المخطط الجاهز التي يرسم المنظم فوقها (مخزن hall-plans العام)
--   - booths.open_sides: الأضلاع المفتوحة لكل بوث (أمام/خلف/يمين/يسار)
--   - صلاحيات الجدول: المنظم يحفظ مخطط معرضه (لم تكن موجودة، فكانت أبعاد القاعة لا تُحفظ)،
--     والزائر يقرأ مخطط المعرض المنشور فقط.
-- قابل لإعادة التشغيل.
-- =========================================================================

BEGIN;

ALTER TABLE public.exhibition_plans
  ADD COLUMN IF NOT EXISTS layout JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS plan_mode TEXT,
  ADD COLUMN IF NOT EXISTS background_url TEXT,
  ADD COLUMN IF NOT EXISTS background_opacity NUMERIC NOT NULL DEFAULT 0.55;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'exhibition_plans_plan_mode_check') THEN
    ALTER TABLE public.exhibition_plans
      ADD CONSTRAINT exhibition_plans_plan_mode_check CHECK (plan_mode IS NULL OR plan_mode IN ('floorplan', 'list'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'exhibition_plans_layout_object') THEN
    ALTER TABLE public.exhibition_plans
      ADD CONSTRAINT exhibition_plans_layout_object CHECK (pg_catalog.jsonb_typeof(layout) = 'object');
  END IF;
END $$;

-- مخطط واحد لكل معرض (يُبقي الأحدث إن وُجد تكرار قديم)
DELETE FROM public.exhibition_plans p
USING public.exhibition_plans q
WHERE p.exhibition_id = q.exhibition_id AND p.created_at < q.created_at;
CREATE UNIQUE INDEX IF NOT EXISTS exhibition_plans_one_per_exhibition ON public.exhibition_plans (exhibition_id);

ALTER TABLE public.booths
  ADD COLUMN IF NOT EXISTS open_sides TEXT[] NOT NULL DEFAULT ARRAY['front']::TEXT[];

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'booths_open_sides_valid') THEN
    ALTER TABLE public.booths
      ADD CONSTRAINT booths_open_sides_valid
      CHECK (open_sides <@ ARRAY['front', 'back', 'left', 'right']::TEXT[] AND pg_catalog.cardinality(open_sides) BETWEEN 1 AND 4);
  END IF;
END $$;

-- صلاحيات المخطط
DROP POLICY IF EXISTS "Plans: anyone reads plans of published exhibitions" ON public.exhibition_plans;
CREATE POLICY "Plans: anyone reads plans of published exhibitions"
ON public.exhibition_plans FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = exhibition_id AND e.status = 'published'));

DROP POLICY IF EXISTS "Plans: organizers read own" ON public.exhibition_plans;
CREATE POLICY "Plans: organizers read own"
ON public.exhibition_plans FOR SELECT TO authenticated
USING (public.is_exhibition_organizer(exhibition_id));

DROP POLICY IF EXISTS "Plans: organizers create" ON public.exhibition_plans;
CREATE POLICY "Plans: organizers create"
ON public.exhibition_plans FOR INSERT TO authenticated
WITH CHECK (public.is_exhibition_organizer(exhibition_id));

DROP POLICY IF EXISTS "Plans: organizers update" ON public.exhibition_plans;
CREATE POLICY "Plans: organizers update"
ON public.exhibition_plans FOR UPDATE TO authenticated
USING (public.is_exhibition_organizer(exhibition_id))
WITH CHECK (public.is_exhibition_organizer(exhibition_id));

DROP POLICY IF EXISTS "Plans: organizers delete" ON public.exhibition_plans;
CREATE POLICY "Plans: organizers delete"
ON public.exhibition_plans FOR DELETE TO authenticated
USING (public.is_exhibition_organizer(exhibition_id));

-- صور المخططات الجاهزة: عامة للعرض، والرفع داخل مجلد المستخدم فقط
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('hall-plans', 'hall-plans', true, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = true, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Hall plans: upload to own folder" ON storage.objects;
CREATE POLICY "Hall plans: upload to own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'hall-plans' AND (storage.foldername(name))[1] = auth.uid()::TEXT);

GRANT SELECT ON public.exhibition_plans TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exhibition_plans TO authenticated;

COMMIT;
