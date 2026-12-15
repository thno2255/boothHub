-- 022: an exhibitor keeps seeing the exhibitions they booked in, after they end or are hidden.
--
-- The exhibitions read policy only shows published exhibitions (and an organizer's own), so once an
-- exhibition is completed or hidden by the admin, the exhibitor's booking loses its title and dates
-- and shows as "no longer listed". This returns only the few fields the exhibitor dashboard needs,
-- and only for exhibitions the caller has a booking in. No table policy changes.

BEGIN;

-- Dropped first so the result columns can change between versions of this file
DROP FUNCTION IF EXISTS public.my_booking_exhibitions();
CREATE FUNCTION public.my_booking_exhibitions()
RETURNS TABLE (
  exhibition_id UUID,
  title TEXT,
  start_date DATE,
  end_date DATE,
  status TEXT,
  admin_hidden BOOLEAN,
  booking_management TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT e.id,
         e.title,
         e.start_date,
         e.end_date,
         e.status::TEXT,
         COALESCE(e.admin_hidden, false),
         e.booking_management::TEXT
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE b.exhibitor_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.my_booking_exhibitions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_booking_exhibitions() TO authenticated;

COMMIT;
