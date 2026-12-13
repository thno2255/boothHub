-- 019: دورة حياة الحجز والمعرض
-- 1. طلب الحجز المعلّق ينتهي بعد 3 أيام بلا رد (أو عند بدء المعرض) ويعود البوث متاحاً
-- 2. المعرض المنشور يصير «منتهي» بعد آخر يوم
--    (1 و2 تعملان كل ساعة عبر pg_cron)
-- 3. العارض يلغي حجزه المؤكد حتى 7 أيام قبل بداية المعرض، وبعدها يتواصل مع المنظم
-- 4. إشعار العارضين عند: انتهاء الطلب، إخفاء المعرض أو إعادته، تغيير المكان أو التواريخ، إيقاف الجهة
-- 5. المعرض الملغي أو المنتهي لا يعود للنشر إلا بيد الإدارة، ولا تاريخ بداية في الماضي
BEGIN;

-- اليوم بتوقيت الرياض (تواريخ المعارض أعمدة DATE)
CREATE OR REPLACE FUNCTION public.today_riyadh()
RETURNS DATE
LANGUAGE sql
STABLE
SET search_path = ''
AS $$ SELECT (pg_catalog.now() AT TIME ZONE 'Asia/Riyadh')::date $$;

-- 1 و2 ------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_booking_housekeeping()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired INT;
  v_completed INT;
BEGIN
  UPDATE public.bookings b
  SET status = 'expired',
      updated_at = pg_catalog.now(),
      decision_note = CASE WHEN e.start_date <= public.today_riyadh()
                           THEN 'بدأ المعرض قبل الرد على الطلب'
                           ELSE 'انتهت مهلة الرد (3 أيام)' END
  FROM public.exhibitions e
  WHERE e.id = b.exhibition_id
    AND b.status = 'pending'
    AND (b.created_at < pg_catalog.now() - INTERVAL '3 days' OR e.start_date <= public.today_riyadh());
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  UPDATE public.exhibitions
  SET status = 'completed', updated_at = pg_catalog.now()
  WHERE status = 'published' AND end_date < public.today_riyadh();
  GET DIAGNOSTICS v_completed = ROW_COUNT;

  RETURN pg_catalog.jsonb_build_object('expired_bookings', v_expired, 'completed_exhibitions', v_completed);
END;
$$;
REVOKE ALL ON FUNCTION public.run_booking_housekeeping() FROM PUBLIC, anon, authenticated;

-- 3 ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_booking_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start DATE;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status OR auth.uid() IS NULL THEN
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

-- 4 ---------------------------------------------------------------------------
-- إشعار كل عارض له حجز قائم (معلّق أو مؤكد) في المعرض
CREATE OR REPLACE FUNCTION public.notify_exhibition_bookers(p_exhibition UUID, p_title TEXT, p_message TEXT, p_type TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT DISTINCT b.exhibitor_id, p_title, p_message, p_type
  FROM public.bookings b
  WHERE b.exhibition_id = p_exhibition AND b.status IN ('pending', 'confirmed');
$$;
REVOKE ALL ON FUNCTION public.notify_exhibition_bookers(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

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
    IF NEW.status = 'expired' THEN
      INSERT INTO public.notifications (user_id, title, message, type)
      VALUES (NEW.exhibitor_id, 'انتهى طلب الحجز',
        'انتهى طلب حجز البوث ' || COALESCE(v_booth, '') || ' في «' || COALESCE(v_title, '') || '» (' || NEW.booking_reference || ') لأن المنظم لم يرد عليه.' ||
        CASE WHEN v_note IS NOT NULL THEN ' السبب: ' || v_note ELSE '' END, 'warning');
      PERFORM public.notify_organization(v_org, 'انتهى طلب بلا رد',
        'انتهى الطلب ' || NEW.booking_reference || ' للبوث ' || COALESCE(v_booth, '') || ' دون رد، وعاد البوث متاحاً.', 'warning');
    ELSIF auth.uid() = NEW.exhibitor_id THEN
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

CREATE OR REPLACE FUNCTION public.notify_exhibition_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.admin_hidden AND NOT OLD.admin_hidden THEN
    PERFORM public.notify_exhibition_bookers(NEW.id, 'أُخفي المعرض مؤقتاً',
      'أخفت إدارة المنصة معرض «' || NEW.title || '» مؤقتاً. حجزك باقٍ، وسنبلغك بأي تحديث.', 'warning');
  ELSIF OLD.admin_hidden AND NOT NEW.admin_hidden THEN
    PERFORM public.notify_exhibition_bookers(NEW.id, 'عاد المعرض للظهور',
      'عاد معرض «' || NEW.title || '» للظهور على المنصة، وحجزك كما هو.', 'info');
  END IF;

  IF (NEW.start_date, NEW.end_date) IS DISTINCT FROM (OLD.start_date, OLD.end_date)
     OR (NEW.city, NEW.venue) IS DISTINCT FROM (OLD.city, OLD.venue) THEN
    PERFORM public.notify_exhibition_bookers(NEW.id, 'تغيّرت تفاصيل المعرض',
      'تغيّرت تفاصيل معرض «' || NEW.title || '»: من ' || NEW.start_date || ' إلى ' || NEW.end_date ||
      ' في ' || NEW.venue || '، ' || NEW.city || '.', 'warning');
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS notify_exhibition_change ON public.exhibitions;
CREATE TRIGGER notify_exhibition_change
AFTER UPDATE OF admin_hidden, start_date, end_date, city, venue ON public.exhibitions
FOR EACH ROW EXECUTE FUNCTION public.notify_exhibition_change();

CREATE OR REPLACE FUNCTION public.notify_organization_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_exh RECORD;
BEGIN
  IF NEW.approval_status = 'suspended' AND OLD.approval_status IS DISTINCT FROM 'suspended' THEN
    FOR v_exh IN SELECT e.id, e.title FROM public.exhibitions e WHERE e.organization_id = NEW.id AND e.status = 'published' LOOP
      PERFORM public.notify_exhibition_bookers(v_exh.id, 'أُوقفت الجهة المنظمة',
        'أوقفت إدارة المنصة الجهة المنظمة لمعرض «' || v_exh.title || '» مؤقتاً. حجزك باقٍ، وسنبلغك بأي تحديث.', 'warning');
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS notify_organization_status_change ON public.organizations;
CREATE TRIGGER notify_organization_status_change
AFTER UPDATE OF approval_status ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.notify_organization_status_change();

-- 5 ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_exhibition_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('cancelled', 'completed') AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'المعرض % ولا يعود للنشر. أنشئ معرضاً جديداً', CASE OLD.status WHEN 'cancelled' THEN 'ملغي' ELSE 'منتهٍ' END;
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.start_date IS DISTINCT FROM OLD.start_date)
     AND NEW.start_date < public.today_riyadh() THEN
    RAISE EXCEPTION 'تاريخ بداية المعرض لا يكون في الماضي';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_exhibition_lifecycle ON public.exhibitions;
CREATE TRIGGER guard_exhibition_lifecycle
BEFORE INSERT OR UPDATE ON public.exhibitions
FOR EACH ROW EXECUTE FUNCTION public.guard_exhibition_lifecycle();

COMMIT;

-- الجدولة: كل ساعة (خارج المعاملة، وتُتخطى إذا لم تتوفر pg_cron مثل قاعدة الاختبار المحلية)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'booking-housekeeping';
    PERFORM cron.schedule('booking-housekeeping', '7 * * * *', 'SELECT public.run_booking_housekeeping()');
  END IF;
END $$;
