-- Base schema for tests: migrations 001–011 combined (the same file the live database was set up from).
-- The tests apply 012 and later on top of it.
-- =========================================================================
-- بوث هب | Booth Hub - تأسيس قاعدة نظيفة (بدون بيانات)
-- يجمع ملفات supabase/migrations بالترتيب، ويحذف منها:
--   - البيانات التجريبية في نهاية 001
--   - 003 (يعتمد على organizer_id الذي لا يستخدمه الكود، ويفشل على قاعدة جديدة)
--   - 004 (تعديل بيانات معرض تجريبي)
--   - القسم 7 من 008 (ربط حسابين من القاعدة القديمة)
-- يُشغَّل مرة واحدة على مشروع Supabase جديد فارغ، ككتلة واحدة: ينجح كله أو لا شيء.
-- =========================================================================

BEGIN;

-- ######## 001_initial_schema.sql ########
-- ========================================================
-- بوث هب | Booth Hub - Database Schema & Security (Supabase)
-- ========================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    account_type TEXT NOT NULL CHECK (account_type IN ('exhibitor', 'organizer')),
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 2. Organizations Table
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    contact_email TEXT,
    phone TEXT,
    logo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 3. Organization Members Table
CREATE TABLE IF NOT EXISTS public.organization_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(organization_id, user_id)
);

-- 4. Exhibitions Table
CREATE TABLE IF NOT EXISTS public.exhibitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    city TEXT NOT NULL,
    venue TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    booking_start_date DATE,
    booking_end_date DATE,
    cover_image_url TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 5. Exhibition Plans Table
CREATE TABLE IF NOT EXISTS public.exhibition_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exhibition_id UUID NOT NULL REFERENCES public.exhibitions(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    plan_file_url TEXT,
    width NUMERIC DEFAULT 800,
    height NUMERIC DEFAULT 600,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 6. Booths Table
CREATE TABLE IF NOT EXISTS public.booths (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exhibition_id UUID NOT NULL REFERENCES public.exhibitions(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES public.exhibition_plans(id) ON DELETE SET NULL,
    booth_number TEXT NOT NULL,
    size_sqm NUMERIC NOT NULL DEFAULT 9,
    price NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'SAR',
    position_x NUMERIC NOT NULL DEFAULT 0,
    position_y NUMERIC NOT NULL DEFAULT 0,
    width NUMERIC NOT NULL DEFAULT 60,
    height NUMERIC NOT NULL DEFAULT 60,
    rotation NUMERIC NOT NULL DEFAULT 0,
    amenities JSONB DEFAULT '[]'::jsonb,
    operational_status TEXT NOT NULL DEFAULT 'operational' CHECK (operational_status IN ('operational', 'maintenance', 'disabled')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(exhibition_id, booth_number)
);

-- 7. Bookings Table
CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_reference TEXT NOT NULL UNIQUE,
    booth_id UUID NOT NULL REFERENCES public.booths(id) ON DELETE RESTRICT,
    exhibition_id UUID NOT NULL REFERENCES public.exhibitions(id) ON DELETE RESTRICT,
    exhibitor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    organization_name TEXT,
    contact_name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    total_amount NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'SAR',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'rejected', 'expired')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Atomic constraint to prevent double bookings on active bookings
CREATE UNIQUE INDEX IF NOT EXISTS unique_active_booth_booking
ON public.bookings (booth_id)
WHERE status IN ('pending', 'confirmed');

-- 8. Payments Table
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_transaction_id TEXT,
    amount NUMERIC NOT NULL,
    currency TEXT NOT NULL DEFAULT 'SAR',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 9. Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
    is_read BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 10. Audit Logs Table
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ========================================================
-- Trigger: Auto-create profile on user signup
-- ========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, phone, account_type)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'مستخدم جديد'),
        NEW.email,
        NEW.raw_user_meta_data->>'phone',
        COALESCE(NEW.raw_user_meta_data->>'account_type', 'exhibitor')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========================================================
-- Row Level Security (RLS)
-- ========================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exhibitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exhibition_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booths ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Public profiles are viewable by everyone" 
ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile" 
ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Organizations Policies
CREATE POLICY "Organizations are viewable by everyone" 
ON public.organizations FOR SELECT USING (true);

