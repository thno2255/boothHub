-- 020: بعد تأكيد الحجز يرى العارض وسيلة التواصل مع المنظم لترتيب الدفع والتجهيز
-- بيانات تواصل الجهات خاصة (011)؛ هذه الدالة تكشفها لصاحب الحجز المؤكد فقط، ولحجوزاته هو.
BEGIN;

CREATE OR REPLACE FUNCTION public.my_booking_contacts()
RETURNS TABLE (
  booking_id UUID,
  organization_name TEXT,
  phone TEXT,
  email TEXT,
  managed_by_platform BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT b.id,
         o.name,
         NULLIF(pg_catalog.btrim(o.phone), ''),
         NULLIF(pg_catalog.btrim(o.contact_email), ''),
         e.booking_management = 'platform'
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  LEFT JOIN public.organizations o ON o.id = e.organization_id
  WHERE b.exhibitor_id = auth.uid()
    AND b.status = 'confirmed';
$$;
REVOKE ALL ON FUNCTION public.my_booking_contacts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_booking_contacts() TO authenticated;

COMMIT;
