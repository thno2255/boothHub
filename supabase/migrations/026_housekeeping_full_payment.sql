-- 026: إصلاحان في المهمة الآلية (run_booking_housekeeping) بعد خيار الدفع الكامل (025)
--
-- 1. تذكير العربون كان يُرسل حتى لو رفع العارض إيصال «المبلغ كاملاً»، لأنه يفحص إيصال العربون فقط.
--    صار يتجاهل الحجز إذا فيه إيصال عربون أو مبلغ كامل بانتظار المراجعة.
-- 2. عند بداية المعرض كان الطلب المعلّق ينتهي تلقائياً حتى لو فيه إيصال دفع لم يراجعه الفريق بعد.
--    صار يُترك للفريق يقرر فيه.
--
-- لا تغيير في الصلاحيات: الدالة كما هي SECURITY DEFINER ومغلقة على المستخدمين.

CREATE OR REPLACE FUNCTION public.run_booking_housekeeping()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired INT;
  v_completed INT;
  v_deposit_reminders INT;
  v_balance_reminders INT;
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
    AND ((b.payment_stage = 'none' AND b.created_at < pg_catalog.now() - INTERVAL '3 days')
         OR e.start_date <= public.today_riyadh())
    -- A receipt the team hasn't reviewed yet: leave the decision to the team instead of expiring a paid request
    AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.status = 'submitted');
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  UPDATE public.exhibitions
  SET status = 'completed', updated_at = pg_catalog.now()
  WHERE status = 'published' AND end_date < public.today_riyadh();
  GET DIAGNOSTICS v_completed = ROW_COUNT;

  -- باقي يوم أو أقل على موعد العربون، ولم يُرفع إيصال
  WITH due AS (
    UPDATE public.bookings b
    SET deposit_reminded_at = pg_catalog.now()
    FROM public.exhibitions e
    WHERE e.id = b.exhibition_id
      AND b.status = 'pending'
      AND b.payment_stage = 'awaiting_deposit'
      AND b.deposit_reminded_at IS NULL
      AND b.deposit_due_at <= pg_catalog.now() + INTERVAL '1 day'
      AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.kind IN ('deposit', 'full') AND p.status = 'submitted')
    RETURNING b.exhibitor_id, b.booking_reference, b.deposit_amount, b.deposit_due_at, e.title
  )
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT exhibitor_id, 'تذكير: موعد العربون',
    'موعد تحويل عربون الحجز ' || booking_reference || ' في «' || COALESCE(title, '') || '» (' || deposit_amount || ' ريال) ' ||
    pg_catalog.to_char(deposit_due_at AT TIME ZONE 'Asia/Riyadh', 'YYYY-MM-DD') || '. حوّله وارفع الإيصال من لوحتك.', 'warning'
  FROM due;
  GET DIAGNOSTICS v_deposit_reminders = ROW_COUNT;

  -- 3 أيام أو أقل على موعد تسديد الباقي، ولم يُرفع إيصال
  WITH due AS (
    UPDATE public.bookings b
    SET balance_reminded_at = pg_catalog.now()
    FROM public.exhibitions e
    WHERE e.id = b.exhibition_id
      AND b.status = 'confirmed'
      AND b.payment_stage = 'deposit_paid'
      AND b.balance_reminded_at IS NULL
      AND b.balance_due_date IS NOT NULL
      AND b.balance_due_date - 3 <= public.today_riyadh()
      AND NOT EXISTS (SELECT 1 FROM public.booking_payments p WHERE p.booking_id = b.id AND p.kind = 'balance' AND p.status = 'submitted')
    RETURNING b.exhibitor_id, b.booking_reference, b.total_amount - b.amount_paid AS remaining, b.balance_due_date, e.title
  )
  INSERT INTO public.notifications (user_id, title, message, type)
  SELECT exhibitor_id, 'تذكير: باقي مبلغ الحجز',
    'آخر موعد لتحويل باقي مبلغ الحجز ' || booking_reference || ' في «' || COALESCE(title, '') || '» (' || remaining || ' ريال) هو ' ||
    balance_due_date || '. حوّله وارفع الإيصال من لوحتك.', 'warning'
  FROM due;
  GET DIAGNOSTICS v_balance_reminders = ROW_COUNT;

  RETURN pg_catalog.jsonb_build_object(
    'expired_bookings', v_expired,
    'completed_exhibitions', v_completed,
    'deposit_reminders', v_deposit_reminders,
    'balance_reminders', v_balance_reminders);
END;
$$;
REVOKE ALL ON FUNCTION public.run_booking_housekeeping() FROM PUBLIC, anon, authenticated;