-- ========================================================
-- RLS Helper Functions (SECURITY DEFINER to prevent recursion)
-- ========================================================
CREATE OR REPLACE FUNCTION public.is_organization_member(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = org_id
      AND om.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_organization_admin(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = org_id
      AND om.user_id = auth.uid()
      AND om.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_exhibition_organizer(exh_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exhibitions e
    JOIN public.organization_members om ON e.organization_id = om.organization_id
    WHERE e.id = exh_id
      AND om.user_id = auth.uid()
  );
$$;

CREATE POLICY "Members can update their organization" 
ON public.organizations FOR UPDATE USING (
    public.is_organization_admin(id)
);

CREATE POLICY "Authenticated users can create organization"
ON public.organizations FOR INSERT TO authenticated WITH CHECK (true);

-- Organization Members Policies
CREATE POLICY "Organization members viewable by self or org members"
ON public.organization_members FOR SELECT USING (
    user_id = auth.uid() OR public.is_organization_member(organization_id)
);

CREATE POLICY "Authenticated users can join or add members"
ON public.organization_members FOR INSERT TO authenticated WITH CHECK (true);

-- Exhibitions Policies
CREATE POLICY "Published exhibitions are viewable by everyone"
ON public.exhibitions FOR SELECT USING (
    status = 'published' OR 
    (auth.uid() IS NOT NULL AND public.is_organization_member(organization_id))
);

CREATE POLICY "Organizers can create exhibitions"
ON public.exhibitions FOR INSERT TO authenticated WITH CHECK (
    public.is_organization_member(organization_id)
);

CREATE POLICY "Organizers can update their exhibitions"
ON public.exhibitions FOR UPDATE TO authenticated USING (
    public.is_organization_member(organization_id)
);

-- Booths Policies
CREATE POLICY "Booths viewable by everyone"
ON public.booths FOR SELECT USING (true);

CREATE POLICY "Organizers can manage booths"
ON public.booths FOR ALL TO authenticated USING (
    public.is_exhibition_organizer(booths.exhibition_id)
);

-- Bookings Policies
CREATE POLICY "Exhibitors can view their own bookings"
ON public.bookings FOR SELECT TO authenticated USING (
    exhibitor_id = auth.uid() OR public.is_exhibition_organizer(bookings.exhibition_id)
);

CREATE POLICY "Exhibitors can create bookings"
ON public.bookings FOR INSERT TO authenticated WITH CHECK (
    exhibitor_id = auth.uid()
);

CREATE POLICY "Exhibitors can cancel or organizers can update bookings"
ON public.bookings FOR UPDATE TO authenticated USING (
    exhibitor_id = auth.uid() OR public.is_exhibition_organizer(bookings.exhibition_id)
);

-- Notifications Policies
CREATE POLICY "Users can view their own notifications"
ON public.notifications FOR SELECT TO authenticated USING (
    user_id = auth.uid()
);

CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE TO authenticated USING (
    user_id = auth.uid()
);

-- ========================================================
-- Atomic Booth Booking RPC (Safe Concurrent Booking)
-- ========================================================
CREATE OR REPLACE FUNCTION public.create_booth_booking(
    p_booth_id UUID,
    p_exhibition_id UUID,
    p_organization_name TEXT,
    p_contact_name TEXT,
    p_contact_phone TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_booth RECORD;
    v_booking_ref TEXT;
    v_booking_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'المستخدم غير مسجل الدخول';
    END IF;

    -- Lock the booth row for update to ensure atomic state check
    SELECT * INTO v_booth
    FROM public.booths
    WHERE id = p_booth_id AND exhibition_id = p_exhibition_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البوث غير موجود في هذا المعرض';
    END IF;

    IF v_booth.operational_status != 'operational' THEN
        RAISE EXCEPTION 'البوث غير متاح حالياً للحجز (تحت الصيانة أو مغلق)';
    END IF;

    -- Check if there is already an active booking
    IF EXISTS (
        SELECT 1 FROM public.bookings
        WHERE booth_id = p_booth_id AND status IN ('pending', 'confirmed')
    ) THEN
        RAISE EXCEPTION 'عذراً، هذا البوث محجوز بالفعل أو قيد المراجعة';
    END IF;

    -- Generate reference
    v_booking_ref := 'BH-' || TO_CHAR(NOW(), 'YYMM') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT), 1, 6));

    -- Insert Booking
    INSERT INTO public.bookings (
        booking_reference,
        booth_id,
        exhibition_id,
        exhibitor_id,
        organization_name,
        contact_name,
        contact_phone,
        total_amount,
        currency,
        status
    ) VALUES (
        v_booking_ref,
        p_booth_id,
        p_exhibition_id,
        v_user_id,
        p_organization_name,
        p_contact_name,
        p_contact_phone,
        v_booth.price,
        v_booth.currency,
        'pending'
    ) RETURNING id INTO v_booking_id;

    -- Create notification for user
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        'تم استلام طلب الحجز',
        'تم استلام طلب حجز البوث رقم ' || v_booth.booth_number || ' بنجاح وهو قيد المراجعة.',
        'success'
    );

    RETURN jsonb_build_object(
        'success', true,
        'booking_id', v_booking_id,
        'booking_reference', v_booking_ref
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ######## 002_fix_rls_recursion.sql ########
-- ========================================================
-- بوث هب | Booth Hub - Fix RLS Infinite Recursion Migration
-- ========================================================

-- 1. Helper Functions (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_organization_member(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = org_id
      AND om.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_organization_admin(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = org_id
      AND om.user_id = auth.uid()
      AND om.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_exhibition_organizer(exh_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exhibitions e
    JOIN public.organization_members om ON e.organization_id = om.organization_id
    WHERE e.id = exh_id
      AND om.user_id = auth.uid()
  );
$$;

-- 2. Drop existing recursive policies
DROP POLICY IF EXISTS "Organization members viewable by members" ON public.organization_members;
DROP POLICY IF EXISTS "Organization members viewable by self or org members" ON public.organization_members;
DROP POLICY IF EXISTS "Members can update their organization" ON public.organizations;
DROP POLICY IF EXISTS "Published exhibitions are viewable by everyone" ON public.exhibitions;
DROP POLICY IF EXISTS "Organizers can create exhibitions" ON public.exhibitions;
DROP POLICY IF EXISTS "Organizers can update their exhibitions" ON public.exhibitions;
DROP POLICY IF EXISTS "Organizers can manage booths" ON public.booths;
DROP POLICY IF EXISTS "Exhibitors can view their own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Exhibitors can cancel or organizers can update bookings" ON public.bookings;

-- 3. Re-create safe, non-recursive policies

-- Organization Members: Direct condition for current user + safe helper for organization co-members
CREATE POLICY "Organization members viewable by self or org members"
ON public.organization_members FOR SELECT USING (
    user_id = auth.uid() OR public.is_organization_member(organization_id)
);

-- Organizations: Secure check via helper function
CREATE POLICY "Members can update their organization" 
ON public.organizations FOR UPDATE USING (
    public.is_organization_admin(id)
);

-- Exhibitions: View published exhibitions or own draft exhibitions via helper function
CREATE POLICY "Published exhibitions are viewable by everyone"
ON public.exhibitions FOR SELECT USING (
    status = 'published' OR 
    (auth.uid() IS NOT NULL AND public.is_organization_member(organization_id))
);

CREATE POLICY "Organizers can create exhibitions"
ON public.exhibitions FOR INSERT TO authenticated WITH CHECK (
    public.is_organization_member(organization_id)
);

CREATE POLICY "Organizers can update their exhibitions"
ON public.exhibitions FOR UPDATE TO authenticated USING (
    public.is_organization_member(organization_id)
);

-- Booths: Viewable by everyone, managed by verified exhibition organizers
CREATE POLICY "Organizers can manage booths"
ON public.booths FOR ALL TO authenticated USING (
    public.is_exhibition_organizer(booths.exhibition_id)
);

-- Bookings: Exhibitors view their own bookings; Organizers view bookings for their exhibitions
CREATE POLICY "Exhibitors can view their own bookings"
ON public.bookings FOR SELECT TO authenticated USING (
    exhibitor_id = auth.uid() OR public.is_exhibition_organizer(bookings.exhibition_id)
);

CREATE POLICY "Exhibitors can cancel or organizers can update bookings"
ON public.bookings FOR UPDATE TO authenticated USING (
    exhibitor_id = auth.uid() OR public.is_exhibition_organizer(bookings.exhibition_id)
);

-- ######## 002_prevent_organizer_self_booking.sql ########
-- ========================================================
-- بوث هب | Booth Hub - Migration 002
-- منع منظم المعرض أو مديريه من حجز بوث داخل معرضهم الخاص
-- ========================================================

-- 1. تحديث دالة التحقق من صفة منظم/مدير المعرض (SECURITY DEFINER لمنع التكرار اللانهائي)
CREATE OR REPLACE FUNCTION public.is_exhibition_organizer(exh_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exhibitions e
    LEFT JOIN public.organizations o ON e.organization_id = o.id
    LEFT JOIN public.organization_members om ON e.organization_id = om.organization_id
    LEFT JOIN public.profiles p ON p.id = auth.uid()
    WHERE e.id = exh_id
      AND (
        om.user_id = auth.uid()
        OR (p.email IS NOT NULL AND LOWER(TRIM(o.contact_email)) = LOWER(TRIM(p.email)))
      )
  );
$$;

-- 2. تحديث سياسة الأمان RLS على جدول الحجوزات (bookings) لمنع منظم المعرض من إنشاء حجز
DROP POLICY IF EXISTS "Exhibitors can create bookings" ON public.bookings;

CREATE POLICY "Exhibitors can create bookings"
ON public.bookings FOR INSERT TO authenticated WITH CHECK (
    exhibitor_id = auth.uid()
    AND NOT public.is_exhibition_organizer(bookings.exhibition_id)
);

-- 3. تحديث الدالة الذرية create_booth_booking لمنع حجز المنظم داخل المعرض
CREATE OR REPLACE FUNCTION public.create_booth_booking(
    p_booth_id UUID,
    p_exhibition_id UUID,
    p_organization_name TEXT,
    p_contact_name TEXT,
    p_contact_phone TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID;
    v_booth RECORD;
    v_booking_ref TEXT;
    v_booking_id UUID;
    v_is_organizer BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'المستخدم غير مسجل الدخول';
    END IF;

    -- التحقق الأمني الصارم: منع منظم أو مدير المعرض من حجز بوث داخل هذا المعرض
    IF public.is_exhibition_organizer(p_exhibition_id) THEN
        RAISE EXCEPTION 'لا يمكنك حجز بوث في معرض تديره. يمكنك إدارة البوثات والحجوزات من لوحة تحكم المنظم.';
    END IF;

    -- قفل سجل البوث للتأكد من عدم الحجز المتزامن
    SELECT * INTO v_booth
    FROM public.booths
    WHERE id = p_booth_id AND exhibition_id = p_exhibition_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البوث غير موجود في هذا المعرض';
    END IF;

    IF v_booth.operational_status != 'operational' THEN
        RAISE EXCEPTION 'البوث غير متاح حالياً للحجز (تحت الصيانة أو مغلق)';
    END IF;

    -- التحقق من عدم وجود حجز نشط سابق
    IF EXISTS (
        SELECT 1 FROM public.bookings
        WHERE booth_id = p_booth_id AND status IN ('pending', 'confirmed')
    ) THEN
        RAISE EXCEPTION 'عذراً، هذا البوث محجوز بالفعل أو قيد المراجعة';
    END IF;

    -- توليد رقم الحجز المرجعي الفريد
    v_booking_ref := 'BH-' || TO_CHAR(NOW(), 'YYMM') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT), 1, 6));

    -- إدراج الحجز
    INSERT INTO public.bookings (
        booking_reference,
        booth_id,
        exhibition_id,
        exhibitor_id,
        organization_name,
        contact_name,
        contact_phone,
        total_amount,
        currency,
        status
    ) VALUES (
        v_booking_ref,
        p_booth_id,
        p_exhibition_id,
        v_user_id,
        p_organization_name,
        p_contact_name,
        p_contact_phone,
        v_booth.price,
        v_booth.currency,
        'pending'
    ) RETURNING id INTO v_booking_id;

    -- إنشاء إشعار للمستخدم
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        'تم استلام طلب الحجز',
        'تم استلام طلب حجز البوث رقم ' || v_booth.booth_number || ' بنجاح وهو قيد المراجعة.',
        'success'
    );

    RETURN jsonb_build_object(
        'success', true,
        'booking_id', v_booking_id,
        'booking_reference', v_booking_ref
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ######## 005_newsletter_subscribers.sql ########
-- ========================================================
-- بوث هب | Booth Hub - Newsletter Subscribers Table
-- ========================================================

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Allow anyone (public/anon) to subscribe with an email
DROP POLICY IF EXISTS "Public can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Public can subscribe to newsletter"
ON public.newsletter_subscribers FOR INSERT
WITH CHECK (email IS NOT NULL AND email <> '');

-- Only authenticated admins/service role can view subscriber emails
DROP POLICY IF EXISTS "Service role or admins can view subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Service role or admins can view subscribers"
ON public.newsletter_subscribers FOR SELECT
TO authenticated
USING (true);

-- ######## 006_exhibitions_management_and_storage.sql ########
-- Migration 006: Exhibition Management, Visibility Toggling, and Cover Image Storage
-- Platform: BoothHub (بوث هب)

-- 1. Ensure cover_image_url exists
ALTER TABLE public.exhibitions 
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

-- 2. Update status constraint to permit 'hidden'
DO $$
BEGIN
  -- Drop constraint if exists
  ALTER TABLE public.exhibitions DROP CONSTRAINT IF EXISTS exhibitions_status_check;
  
  -- Add updated check constraint including 'hidden'
  ALTER TABLE public.exhibitions 
    ADD CONSTRAINT exhibitions_status_check 
    CHECK (status IN ('draft', 'published', 'hidden', 'cancelled', 'completed'));
EXCEPTION
  WHEN others THEN
    RAISE NOTICE 'Constraint update handled or not applicable: %', SQLERRM;
END $$;

-- 3. Storage bucket configuration for exhibitions cover images
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
    -- Create bucket if not exists
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'exhibitions',
      'exhibitions',
      true,
      5242880, -- 5MB limit
      ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
    )
    ON CONFLICT (id) DO UPDATE SET
      public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];

    -- Public Read policy
    DROP POLICY IF EXISTS "Public can view exhibition covers" ON storage.objects;
    CREATE POLICY "Public can view exhibition covers"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'exhibitions');

    -- Authenticated Insert policy
    DROP POLICY IF EXISTS "Organizers can upload exhibition covers" ON storage.objects;
    CREATE POLICY "Organizers can upload exhibition covers"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'exhibitions');

    -- Authenticated Update policy
    DROP POLICY IF EXISTS "Organizers can update exhibition covers" ON storage.objects;
    CREATE POLICY "Organizers can update exhibition covers"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (bucket_id = 'exhibitions');
  END IF;
