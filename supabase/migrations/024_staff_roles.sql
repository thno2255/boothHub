-- 024: فريق بوث هب — مسميات وصلاحيات لكل موظف
--
-- كل من في platform_admins يطّلع على كل بيانات المنصة كما كان (سياسات القراءة لا تتغير).
-- الجديد: كل إجراء إداري يحتاج صلاحيته:
--   organizations  اعتماد الجهات ورفضها وإيقافها
--   exhibitions    اعتماد المعارض وإخفاؤها وحذفها
--   bookings       قبول ورفض وإلغاء حجوزات المعارض التي يديرها الفريق
--   payments       الإيصالات وتسجيل الدفعات وشروط الدفع وحساب التحويل
--   users          إيقاف المستخدمين
--   messages       رسائل «تواصل معنا»
-- المالك (owner) عنده كل شيء، وهو الوحيد الذي يضيف موظفين ويعدّل صلاحياتهم ويحذفهم.
-- من كان أدمن قبل هذا الملف يصبح مالكاً. أي إضافة بعده تبدأ «دعم فني» بلا صلاحيات حتى يحددها المالك.
BEGIN;

-- 1. المسمى والصلاحيات ------------------------------------------------------------
ALTER TABLE public.platform_admins
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'owner',
  ADD COLUMN IF NOT EXISTS permissions TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
