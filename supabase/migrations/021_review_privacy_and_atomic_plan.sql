-- 021: إخفاء بيانات المراجعة عن الزوار، وحفظ مخطط القاعة دفعة واحدة
--
-- 1) الزائر بلا حساب (anon) يقرأ المعارض المنشورة فقط، لكنه كان يقرأ كل أعمدتها، ومنها
--    ملاحظة المراجعة ومعرّف الأدمن الذي راجع وسبب الإخفاء. صار يقرأ الأعمدة العامة فقط.
--    عند إضافة عمود عام جديد للمعارض: أضفه لقائمة GRANT أدناه، وإلا لن يراه الزوار.
-- 2) save_exhibition_booths: يحفظ القاعة والبوثات في معاملة واحدة. إن فشل بوث واحد لا يتغير شيء.
--    تعمل بصلاحيات المستدعي (SECURITY INVOKER) فتبقى قواعد RLS نفسها هي الحَكَم.
BEGIN;

-- 1. Public columns of exhibitions for visitors
REVOKE SELECT ON public.exhibitions FROM anon;
GRANT SELECT (
  id, organization_id, title, description, category, city, venue,
  start_date, end_date, booking_start_date, booking_end_date, cover_image_url,
  status, created_at, updated_at, organizer_name, admin_hidden, review_status, booking_management
) ON public.exhibitions TO anon;