EXCEPTION
  WHEN others THEN
    RAISE NOTICE 'Storage bucket configuration notice: %', SQLERRM;
END $$;

-- ######## 007_fix_cascade_deletion_and_rls.sql ########
-- Migration 007: Safe Cascade Deletion and Organizer RLS Policies
-- Platform: BoothHub (بوث هب)
-- Description:
-- 1. Updates Foreign Key constraints to CASCADE on deletion for child exhibition assets.
-- 2. Grants delete permissions to authenticated organizers for their own exhibitions and child booths.
-- 3. Enables organizers to cancel bookings belonging to their exhibitions upon deletion/cancellation.
-- 4. Cleans up any legacy orphaned booths that have no corresponding parent exhibition row.

-- 1. Foreign Key Cascades: Ensure booths and floor plans cascade on exhibition deletion
DO $$
BEGIN
  -- Re-apply foreign key for booths if not cascading
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'booths_exhibition_id_fkey' AND table_name = 'booths'
  ) THEN
    ALTER TABLE public.booths DROP CONSTRAINT booths_exhibition_id_fkey;
  END IF;

  ALTER TABLE public.booths
    ADD CONSTRAINT booths_exhibition_id_fkey
    FOREIGN KEY (exhibition_id)
    REFERENCES public.exhibitions(id)
    ON DELETE CASCADE;

  -- Re-apply foreign key for booth_floor_plans if table exists
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'booth_floor_plans') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'booth_floor_plans_exhibition_id_fkey' AND table_name = 'booth_floor_plans'
    ) THEN
      ALTER TABLE public.booth_floor_plans DROP CONSTRAINT booth_floor_plans_exhibition_id_fkey;
    END IF;

    ALTER TABLE public.booth_floor_plans
      ADD CONSTRAINT booth_floor_plans_exhibition_id_fkey
      FOREIGN KEY (exhibition_id)
      REFERENCES public.exhibitions(id)
      ON DELETE CASCADE;
  END IF;
