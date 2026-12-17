-- 027: البوثات تُقرأ حسب حالة المعرض، والاشتراك في النشرة البريدية من السيرفر فقط
--
-- 1. البوثات كانت تُقرأ لأي أحد (USING true)، حتى بوثات معرض مسودة أو ملغي ما نُشر، بأسعارها.
--    صارت:
--    - الزائر وأي مستخدم: بوثات المعارض المنشورة فقط (مثل مخطط القاعة exhibition_plans في 016).
--    - العارض: بوثات المعارض اللي حجز فيها، حتى بعد انتهائها أو إلغائها (رقم بوثه في حجوزاته
--      و«موقعي في المعرض»).
--    - المنظم والفريق: بسياساتهم الحالية بدون تغيير («Organizers can manage booths» و
--      «Platform admins can read all»).
-- 2. النشرة البريدية: الإضافة كانت مفتوحة للزوار مباشرة عبر الواجهة البرمجية بدون أي حد.
--    صارت من السيرفر فقط (subscribeNewsletter بعد التحقق وحد لكل زائر)، مع حد لطول البريد.
--    قراءة القائمة كما هي: للفريق فقط.

DROP POLICY IF EXISTS "Booths viewable by everyone" ON public.booths;

DROP POLICY IF EXISTS "Booths: anyone reads booths of published exhibitions" ON public.booths;
CREATE POLICY "Booths: anyone reads booths of published exhibitions"
ON public.booths FOR SELECT TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.exhibitions e
  WHERE e.id = booths.exhibition_id AND e.status = 'published'
));

DROP POLICY IF EXISTS "Booths: exhibitors read booths of exhibitions they booked" ON public.booths;
CREATE POLICY "Booths: exhibitors read booths of exhibitions they booked"
ON public.booths FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.bookings b
  WHERE b.exhibition_id = booths.exhibition_id AND b.exhibitor_id = (SELECT auth.uid())
));

DROP POLICY IF EXISTS "Public can subscribe to newsletter" ON public.newsletter_subscribers;
REVOKE INSERT, UPDATE, DELETE ON public.newsletter_subscribers FROM anon, authenticated;

ALTER TABLE public.newsletter_subscribers DROP CONSTRAINT IF EXISTS newsletter_email_length;
ALTER TABLE public.newsletter_subscribers
  ADD CONSTRAINT newsletter_email_length CHECK (pg_catalog.char_length(email) BETWEEN 6 AND 254);