-- الافتراضي «مالك» كان فقط للصفوف الموجودة لحظة الإضافة
ALTER TABLE public.platform_admins ALTER COLUMN role SET DEFAULT 'support';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'platform_admins_role_check') THEN
    ALTER TABLE public.platform_admins ADD CONSTRAINT platform_admins_role_check
      CHECK (role IN ('owner', 'manager', 'bookings', 'reviewer', 'support'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'platform_admins_permissions_check') THEN
    ALTER TABLE public.platform_admins ADD CONSTRAINT platform_admins_permissions_check
      CHECK (permissions <@ ARRAY['organizations', 'exhibitions', 'bookings', 'payments', 'users', 'messages']::TEXT[]);
  END IF;
END $$;

-- الموظفون يرون قائمة الفريق؛ التعديل من الدوال فقط
GRANT SELECT ON public.platform_admins TO authenticated;
DROP POLICY IF EXISTS "Team: staff read the team" ON public.platform_admins;
CREATE POLICY "Team: staff read the team"
ON public.platform_admins FOR SELECT TO authenticated USING (public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.has_admin_permission(p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins a
    WHERE a.user_id = auth.uid()
      AND (a.role = 'owner' OR p_permission = ANY (a.permissions))
  );
$$;
REVOKE ALL ON FUNCTION public.has_admin_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.require_admin_permission(p_permission TEXT)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.has_admin_permission(p_permission) THEN
    RAISE EXCEPTION 'not allowed: ليست لديك صلاحية لهذا الإجراء';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.require_admin_permission(TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_platform_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins a WHERE a.user_id = auth.uid() AND a.role = 'owner');
$$;
REVOKE ALL ON FUNCTION public.is_platform_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_owner() TO authenticated;

-- مسمى الموظف الحالي وصلاحياته (للوحة الإدارة)
CREATE OR REPLACE FUNCTION public.my_admin_access()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pg_catalog.jsonb_build_object(
    'role', a.role,
    'permissions', CASE WHEN a.role = 'owner'
      THEN ARRAY['organizations', 'exhibitions', 'bookings', 'payments', 'users', 'messages']::TEXT[]
      ELSE a.permissions END)
  FROM public.platform_admins a WHERE a.user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.my_admin_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_admin_access() TO authenticated;

-- صلاحيات المسمى الجاهزة، والمالك يعدّل عليها لكل شخص
CREATE OR REPLACE FUNCTION public.staff_permissions(p_role TEXT, p_permissions TEXT[])
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_role = 'owner' THEN '{}'::TEXT[]
    WHEN p_permissions IS NOT NULL THEN ARRAY(SELECT DISTINCT x FROM pg_catalog.unnest(p_permissions) x ORDER BY x)
    WHEN p_role = 'manager' THEN ARRAY['bookings', 'exhibitions', 'messages', 'organizations', 'payments', 'users']::TEXT[]
    WHEN p_role = 'bookings' THEN ARRAY['bookings', 'payments']::TEXT[]
    WHEN p_role = 'reviewer' THEN ARRAY['exhibitions', 'organizations']::TEXT[]
    ELSE ARRAY['messages']::TEXT[]
  END;
$$;
REVOKE ALL ON FUNCTION public.staff_permissions(TEXT, TEXT[]) FROM PUBLIC, anon, authenticated;

-- 2. إدارة الفريق (المالك فقط) ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_add_staff(p_user UUID, p_role TEXT, p_permissions TEXT[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
  v_email TEXT;
BEGIN
  IF NOT public.is_platform_owner() THEN
    RAISE EXCEPTION 'not allowed: إدارة الفريق للمالك فقط';
  END IF;
  SELECT full_name, email INTO v_name, v_email FROM public.profiles WHERE id = p_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM: user not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = p_user) THEN
    RAISE EXCEPTION 'TEAM: already on the team';
  END IF;
  INSERT INTO public.platform_admins (user_id, role, permissions, added_by, updated_at)
  VALUES (p_user, p_role, public.staff_permissions(p_role, p_permissions), auth.uid(), pg_catalog.now());

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (p_user, 'انضممت إلى فريق بوث هب', 'أُضيف حسابك إلى فريق بوث هب، وتجد لوحة الإدارة بعد تسجيل الدخول.', 'success');
  PERFORM public.write_audit_log('team.added', 'user', p_user::TEXT,
    pg_catalog.jsonb_build_object('name', v_name, 'email', v_email, 'role', p_role));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_add_staff(UUID, TEXT, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_staff(UUID, TEXT, TEXT[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_staff(p_user UUID, p_role TEXT, p_permissions TEXT[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_old TEXT;
BEGIN
  IF NOT public.is_platform_owner() THEN
    RAISE EXCEPTION 'not allowed: إدارة الفريق للمالك فقط';
  END IF;
  IF p_user = auth.uid() THEN
    RAISE EXCEPTION 'TEAM: you cannot change your own access';
  END IF;
  SELECT role INTO v_old FROM public.platform_admins WHERE user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM: not on the team';
  END IF;
  UPDATE public.platform_admins
  SET role = p_role, permissions = public.staff_permissions(p_role, p_permissions), updated_at = pg_catalog.now()
  WHERE user_id = p_user;
  IF NOT EXISTS (SELECT 1 FROM public.platform_admins WHERE role = 'owner') THEN
    RAISE EXCEPTION 'TEAM: the platform needs an owner';
  END IF;
  PERFORM public.write_audit_log('team.updated', 'user', p_user::TEXT,
    pg_catalog.jsonb_build_object('from', v_old, 'role', p_role, 'permissions', public.staff_permissions(p_role, p_permissions)));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_update_staff(UUID, TEXT, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_staff(UUID, TEXT, TEXT[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_remove_staff(p_user UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
BEGIN
  IF NOT public.is_platform_owner() THEN
    RAISE EXCEPTION 'not allowed: إدارة الفريق للمالك فقط';
  END IF;
  IF p_user = auth.uid() THEN
    RAISE EXCEPTION 'TEAM: you cannot remove yourself';
  END IF;
  DELETE FROM public.platform_admins WHERE user_id = p_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM: not on the team';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.platform_admins WHERE role = 'owner') THEN
    RAISE EXCEPTION 'TEAM: the platform needs an owner';
  END IF;
  SELECT full_name INTO v_name FROM public.profiles WHERE id = p_user;
  PERFORM public.write_audit_log('team.removed', 'user', p_user::TEXT, pg_catalog.jsonb_build_object('name', v_name));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_remove_staff(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_staff(UUID) TO authenticated;

-- 3. السياسات التي تسمح بالتعديل المباشر ------------------------------------------------
DROP POLICY IF EXISTS "Platform admins decide bookings of managed exhibitions" ON public.bookings;
CREATE POLICY "Platform admins decide bookings of managed exhibitions"
ON public.bookings FOR UPDATE TO authenticated
USING (public.has_admin_permission('bookings') AND EXISTS (SELECT 1 FROM public.exhibitions e WHERE e.id = exhibition_id AND e.booking_management = 'platform'))
WITH CHECK (public.has_admin_permission('bookings') AND status IN ('confirmed', 'rejected', 'cancelled'));

DROP POLICY IF EXISTS "Contact messages: admins mark handled" ON public.contact_messages;
CREATE POLICY "Contact messages: admins mark handled"
ON public.contact_messages FOR UPDATE TO authenticated
USING (public.has_admin_permission('messages')) WITH CHECK (public.has_admin_permission('messages'));

-- 4. الإجراءات الإدارية: نفس الدوال السابقة حرفياً، والتغيير الوحيد سطر التحقق من الصلاحية -----
-- admin_set_organization_status: same as 012_platform_admin.sql, permission «organizations»
CREATE OR REPLACE FUNCTION public.admin_set_organization_status(p_org UUID, p_status TEXT, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
  v_hidden INT := 0;
BEGIN
  PERFORM public.require_admin_permission('organizations');
  IF p_status NOT IN ('pending', 'approved', 'rejected', 'suspended') THEN
    RAISE EXCEPTION 'حالة غير معروفة';
  END IF;
  IF p_status IN ('rejected', 'suspended') AND NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '') IS NULL THEN
    RAISE EXCEPTION 'اكتب سبب الرفض أو الإيقاف، لأنه يصل للمنظم';
  END IF;

  UPDATE public.organizations
  SET approval_status = p_status,
      review_note = NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), ''),
      reviewed_at = pg_catalog.now(),
      reviewed_by = auth.uid()
  WHERE id = p_org
  RETURNING name INTO v_name;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'الجهة غير موجودة';
  END IF;

  -- الجهة المرفوضة أو الموقوفة تختفي معارضها المنشورة من الموقع
  IF p_status IN ('rejected', 'suspended') THEN
    UPDATE public.exhibitions SET status = 'hidden'
    WHERE organization_id = p_org AND status = 'published';
    GET DIAGNOSTICS v_hidden = ROW_COUNT;
  END IF;

  PERFORM public.notify_organization(p_org,
    CASE p_status WHEN 'approved' THEN 'اعتُمدت جهتك' WHEN 'rejected' THEN 'لم تُعتمد جهتك'
                  WHEN 'suspended' THEN 'أُوقفت جهتك' ELSE 'جهتك قيد المراجعة' END,
    CASE p_status
      WHEN 'approved' THEN 'اعتمدت إدارة بوث هب جهتك، وتقدر الحين تنشر معارضك.'
      WHEN 'rejected' THEN 'لم تُعتمد جهتك. السبب: ' || p_note
      WHEN 'suspended' THEN 'أُوقفت جهتك وأُخفيت معارضها. السبب: ' || p_note
      ELSE 'أعادت الإدارة جهتك إلى المراجعة.'
    END,
    CASE p_status WHEN 'approved' THEN 'success' WHEN 'pending' THEN 'info' ELSE 'error' END);

  PERFORM public.write_audit_log('organization.' || p_status, 'organization', p_org::TEXT,
    pg_catalog.jsonb_build_object('name', v_name, 'note', p_note, 'hidden_exhibitions', v_hidden));
END;
$$;

-- admin_set_exhibition_hidden: same as 012_platform_admin.sql, permission «exhibitions»
CREATE OR REPLACE FUNCTION public.admin_set_exhibition_hidden(p_exhibition UUID, p_hidden BOOLEAN, p_reason TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_org UUID;
  v_title TEXT;
BEGIN
  PERFORM public.require_admin_permission('exhibitions');
  IF p_hidden AND NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'اكتب سبب الإخفاء، لأنه يصل للمنظم';
  END IF;

  IF p_hidden THEN
    UPDATE public.exhibitions
    SET status = CASE WHEN status = 'published' THEN 'hidden' ELSE status END,
        admin_hidden = true, admin_hidden_reason = pg_catalog.btrim(p_reason), admin_hidden_at = pg_catalog.now()
    WHERE id = p_exhibition
    RETURNING organization_id, title INTO v_org, v_title;
  ELSE
    -- رفع الإخفاء لا ينشر المعرض تلقائياً: المنظم يقرر متى ينشره
    UPDATE public.exhibitions
    SET admin_hidden = false, admin_hidden_reason = NULL, admin_hidden_at = NULL
    WHERE id = p_exhibition
    RETURNING organization_id, title INTO v_org, v_title;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'المعرض غير موجود';
  END IF;

  PERFORM public.notify_organization(v_org,
    CASE WHEN p_hidden THEN 'أخفت الإدارة معرضك' ELSE 'رُفع الإخفاء عن معرضك' END,
    CASE WHEN p_hidden THEN 'أُخفي «' || v_title || '» من الموقع. السبب: ' || p_reason
         ELSE 'تقدر تعيد نشر «' || v_title || '» من لوحة المنظم.' END,
    CASE WHEN p_hidden THEN 'warning' ELSE 'info' END);

  PERFORM public.write_audit_log(CASE WHEN p_hidden THEN 'exhibition.hidden' ELSE 'exhibition.unhidden' END,
    'exhibition', p_exhibition::TEXT, pg_catalog.jsonb_build_object('title', v_title, 'reason', p_reason));
END;
$$;

-- admin_set_user_suspended: same as 012_platform_admin.sql, permission «users»
CREATE OR REPLACE FUNCTION public.admin_set_user_suspended(p_user UUID, p_suspended BOOLEAN, p_reason TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email TEXT;
BEGIN
  PERFORM public.require_admin_permission('users');
  IF p_user = auth.uid() THEN
    RAISE EXCEPTION 'لا يمكنك إيقاف حسابك';
  END IF;
  IF EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = p_user) THEN
    RAISE EXCEPTION 'لا يمكن إيقاف حساب أدمن';
  END IF;
  IF p_suspended AND NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'اكتب سبب الإيقاف';
  END IF;

  UPDATE public.profiles
  SET suspended_at = CASE WHEN p_suspended THEN pg_catalog.now() ELSE NULL END,
      suspended_reason = CASE WHEN p_suspended THEN pg_catalog.btrim(p_reason) ELSE NULL END
  WHERE id = p_user
  RETURNING email INTO v_email;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'المستخدم غير موجود';
  END IF;

  PERFORM public.write_audit_log(CASE WHEN p_suspended THEN 'user.suspended' ELSE 'user.restored' END,
    'user', p_user::TEXT, pg_catalog.jsonb_build_object('email', v_email, 'reason', p_reason));
END;
$$;

-- admin_review_exhibition: same as 013_documents_and_exhibition_review.sql, permission «exhibitions»
CREATE OR REPLACE FUNCTION public.admin_review_exhibition(p_exhibition UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ex RECORD;
  v_published BOOLEAN := false;
BEGIN
  PERFORM public.require_admin_permission('exhibitions');
  IF NOT p_approve AND NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '') IS NULL THEN
    RAISE EXCEPTION 'اكتب سبب الرفض، لأنه يصل للمنظم';
  END IF;

  SELECT e.id, e.title, e.status, e.organization_id INTO v_ex
  FROM public.exhibitions e WHERE e.id = p_exhibition FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'المعرض غير موجود';
  END IF;

  IF p_approve THEN
    IF NOT EXISTS (SELECT 1 FROM public.exhibition_documents d WHERE d.exhibition_id = p_exhibition) THEN
      RAISE EXCEPTION 'المعرض ما فيه وثائق مرفوعة';
    END IF;

    -- اعتماد المعرض يعتمد جهته إذا كانت بانتظار الاعتماد
    UPDATE public.organizations
    SET approval_status = 'approved', reviewed_at = pg_catalog.now(), reviewed_by = auth.uid(), review_note = NULL
    WHERE id = v_ex.organization_id AND approval_status = 'pending';
    IF FOUND THEN
      PERFORM public.write_audit_log('organization.approved', 'organization', v_ex.organization_id::TEXT,
        pg_catalog.jsonb_build_object('via_exhibition', v_ex.title));
    END IF;

    -- المنظم أنشأ المعرض بنية النشر: يُنشر مباشرة إذا كان فيه بوثات
    v_published := v_ex.status = 'draft'
      AND EXISTS (SELECT 1 FROM public.booths b WHERE b.exhibition_id = p_exhibition)
      AND EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = v_ex.organization_id AND o.approval_status = 'approved');

    UPDATE public.exhibitions
    SET review_status = 'approved', review_note = NULL, reviewed_at = pg_catalog.now(), reviewed_by = auth.uid(),
        status = CASE WHEN v_published THEN 'published' ELSE status END
    WHERE id = p_exhibition;

    PERFORM public.notify_organization(v_ex.organization_id, 'اعتُمد معرضك',
      CASE WHEN v_published THEN 'راجعت الإدارة وثائق «' || v_ex.title || '» ونُشر المعرض للعارضين.'
           ELSE 'راجعت الإدارة وثائق «' || v_ex.title || '». تقدر تنشره من لوحة المنظم بعد إضافة البوثات.' END,
      'success');
  ELSE
    UPDATE public.exhibitions
    SET review_status = 'rejected', review_note = pg_catalog.btrim(p_note), reviewed_at = pg_catalog.now(), reviewed_by = auth.uid(),
        status = CASE WHEN status = 'published' THEN 'draft' ELSE status END
    WHERE id = p_exhibition;

    PERFORM public.notify_organization(v_ex.organization_id, 'لم يُعتمد معرضك',
      'راجعت الإدارة وثائق «' || v_ex.title || '». السبب: ' || pg_catalog.btrim(p_note) || '. عدّل الوثائق من لوحة المنظم لإعادة المراجعة.',
      'error');
  END IF;

  PERFORM public.write_audit_log(CASE WHEN p_approve THEN 'exhibition.approved' ELSE 'exhibition.rejected' END,
    'exhibition', p_exhibition::TEXT,
    pg_catalog.jsonb_build_object('title', v_ex.title, 'note', p_note, 'published', v_published));

  RETURN pg_catalog.jsonb_build_object('published', v_published);
END;
$$;

-- cancel_exhibition: same as 017_integrity_and_services.sql, permission «exhibitions»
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
  IF auth.uid() IS NULL OR NOT (public.is_exhibition_organizer(p_exhibition) OR public.has_admin_permission('exhibitions')) THEN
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

-- admin_accept_managed_booking: same as 023_managed_booking_payments.sql, permission «bookings»
CREATE OR REPLACE FUNCTION public.admin_accept_managed_booking(p_booking UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_deposit NUMERIC;
  v_due TIMESTAMPTZ;
BEGIN
  PERFORM public.require_admin_permission('bookings');
  SELECT b.id, b.status, b.payment_stage, b.total_amount, b.exhibitor_id, b.booking_reference,
         e.booking_management, e.deposit_percent, e.deposit_due_days, e.balance_due_days, e.start_date, e.title,
         bo.booth_number
  INTO v
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  LEFT JOIN public.booths bo ON bo.id = b.booth_id
  WHERE b.id = p_booking
  FOR UPDATE OF b;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: booking not found';
  END IF;
  IF v.booking_management <> 'platform' THEN
    RAISE EXCEPTION 'PAYMENT: not managed by the platform';
  END IF;
  IF v.status <> 'pending' OR v.payment_stage <> 'none' THEN
    RAISE EXCEPTION 'PAYMENT: already handled';
  END IF;

  v_deposit := pg_catalog.round(v.total_amount * v.deposit_percent / 100, 2);
  v_due := pg_catalog.now() + pg_catalog.make_interval(days => v.deposit_due_days);

  UPDATE public.bookings
  SET payment_stage = 'awaiting_deposit',
      accepted_at = pg_catalog.now(),
      deposit_amount = v_deposit,
      deposit_due_at = v_due,
      balance_due_date = v.start_date - v.balance_due_days,
      updated_at = pg_catalog.now()
  WHERE id = p_booking;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (v.exhibitor_id, 'قُبل طلبك: حوّل العربون',
    'قبل فريق بوث هب طلب حجز البوث ' || COALESCE(v.booth_number, '') || ' في «' || COALESCE(v.title, '') || '» (' || v.booking_reference || '). ' ||
    'حوّل العربون ' || v_deposit || ' ريال وارفع الإيصال من لوحتك قبل ' ||
    pg_catalog.to_char(v_due AT TIME ZONE 'Asia/Riyadh', 'YYYY-MM-DD') || ' ليتأكد الحجز.', 'success');

  PERFORM public.write_audit_log('booking.accepted', 'booking', p_booking::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'deposit', v_deposit));
  RETURN pg_catalog.jsonb_build_object('deposit_amount', v_deposit, 'deposit_due_at', v_due);
END;
$$;

-- admin_review_booking_payment: same as 023_managed_booking_payments.sql, permission «payments»
CREATE OR REPLACE FUNCTION public.admin_review_booking_payment(p_payment UUID, p_approve BOOLEAN, p_note TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_note TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '');
  v_stage TEXT;
BEGIN
  PERFORM public.require_admin_permission('payments');
  SELECT p.id, p.status AS payment_status, p.kind, p.amount, p.booking_id,
         b.exhibitor_id, b.booking_reference, b.status AS booking_status, e.title
  INTO v
  FROM public.booking_payments p
  JOIN public.bookings b ON b.id = p.booking_id
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE p.id = p_payment
  FOR UPDATE OF p, b;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: receipt not found';
  END IF;
  IF v.payment_status <> 'submitted' THEN
    RAISE EXCEPTION 'PAYMENT: already reviewed';
  END IF;

  IF NOT p_approve THEN
    IF v_note IS NULL OR pg_catalog.length(v_note) < 3 THEN
      RAISE EXCEPTION 'PAYMENT: write the reason';
    END IF;
    UPDATE public.booking_payments
    SET status = 'rejected', note = pg_catalog.left(v_note, 500), reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
    WHERE id = p_payment;
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'لم يُقبل إيصال الدفع',
      'لم يقبل فريق بوث هب إيصال ' || CASE v.kind WHEN 'deposit' THEN 'العربون' ELSE 'باقي المبلغ' END ||
      ' للحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». السبب: ' || v_note || ' ارفع إيصالاً صحيحاً من لوحتك.', 'error');
    PERFORM public.write_audit_log('payment.rejected', 'booking', v.booking_id::TEXT,
      pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'reason', v_note));
    RETURN 'rejected';
  END IF;

  IF v.booking_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  UPDATE public.booking_payments
  SET status = 'verified', note = v_note, reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE id = p_payment;
  v_stage := public.apply_verified_payment(v.booking_id, v.kind, v.amount);

  -- تأكيد الحجز يصل للعارض من إشعار تغيير الحالة؛ هنا إشعار اكتمال الدفع فقط
  IF v.kind = 'balance' OR (v_stage = 'paid_in_full' AND v.booking_status = 'confirmed') THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'اكتمل دفع الحجز',
      'استلم فريق بوث هب كامل مبلغ الحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». نراك في المعرض.', 'success');
  END IF;
  PERFORM public.write_audit_log('payment.verified', 'booking', v.booking_id::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', v.kind, 'amount', v.amount));
  RETURN v_stage;
END;
$$;

-- admin_record_booking_payment: same as 023_managed_booking_payments.sql, permission «payments»
CREATE OR REPLACE FUNCTION public.admin_record_booking_payment(p_booking UUID, p_kind TEXT, p_note TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v RECORD;
  v_amount NUMERIC;
  v_stage TEXT;
BEGIN
  PERFORM public.require_admin_permission('payments');
  SELECT b.id, b.status, b.payment_stage, b.total_amount, b.amount_paid, b.deposit_amount, b.exhibitor_id,
         b.booking_reference, e.booking_management, e.title
  INTO v
  FROM public.bookings b
  JOIN public.exhibitions e ON e.id = b.exhibition_id
  WHERE b.id = p_booking
  FOR UPDATE OF b;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: booking not found';
  END IF;
  IF v.booking_management <> 'platform' THEN
    RAISE EXCEPTION 'PAYMENT: not managed by the platform';
  END IF;
  IF v.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'PAYMENT: booking is not active';
  END IF;
  IF p_kind = 'deposit' AND v.payment_stage = 'awaiting_deposit' THEN
    v_amount := v.deposit_amount;
  ELSIF p_kind = 'balance' AND v.payment_stage = 'deposit_paid' THEN
    v_amount := GREATEST(v.total_amount - v.amount_paid, 0);
  ELSE
    RAISE EXCEPTION 'PAYMENT: nothing of this kind is due';
  END IF;

  -- أي إيصال معلّق من نفس النوع يُعتبر مقبولاً معها
  UPDATE public.booking_payments
  SET status = 'verified', note = NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), ''), reviewed_by = auth.uid(), reviewed_at = pg_catalog.now()
  WHERE booking_id = p_booking AND kind = p_kind AND status = 'submitted';
  IF NOT FOUND THEN
    INSERT INTO public.booking_payments (booking_id, kind, amount, status, note, submitted_by, reviewed_by, reviewed_at)
    VALUES (p_booking, p_kind, v_amount, 'verified', NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), ''), auth.uid(), auth.uid(), pg_catalog.now());
  END IF;
  v_stage := public.apply_verified_payment(p_booking, p_kind, v_amount);

  IF p_kind = 'balance' OR (v_stage = 'paid_in_full' AND v.status = 'confirmed') THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v.exhibitor_id, 'اكتمل دفع الحجز',
      'استلم فريق بوث هب كامل مبلغ الحجز ' || v.booking_reference || ' في «' || COALESCE(v.title, '') || '». نراك في المعرض.', 'success');
  END IF;
  PERFORM public.write_audit_log('payment.recorded', 'booking', p_booking::TEXT,
    pg_catalog.jsonb_build_object('reference', v.booking_reference, 'kind', p_kind, 'amount', v_amount));
  RETURN v_stage;
END;
$$;

-- admin_set_payment_terms: same as 023_managed_booking_payments.sql, permission «payments»
CREATE OR REPLACE FUNCTION public.admin_set_payment_terms(p_exhibition UUID, p_deposit_percent NUMERIC, p_deposit_due_days INT, p_balance_due_days INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.require_admin_permission('payments');
  UPDATE public.exhibitions
  SET deposit_percent = p_deposit_percent,
      deposit_due_days = p_deposit_due_days,
      balance_due_days = p_balance_due_days,
      updated_at = pg_catalog.now()
  WHERE id = p_exhibition;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT: exhibition not found';
  END IF;
  PERFORM public.write_audit_log('exhibition.payment_terms', 'exhibition', p_exhibition::TEXT,
    pg_catalog.jsonb_build_object('deposit_percent', p_deposit_percent, 'deposit_due_days', p_deposit_due_days, 'balance_due_days', p_balance_due_days));
END;
$$;

-- admin_set_bank_account: same as 023_managed_booking_payments.sql, permission «payments»
CREATE OR REPLACE FUNCTION public.admin_set_bank_account(p_bank_name TEXT, p_account_name TEXT, p_iban TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_iban TEXT := pg_catalog.upper(pg_catalog.regexp_replace(COALESCE(p_iban, ''), '\s', '', 'g'));
BEGIN
  PERFORM public.require_admin_permission('payments');
  INSERT INTO public.platform_bank_account (id, bank_name, account_name, iban, updated_at, updated_by)
  VALUES (true, pg_catalog.btrim(p_bank_name), pg_catalog.btrim(p_account_name), v_iban, pg_catalog.now(), auth.uid())
  ON CONFLICT (id) DO UPDATE SET
    bank_name = EXCLUDED.bank_name,
    account_name = EXCLUDED.account_name,
    iban = EXCLUDED.iban,
    updated_at = EXCLUDED.updated_at,
    updated_by = EXCLUDED.updated_by;
  PERFORM public.write_audit_log('platform.bank_account', 'platform', 'bank_account',
    pg_catalog.jsonb_build_object('iban_last4', pg_catalog.right(v_iban, 4)));
END;
$$;

COMMIT;