EXCEPTION
  WHEN others THEN
    RAISE NOTICE 'Notice updating foreign key constraints: %', SQLERRM;
END $$;

-- 2. RLS Policy: Organizers can delete their own exhibitions
DROP POLICY IF EXISTS "Organizers can delete own exhibitions" ON public.exhibitions;
CREATE POLICY "Organizers can delete own exhibitions"
ON public.exhibitions FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = exhibitions.organization_id
      AND om.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.organizations org
    WHERE org.id = exhibitions.organization_id
      AND org.contact_email = auth.jwt() ->> 'email'
  )
);

-- 3. RLS Policy: Organizers can delete booths of their own exhibitions
DROP POLICY IF EXISTS "Organizers can delete booths of own exhibitions" ON public.booths;
CREATE POLICY "Organizers can delete booths of own exhibitions"
ON public.booths FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.exhibitions e
    JOIN public.organization_members om ON om.organization_id = e.organization_id
    WHERE e.id = booths.exhibition_id
      AND om.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.exhibitions e
    JOIN public.organizations org ON org.id = e.organization_id
    WHERE e.id = booths.exhibition_id
      AND org.contact_email = auth.jwt() ->> 'email'
  )
  -- Also allow deletion of orphaned booths if no parent exhibition exists
  OR NOT EXISTS (
    SELECT 1 FROM public.exhibitions e
    WHERE e.id = booths.exhibition_id
  )
);