-- 2. Save a plan and its booths atomically
CREATE OR REPLACE FUNCTION public.save_exhibition_booths(
  p_exhibition UUID,
  p_plan JSONB,
  p_booths JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_plan_id UUID;
  v_mode TEXT := p_plan ->> 'plan_mode';
  v_keep UUID[];
  v_deleted INT := 0;
  v_saved INT := 0;
  v_booth JSONB;
  v_id UUID;
  v_num TEXT;
BEGIN
  IF v_mode IS NULL OR v_mode NOT IN ('floorplan', 'list') THEN
    RAISE EXCEPTION 'PLAN_SAVE: unknown plan mode';
  END IF;
  IF pg_catalog.jsonb_typeof(p_booths) <> 'array' THEN
    RAISE EXCEPTION 'PLAN_SAVE: booths must be a list';
  END IF;

  -- Plan row (one per exhibition). Keys missing from p_plan keep their stored value.
  INSERT INTO public.exhibition_plans AS ep
    (exhibition_id, title, plan_file_url, width, height, plan_mode, layout, background_url, background_opacity)
  VALUES (
    p_exhibition,
    COALESCE(p_plan ->> 'title', 'مخطط المعرض'),
    p_plan ->> 'plan_file_url',
    (p_plan ->> 'width')::NUMERIC,
    (p_plan ->> 'height')::NUMERIC,
    v_mode,
    COALESCE(p_plan -> 'layout', '{}'::JSONB),
    p_plan ->> 'background_url',
    COALESCE((p_plan ->> 'background_opacity')::NUMERIC, 0.55)
  )
  ON CONFLICT (exhibition_id) DO UPDATE SET
    title = EXCLUDED.title,
    plan_file_url = CASE WHEN p_plan ? 'plan_file_url' THEN EXCLUDED.plan_file_url ELSE ep.plan_file_url END,
    width = EXCLUDED.width,
    height = EXCLUDED.height,
    plan_mode = EXCLUDED.plan_mode,
    layout = CASE WHEN p_plan ? 'layout' THEN EXCLUDED.layout ELSE ep.layout END,
    background_url = CASE WHEN p_plan ? 'background_url' THEN EXCLUDED.background_url ELSE ep.background_url END,
    background_opacity = CASE WHEN p_plan ? 'background_opacity' THEN EXCLUDED.background_opacity ELSE ep.background_opacity END
  RETURNING ep.id INTO v_plan_id;

  IF v_plan_id IS NULL THEN
    RAISE EXCEPTION 'PLAN_SAVE: not allowed';
  END IF;

  -- Booths kept from before (sent with their id)
  SELECT COALESCE(pg_catalog.array_agg((b ->> 'id')::UUID), '{}')
  INTO v_keep
  FROM pg_catalog.jsonb_array_elements(p_booths) b
  WHERE NULLIF(b ->> 'id', '') IS NOT NULL;

  -- A booth with an active booking can't be dropped
  SELECT bt.booth_number INTO v_num
  FROM public.booths bt
  JOIN public.bookings bk ON bk.booth_id = bt.id AND bk.status IN ('pending', 'confirmed')
  WHERE bt.exhibition_id = p_exhibition AND NOT (bt.id = ANY (v_keep))
  LIMIT 1;
  IF v_num IS NOT NULL THEN
    RAISE EXCEPTION 'BOOKED_BOOTH:%', v_num;
  END IF;

  DELETE FROM public.booths bt
  WHERE bt.exhibition_id = p_exhibition AND NOT (bt.id = ANY (v_keep));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  -- Free the numbers of kept booths first, so two booths can swap numbers
  UPDATE public.booths bt SET booth_number = '~' || bt.id::TEXT
  WHERE bt.exhibition_id = p_exhibition AND bt.id = ANY (v_keep);

  FOR v_booth IN SELECT * FROM pg_catalog.jsonb_array_elements(p_booths) LOOP
    v_num := pg_catalog.btrim(v_booth ->> 'booth_number');
    v_id := NULLIF(v_booth ->> 'id', '')::UUID;
    BEGIN
      IF v_id IS NOT NULL AND v_id = ANY (v_keep) THEN
        UPDATE public.booths SET
          plan_id = CASE WHEN v_mode = 'floorplan' THEN v_plan_id ELSE NULL END,
          booth_number = v_num,
          size_sqm = (v_booth ->> 'size_sqm')::NUMERIC,
          price = (v_booth ->> 'price')::NUMERIC,
          currency = 'SAR',
          position_x = (v_booth ->> 'position_x')::NUMERIC,
          position_y = (v_booth ->> 'position_y')::NUMERIC,
          width = (v_booth ->> 'width')::NUMERIC,
          height = (v_booth ->> 'height')::NUMERIC,
          rotation = COALESCE((v_booth ->> 'rotation')::NUMERIC, 0),
          operational_status = COALESCE(v_booth ->> 'operational_status', 'operational'),
          amenities = COALESCE(v_booth -> 'amenities', '[]'::JSONB),
          open_sides = CASE WHEN v_booth ? 'open_sides'
            THEN ARRAY(SELECT pg_catalog.jsonb_array_elements_text(v_booth -> 'open_sides'))
            ELSE open_sides END,
          updated_at = pg_catalog.now()
        WHERE id = v_id AND exhibition_id = p_exhibition;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'not allowed';
        END IF;
      ELSE
        INSERT INTO public.booths (
          exhibition_id, plan_id, booth_number, size_sqm, price, currency,
          position_x, position_y, width, height, rotation, operational_status, amenities, open_sides
        ) VALUES (
          p_exhibition,
          CASE WHEN v_mode = 'floorplan' THEN v_plan_id ELSE NULL END,
          v_num,
          (v_booth ->> 'size_sqm')::NUMERIC,
          (v_booth ->> 'price')::NUMERIC,
          'SAR',
          (v_booth ->> 'position_x')::NUMERIC,
          (v_booth ->> 'position_y')::NUMERIC,
          (v_booth ->> 'width')::NUMERIC,
          (v_booth ->> 'height')::NUMERIC,
          COALESCE((v_booth ->> 'rotation')::NUMERIC, 0),
          COALESCE(v_booth ->> 'operational_status', 'operational'),
          COALESCE(v_booth -> 'amenities', '[]'::JSONB),
          CASE WHEN v_booth ? 'open_sides'
            THEN ARRAY(SELECT pg_catalog.jsonb_array_elements_text(v_booth -> 'open_sides'))
            ELSE ARRAY['front']::TEXT[] END
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Name the booth in the error; the whole save is rolled back
      RAISE EXCEPTION 'BOOTH_SAVE:%:%', v_num, SQLERRM USING ERRCODE = SQLSTATE;
    END;
    v_saved := v_saved + 1;
  END LOOP;

  RETURN pg_catalog.jsonb_build_object('plan_id', v_plan_id, 'saved', v_saved, 'deleted', v_deleted);
END;
$$;

REVOKE ALL ON FUNCTION public.save_exhibition_booths(UUID, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_exhibition_booths(UUID, JSONB, JSONB) TO authenticated;

COMMIT;