-- 4. RLS Policy: Organizers can update bookings belonging to their exhibitions (e.g. marking as cancelled)
DROP POLICY IF EXISTS "Organizers can cancel bookings of own exhibitions" ON public.bookings;
CREATE POLICY "Organizers can cancel bookings of own exhibitions"
ON public.bookings FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.exhibitions e
    JOIN public.organization_members om ON om.organization_id = e.organization_id
    WHERE e.id = bookings.exhibition_id
      AND om.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.exhibitions e
    JOIN public.organizations org ON org.id = e.organization_id
    WHERE e.id = bookings.exhibition_id
      AND org.contact_email = auth.jwt() ->> 'email'
  )
);

-- 5. Safe Data Cleanup: Clean up orphaned booths that do not belong to any existing exhibition
DELETE FROM public.booths
WHERE exhibition_id NOT IN (SELECT id FROM public.exhibitions);

-- ######## 008_secure_organizer_provisioning.sql ########
-- =========================================================================
-- بوث هب | Booth Hub - المرحلة الثانية: عزل وإنشاء منظمات المنظمين بأمان تام
-- Migration: 008_secure_organizer_provisioning.sql
-- =========================================================================

-- 1. تطهير وإسقاط جميع سياسات الإدراج (INSERT) المفتوحة والقديمة مع ضمان قابلية إعادة التشغيل
DROP POLICY IF EXISTS "Authenticated users can join or add members" ON public.organization_members;
DROP POLICY IF EXISTS "Members can add other members" ON public.organization_members;
DROP POLICY IF EXISTS "Only organization admins can add members" ON public.organization_members;
DROP POLICY IF EXISTS "Only verified organization admins can add members" ON public.organization_members;
DROP POLICY IF EXISTS "Admins can only add non-owner members" ON public.organization_members;
DROP POLICY IF EXISTS "Organization members viewable by self or org members" ON public.organization_members;
DROP POLICY IF EXISTS "Admins can update non-owner members" ON public.organization_members;
DROP POLICY IF EXISTS "Only owners can remove members or self remove" ON public.organization_members;

-- 2. سياسة قراءة محكمة: المنظم يرى عضوياته هو فقط أو أعضاء منظمته
CREATE POLICY "Organization members viewable by self or org members"
ON public.organization_members FOR SELECT TO authenticated
USING (
    user_id = auth.uid() OR public.is_organization_member(organization_id)
);

-- 3. سياسة إدراج صارمة ومقيدة للأدوار (قابلية إعادة التشغيل Idempotent):
-- أ) لا يمكن لأي مستخدم إضافة أعضاء إلا إذا كان مالكاً أو مديراً للمنظمة (is_organization_admin).
-- ب) يُمنع منعاً باتاً للمدير العادي (أو أي شخص عبر الإدراج المباشر) منح دور 'owner' لأي مستخدم آخر.
--    منح دور 'owner' مقتصر حصراً على دالة إنشاء المنظمة الآمنة (secure_provision_organizer_organization).
--    الأدوار المسموح إضافتها بواسطة المديرين هي فقط: 'admin' و 'member'.
CREATE POLICY "Admins can only add non-owner members"
ON public.organization_members FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_admin(organization_id)
    AND role IN ('admin', 'member')
);

-- 4. سياسة تعديل محكمة (UPDATE):
-- أ) لا يمكن لأي مستخدم تعديل سجلات العضوية إلا مديري المنظمة (is_organization_admin).
-- ب) يُمنع منعاً باتاً ترقية أي عضو لدور 'owner'.
-- ج) لا يمكن تعديل سجل المالك الحالي (role = 'owner') عبر التعديل المباشر لمنع سلبه ملكيته.
CREATE POLICY "Admins can update non-owner members"
ON public.organization_members FOR UPDATE TO authenticated
USING (
    public.is_organization_admin(organization_id)
    AND role <> 'owner'
)
WITH CHECK (
    public.is_organization_admin(organization_id)
    AND role IN ('admin', 'member')
);

-- 5. سياسة حذف العضوية (DELETE):
-- أ) يُمنع منعاً باتاً للمالك حذف سجل عضويته أو إزالة ملكيته (role <> 'owner' إلزامي دائماً).
-- ب) يُسمح للعضو العادي أو المدير بالانسحاب من المنظمة بحذف عضويته بنفسه (user_id = auth.uid()).
-- ج) يُسمح لمالك المنظمة فقط بحذف وإزالة عضويات الأعضاء الآخرين (بشرط ألا يكون السجل المستهدف لمالك).
CREATE POLICY "Only owners can remove members or self remove"
ON public.organization_members FOR DELETE TO authenticated
USING (
    role <> 'owner'
    AND (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.organization_members om
            WHERE om.organization_id = organization_members.organization_id
              AND om.user_id = auth.uid()
              AND om.role = 'owner'
        )
    )
);

-- =========================================================================
-- 6. دالة RPC الأمنية المحمية: secure_provision_organizer_organization
-- =========================================================================
CREATE OR REPLACE FUNCTION public.secure_provision_organizer_organization(
    org_display_name TEXT DEFAULT NULL,
    org_phone TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = '' -- حماية تامة ضد هجمات البحث، تأهيل جميع الأسماء صراحة
AS $$
DECLARE
    v_user_id UUID;
    v_user_email TEXT;
    v_account_type TEXT;
    v_existing_org_id UUID;
    v_existing_role TEXT;
    v_new_org_id UUID;
    v_final_name TEXT;
    v_phone TEXT;
BEGIN
    -- أ) التحقق الصارم من جلسة المستخدم الحالية من توكن JWT
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'غير مصرح: يجب تسجيل الدخول أولاً';
    END IF;

    -- ب) منع التكرار المتزامن عبر قفل استشاري مرتبط بهوية المستخدم
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_user_id::text));

    -- ج) استخراج بيانات المستخدم الموثقة في profiles
    SELECT p.account_type, p.email, p.phone 
    INTO v_account_type, v_user_email, v_phone
    FROM public.profiles p
    WHERE p.id = v_user_id;

    IF v_user_email IS NULL THEN
        v_user_email := auth.jwt() ->> 'email';
    END IF;

    -- د) التحقق من أن الحساب مخصص للمنظمين فقط
    IF v_account_type IS DISTINCT FROM 'organizer' THEN
        RAISE EXCEPTION 'غير مصرح: هذه العملية مخصصة لحسابات المنظمين فقط';
    END IF;

    -- هـ) التحقق من العضويات السابقة للمستخدم في organization_members
    SELECT om.organization_id, om.role 
    INTO v_existing_org_id, v_existing_role
    FROM public.organization_members om
    WHERE om.user_id = v_user_id
    ORDER BY CASE WHEN om.role = 'owner' THEN 1 WHEN om.role = 'admin' THEN 2 ELSE 3 END
    LIMIT 1;

    -- إذا كان المستخدم مسجلاً بدور member عادي: نمنع إنشاء منظمة ونمنع انتحال دور المدير
    IF v_existing_org_id IS NOT NULL AND v_existing_role NOT IN ('owner', 'admin') THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', false,
            'is_new', false,
            'organization_id', v_existing_org_id,
            'role', v_existing_role,
            'error', 'حسابك مسجل كعضو في منظمة قائمة وليس لديك صلاحية إدارة معارض مستقلة'
        );
    END IF;

    -- إذا كان مسجلاً كـ owner أو admin: نعيد المنظمة فوراً ونمنع التكرار
    IF v_existing_org_id IS NOT NULL THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', true,
            'is_new', false,
            'organization_id', v_existing_org_id,
            'role', v_existing_role
        );
    END IF;

    -- و) إنشاء منظمة مستقلة جديدة كلياً لهذا المنظم مع استخدام الصياغة القياسية الدقيقة
    v_final_name := COALESCE(NULLIF(pg_catalog.btrim(org_display_name), ''), 'مؤسسة لتنظيم المعارض');
    v_phone := COALESCE(NULLIF(pg_catalog.btrim(org_phone), ''), v_phone, '');

    INSERT INTO public.organizations (name, contact_email, phone)
    VALUES (v_final_name, v_user_email, v_phone)
    RETURNING id INTO v_new_org_id;

    -- ز) ربط المستخدم بالمنظمة كـ owner بشكل حصري (الجهة الوحيدة المخولة بمنح دور owner)
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_new_org_id, v_user_id, 'owner');

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'is_new', true,
        'organization_id', v_new_org_id,
        'role', 'owner'
    );
END;
$$;

-- سحب الصلاحيات من الجميع ومنحها فقط للمستخدمين الموثقين
REVOKE ALL ON FUNCTION public.secure_provision_organizer_organization(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.secure_provision_organizer_organization(TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.secure_provision_organizer_organization(TEXT, TEXT) TO authenticated;

-- ######## 009_create_exhibitions_storage.sql ########
-- Migration 009: Setup Exhibitions Storage Bucket and Access Policies
-- Platform: BoothHub (بوث هب)
-- Purpose: Enable permanent cover image uploads to Supabase Storage with strict organizer isolation and public CDN access

-- 1. Create or update the 'exhibitions' bucket in Supabase Storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'exhibitions',
  'exhibitions',
  true,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];

-- 2. Storage RLS Policies for 'exhibitions' bucket

-- Public read: Anyone (visitors, exhibitors, organizers) can view and download cover images
DROP POLICY IF EXISTS "Public can view exhibition covers" ON storage.objects;
CREATE POLICY "Public can view exhibition covers"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'exhibitions');

-- Upload: Organizers can ONLY upload cover images into their own user folder or where they own the object
DROP POLICY IF EXISTS "Organizers can upload exhibition covers" ON storage.objects;
CREATE POLICY "Organizers can upload exhibition covers"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'exhibitions'
    AND (
      (storage.foldername(name))[1] = (auth.uid())::text
      OR owner = (select auth.uid())
    )
  );

-- Update: Organizers can ONLY update or replace their own cover images (cannot touch other organizers' images)
DROP POLICY IF EXISTS "Organizers can update exhibition covers" ON storage.objects;
CREATE POLICY "Organizers can update exhibition covers"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'exhibitions'
    AND (
      (storage.foldername(name))[1] = (auth.uid())::text
      OR owner = (select auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'exhibitions'
    AND (
      (storage.foldername(name))[1] = (auth.uid())::text
      OR owner = (select auth.uid())
    )
  );

-- Delete: Organizers can ONLY delete their own cover images (cannot delete other organizers' images)
DROP POLICY IF EXISTS "Organizers can delete exhibition covers" ON storage.objects;
CREATE POLICY "Organizers can delete exhibition covers"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'exhibitions'
    AND (
      (storage.foldername(name))[1] = (auth.uid())::text
      OR owner = (select auth.uid())
    )
  );

-- ######## 010_secure_booking_permissions.sql ########
-- =========================================================================
-- بوث هب | Booth Hub - Migration 010: تأمين صلاحيات الحجوزات
-- =========================================================================
-- قبل هذا الملف كان أي عارض مسجل يستطيع، عبر Supabase API مباشرة:
--   1) إدراج حجز بحالة confirmed وبأي مبلغ.
--   2) تعديل حالة حجزه أو مبلغه أو البوث المرتبط به.
--   3) انتحال صفة منظم بتغيير profiles.email إلى بريد المنظمة المعلن.
--
-- بعده:
--   - إنشاء الحجز عبر الدالة create_booth_booking فقط (السعر من البوث، والحالة pending).
--   - العمودان الوحيدان القابلان للتعديل: status و updated_at.
--   - العارض يلغي حجزه فقط، والمنظم يؤكد أو يرفض أو يلغي.
--
-- انشر تحديث src/app/actions/bookings.ts معه. الملف قابل لإعادة التشغيل،
-- ولا يعدّل بيانات أي حجز، ولا يعتمد على العمود organizer_id من Migration 003.
-- =========================================================================


-- 1. صفة المنظم: عضوية المنظمة، أو البريد الموثق في الجلسة (وليس profiles.email القابل للتعديل)
CREATE OR REPLACE FUNCTION public.is_exhibition_organizer(exh_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exhibitions e
    JOIN public.organization_members om ON om.organization_id = e.organization_id
    WHERE e.id = exh_id
      AND om.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.exhibitions e
    JOIN public.organizations o ON o.id = e.organization_id
    WHERE e.id = exh_id
      AND NULLIF(pg_catalog.btrim(o.contact_email), '') IS NOT NULL
      AND pg_catalog.lower(pg_catalog.btrim(o.contact_email))
        = pg_catalog.lower(pg_catalog.btrim(auth.jwt() ->> 'email'))
  );
$$;

-- 2. إسقاط كل سياسات جدول الحجوزات أياً كان اسمها، لأن السياسات المتساهلة تُجمع بـ OR
--    وبقاء واحدة قديمة يكفي لإبطال الإصلاح
DO $$
DECLARE
  v_policy RECORD;
BEGIN
  FOR v_policy IN
    SELECT policyname FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'bookings'
  LOOP
    EXECUTE pg_catalog.format('DROP POLICY %I ON public.bookings', v_policy.policyname);
  END LOOP;
END $$;

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- 3. صلاحيات الجدول: لا إدراج ولا حذف مباشر، والتعديل على عمودين فقط
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bookings TO authenticated;
GRANT UPDATE (status, updated_at) ON public.bookings TO authenticated;

-- 4. السياسات الجديدة
CREATE POLICY "Bookings viewable by exhibitor or organizer"
ON public.bookings FOR SELECT TO authenticated
USING (
  exhibitor_id = auth.uid()
  OR public.is_exhibition_organizer(exhibition_id)
);

CREATE POLICY "Exhibitors can only cancel own active bookings"
ON public.bookings FOR UPDATE TO authenticated
USING (
  exhibitor_id = auth.uid()
  AND status IN ('pending', 'confirmed')
)
WITH CHECK (
  exhibitor_id = auth.uid()
  AND status = 'cancelled'
);

CREATE POLICY "Organizers can decide bookings of own exhibitions"
ON public.bookings FOR UPDATE TO authenticated
USING (
  public.is_exhibition_organizer(exhibition_id)
)
WITH CHECK (
  public.is_exhibition_organizer(exhibition_id)
  AND status IN ('confirmed', 'rejected', 'cancelled')
);

-- 5. دالة الحجز: أصبحت المسار الوحيد، فأضيف إليها التحقق من نشر المعرض وتثبيت search_path
CREATE OR REPLACE FUNCTION public.create_booth_booking(
    p_booth_id UUID,
    p_exhibition_id UUID,
    p_organization_name TEXT,
    p_contact_name TEXT,
    p_contact_phone TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_booth RECORD;
    v_booking_ref TEXT;
    v_booking_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'المستخدم غير مسجل الدخول';
    END IF;

    IF public.is_exhibition_organizer(p_exhibition_id) THEN
        RAISE EXCEPTION 'لا يمكنك حجز بوث في معرض تديره. يمكنك إدارة البوثات والحجوزات من لوحة تحكم المنظم.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.exhibitions e
        WHERE e.id = p_exhibition_id AND e.status = 'published'
    ) THEN
        RAISE EXCEPTION 'هذا المعرض غير متاح للحجز حالياً';
    END IF;

    -- قفل سجل البوث لمنع الحجز المتزامن
    SELECT * INTO v_booth
    FROM public.booths
    WHERE id = p_booth_id AND exhibition_id = p_exhibition_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'البوث غير موجود في هذا المعرض';
    END IF;

    IF v_booth.operational_status <> 'operational' THEN
        RAISE EXCEPTION 'البوث غير متاح حالياً للحجز (تحت الصيانة أو مغلق)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.bookings
        WHERE booth_id = p_booth_id AND status IN ('pending', 'confirmed')
    ) THEN
        RAISE EXCEPTION 'عذراً، هذا البوث محجوز بالفعل أو قيد المراجعة';
    END IF;

    v_booking_ref := 'BH-' || pg_catalog.to_char(pg_catalog.now(), 'YYMM') || '-'
        || pg_catalog.upper(pg_catalog.substr(pg_catalog.md5(pg_catalog.random()::TEXT), 1, 6));

    INSERT INTO public.bookings (
        booking_reference, booth_id, exhibition_id, exhibitor_id,
        organization_name, contact_name, contact_phone,
        total_amount, currency, status
    ) VALUES (
        v_booking_ref, p_booth_id, p_exhibition_id, v_user_id,
        p_organization_name, p_contact_name, p_contact_phone,
        v_booth.price, v_booth.currency, 'pending'
    ) RETURNING id INTO v_booking_id;

    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        'تم استلام طلب الحجز',
        'تم استلام طلب حجز البوث رقم ' || v_booth.booth_number || ' بنجاح وهو قيد المراجعة.',
        'success'
    );

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'booking_id', v_booking_id,
        'booking_reference', v_booking_ref
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booth_booking(UUID, UUID, TEXT, TEXT, TEXT) TO authenticated;


-- =========================================================================
-- فحص يدوي اختياري (قراءة فقط): حجوزات يختلف مبلغها عن سعر البوث الحالي.
-- الاختلاف ليس دليلاً قاطعاً، فقد يكون المنظم غيّر السعر بعد الحجز.
--
-- SELECT b.booking_reference, b.status, b.total_amount, bo.price, b.created_at
-- FROM public.bookings b JOIN public.booths bo ON bo.id = b.booth_id
-- WHERE b.total_amount <> bo.price AND b.status IN ('pending', 'confirmed');
-- =========================================================================

-- ######## 011_private_contacts_and_booking_dates.sql ########
-- =========================================================================
-- بوث هب | Booth Hub - Migration 011: خصوصية بيانات التواصل وإغلاق حجز المعارض التي بدأت
-- =========================================================================
-- يُطبَّق بعد 010. قابل لإعادة التشغيل ولا يحذف أي بيانات.
--   - profiles: كل مستخدم يقرأ ملفه فقط (كان مقروءاً لأي زائر).
--   - organizations: تقرؤها الجهة نفسها فقط، لأنها تحوي بريد المنظم وجواله.
--   - exhibitions.organizer_name: اسم الجهة المعروض للزوار بدون بيانات تواصلها.
--   - newsletter_subscribers: لا يقرؤها إلا service_role.
--   - يُرفض أي حجز جديد من يوم بداية المعرض بتوقيت الرياض.
-- =========================================================================


-- 1. اسم الجهة المنظمة داخل المعرض، وتضبطه القاعدة وحدها
ALTER TABLE public.exhibitions ADD COLUMN IF NOT EXISTS organizer_name TEXT;

CREATE OR REPLACE FUNCTION public.set_exhibition_organizer_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.organizer_name := (SELECT o.name FROM public.organizations o WHERE o.id = NEW.organization_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_exhibition_organizer_name ON public.exhibitions;
CREATE TRIGGER set_exhibition_organizer_name
BEFORE INSERT OR UPDATE ON public.exhibitions
FOR EACH ROW EXECUTE FUNCTION public.set_exhibition_organizer_name();

CREATE OR REPLACE FUNCTION public.sync_organizer_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.exhibitions SET organizer_name = NEW.name WHERE organization_id = NEW.id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS sync_organizer_name ON public.organizations;
CREATE TRIGGER sync_organizer_name
AFTER UPDATE OF name ON public.organizations
FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name)
EXECUTE FUNCTION public.sync_organizer_name();

UPDATE public.exhibitions e
SET organizer_name = o.name
FROM public.organizations o
WHERE o.id = e.organization_id AND e.organizer_name IS DISTINCT FROM o.name;

-- 2. إسقاط كل سياسات القراءة القديمة على الجداول الثلاثة أياً كان اسمها
DO $$
DECLARE
  v_policy RECORD;
BEGIN
  FOR v_policy IN
    SELECT tablename, policyname FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND cmd = 'SELECT'
      AND tablename IN ('profiles', 'organizations', 'newsletter_subscribers')
  LOOP
    EXECUTE pg_catalog.format('DROP POLICY %I ON public.%I', v_policy.policyname, v_policy.tablename);
  END LOOP;
END $$;

CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT TO authenticated
USING (id = auth.uid());

CREATE POLICY "Organizations viewable by their own people"
ON public.organizations FOR SELECT TO authenticated
USING (
  public.is_organization_member(id)
  OR (
    NULLIF(pg_catalog.btrim(contact_email), '') IS NOT NULL
    AND pg_catalog.lower(pg_catalog.btrim(contact_email))
      = pg_catalog.lower(pg_catalog.btrim(auth.jwt() ->> 'email'))
  )
);

-- 3. لا حجز جديد من يوم بداية المعرض
CREATE OR REPLACE FUNCTION public.reject_started_exhibition_booking()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.exhibitions e
    WHERE e.id = NEW.exhibition_id
      AND e.start_date <= (pg_catalog.now() AT TIME ZONE 'Asia/Riyadh')::DATE
  ) THEN
    RAISE EXCEPTION 'انتهى وقت الحجز لأن المعرض بدأ';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reject_started_exhibition_booking ON public.bookings;
CREATE TRIGGER reject_started_exhibition_booking
BEFORE INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.reject_started_exhibition_booking();

COMMIT;
