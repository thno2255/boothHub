'use server'

import { createClient, createAdminClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { refreshPublicExhibitions } from '@/lib/refresh-public-data'
import { resolveExhibitionHasFloorplan } from '@/lib/exhibition-plan-mode'
import { normalizeLayout, parseSides, type HallLayout, type Side } from '@/lib/hall-layout'
import { getExhibitionBooths } from '@/app/actions/bookings'
import { isUserExhibitionManager } from '@/lib/exhibition-access'
import { getBoothLayout } from '@/lib/public-data'
import { getLang } from '@/lib/lang-server'
import { dbErrorText } from '@/lib/db-errors'
import { tr, type Lang } from '@/lib/i18n'

export type BoothInput = {
  id?: string
  booth_number: string
  name?: string
  width_m: number
  height_m: number
  size_sqm: number
  price: number
  x: number // in meters
  y: number // in meters
  rotation?: number
  operational_status?: 'operational' | 'maintenance' | 'disabled'
  open_sides?: Side[]
}

export type HallDimensions = {
  width_m: number
  height_m: number
  total_area_sqm: number
}

export type SaveFloorplanInput = {
  exhibitionId: string
  hall: HallDimensions
  booths: BoothInput[]
  layout?: HallLayout
  background?: { url: string | null; opacity: number }
}

type ServerClient = Awaited<ReturnType<typeof createClient>>

/** Calls save_exhibition_booths (one transaction) and turns its errors into a message, or null when saved. */
async function savePlanAtomically(
  supabase: ServerClient,
  exhibitionId: string,
  plan: Record<string, unknown>,
  booths: Record<string, unknown>[],
  lang: 'ar' | 'en',
): Promise<string | null> {
  const { error } = await supabase.rpc('save_exhibition_booths', { p_exhibition: exhibitionId, p_plan: plan, p_booths: booths })
  if (!error) return null
  const msg = error.message || ''
  const booked = msg.match(/BOOKED_BOOTH:(.*)$/)
  if (booked) return tr(lang, `لا يمكن حذف البوث رقم (${booked[1]}) لوجود حجز مؤكد أو قيد المعالجة عليه.`, `Booth (${booked[1]}) can’t be deleted because it has a confirmed or pending booking.`)
  if (error.code === '23503') {
    return tr(lang,
      'بعض البوثات التي حذفتها لها حجوزات سابقة (ملغاة أو مرفوضة) فلا يمكن حذفها. أبقها واجعل حالتها «غير متاحة».',
      'Some booths you removed have past (cancelled or rejected) bookings, so they can’t be deleted. Keep them and mark them unavailable instead.')
  }
  const booth = msg.match(/BOOTH_SAVE:([^:]*):/)
  if (booth) {
    return error.code === '23505'
      ? tr(lang, `رقم البوث (${booth[1]}) مكرر`, `Booth number (${booth[1]}) is repeated`)
      : tr(lang, `تعذّر حفظ البوث (${booth[1]}). لم يُحفظ أي تغيير.`, `Couldn’t save booth (${booth[1]}). Nothing was changed.`)
  }
  console.error('save_exhibition_booths failed:', msg)
  return tr(lang, 'تعذّر حفظ المخطط. لم يُحفظ أي تغيير.', 'Couldn’t save the plan. Nothing was changed.')
}

type StoredBooth = {
  id: string
  booth_number: string
  size_sqm: number | string | null
  price: number | string | null
  operational_status?: string | null
  position_x?: number | string | null
  position_y?: number | string | null
  width?: number | string | null
  height?: number | string | null
  rotation?: number | string | null
}

/**
 * A booth with a pending or confirmed booking keeps its number, size, price and status:
 * the exhibitor booked exactly that. Returns an error message, or null when nothing locked changed.
 */
function lockedBoothChangeError(
  booths: Array<{ id?: string; booth_number: string; size_sqm: number; price: number; operational_status?: string }>,
  existing: Map<string, StoredBooth>,
  bookedIds: Set<string>,
  lang: Lang,
): string | null {
  const same = (a: unknown, b: unknown) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.01
  for (const b of booths) {
    if (!b.id || !bookedIds.has(b.id)) continue
    const old = existing.get(b.id)
    if (!old) continue
    const changed =
      b.booth_number.trim().toUpperCase() !== String(old.booth_number || '').trim().toUpperCase() ||
      !same(b.size_sqm, old.size_sqm) ||
      !same(b.price, old.price) ||
      (b.operational_status || 'operational') !== (old.operational_status || 'operational')
    if (changed) {
      return tr(lang,
        `البوث (${old.booth_number}) عليه حجز، فلا يمكن تغيير رقمه أو مساحته أو سعره أو حالته. أعد قيمه كما كانت ثم احفظ.`,
        `Booth (${old.booth_number}) has a booking, so its number, size, price and status can’t change. Put them back and save again.`)
    }
  }
  return null
}

/**
 * Save complete exhibition floor plan & booths
 * Validates ownership, bounds, non-overlap, and preserves booked booths.
 */
export async function saveExhibitionFloorplan(input: SaveFloorplanInput) {
  const lang = await getLang()
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم أولاً لحفظ المخطط', 'Sign in as an organizer to save the plan') }
    }

    const { exhibitionId, hall, booths } = input

    if (!exhibitionId) {
      return { success: false, error: tr(lang, 'معرّف المعرض غير محدد', 'No exhibition was specified') }
    }

    // 1. Verify exhibition ownership / organization access
    const { data: exhibition, error: exhError } = await supabase
      .from('exhibitions')
      .select('id, organization_id, title')
      .eq('id', exhibitionId)
      .maybeSingle()

    if (exhError || !exhibition) {
      return { success: false, error: tr(lang, 'المعرض غير موجود أو ليس لديك صلاحية للوصول إليه', 'The exhibition doesn’t exist or you don’t have access to it') }
    }

    // 2. Fetch existing booths and active bookings for this exhibition
    const { data: existingBooths } = await supabase
      .from('booths')
      .select('id, booth_number, size_sqm, price, operational_status, position_x, position_y, width, height, rotation')
      .eq('exhibition_id', exhibitionId)

    const { data: activeBookings } = await supabase
      .from('bookings')
      .select('id, booth_id, status, booking_reference')
      .eq('exhibition_id', exhibitionId)
      .in('status', ['pending', 'confirmed'])

    const bookedBoothIds = new Set((activeBookings || []).map(b => b.booth_id))
    const existingBoothsMap = new Map<string, StoredBooth>((existingBooths || []).map(b => [b.id, b as StoredBooth]))

    // 3. Prevent deleting or modifying reserved booths inappropriately
    // Check if any booked booth was omitted from input
    const newBoothIds = new Set(booths.map(b => b.id).filter(Boolean))
    for (const bookedId of bookedBoothIds) {
      if (!newBoothIds.has(bookedId)) {
        const bookedRecord = existingBoothsMap.get(bookedId)
        return {
          success: false,
          error: tr(lang, `لا يمكن حذف البوث رقم (${bookedRecord?.booth_number || bookedId}) لوجود حجز مؤكد أو قيد المعالجة عليه.`, `Booth (${bookedRecord?.booth_number || bookedId}) can’t be deleted because it has a confirmed or pending booking.`)
        }
      }
    }

    const lockedErr = lockedBoothChangeError(booths, existingBoothsMap, bookedBoothIds, lang)
    if (lockedErr) return { success: false, error: lockedErr }

    // 4. Validate hall dimensions
    if (hall.width_m <= 0 || hall.height_m <= 0) {
      return { success: false, error: tr(lang, 'أبعاد القاعة يجب أن تكون أرقاماً موجبة بالمتر', 'Hall dimensions must be positive numbers in metres') }
    }

    // 5. Server-side validation for booths:
    // a) unique booth numbers
    // b) bounds checking (must fit in hall)
    // c) non-overlap checking
    const numbersSet = new Set<string>()
    for (const b of booths) {
      const num = b.booth_number.trim()
      if (!num) {
        return { success: false, error: tr(lang, 'يجب تحديد رقم لكل بوث داخل المخطط', 'Every booth on the plan needs a number') }
      }
      if (!(Number(b.price) >= 0)) {
        return { success: false, error: tr(lang, `سعر البوث (${num}) لازم يكون صفر أو أكثر.`, `The price of booth (${num}) must be zero or more.`) }
      }
      if (numbersSet.has(num.toUpperCase())) {
        return { success: false, error: tr(lang, `رقم البوث (${num}) مكرر، يجب أن يكون لكل بوث رقم فريد.`, `Booth number (${num}) is repeated; each booth needs a unique number.`) }
      }
      numbersSet.add(num.toUpperCase())

      if (b.width_m <= 0 || b.height_m <= 0) {
        return { success: false, error: tr(lang, `أبعاد البوث (${num}) يجب أن تكون أكبر من الصفر.`, `The size of booth (${num}) must be greater than zero.`) }
      }

      // Check within hall bounds (allow small epsilon for precision)
      if (b.x < 0 || b.y < 0 || (b.x + b.width_m) > hall.width_m + 0.1 || (b.y + b.height_m) > hall.height_m + 0.1) {
        return {
          success: false,
          error: tr(lang, `البوث رقم (${num}) يقع خارج حدود قاعة المعرض (${hall.width_m}م × ${hall.height_m}م).`, `Booth (${num}) is outside the hall (${hall.width_m} m × ${hall.height_m} m).`)
        }
      }
    }

    // Check overlaps among booths
    for (let i = 0; i < booths.length; i++) {
      for (let j = i + 1; j < booths.length; j++) {
        const b1 = booths[i]
        const b2 = booths[j]
        const overlap = !(
          b1.x + b1.width_m <= b2.x ||
          b2.x + b2.width_m <= b1.x ||
          b1.y + b1.height_m <= b2.y ||
          b2.y + b2.height_m <= b1.y
        )
        if (overlap) {
          return {
            success: false,
            error: tr(lang, `يوجد تداخل بين البوث (${b1.booth_number}) والبوث (${b2.booth_number}). يرجى تعديل مواقعهما.`, `Booth (${b1.booth_number}) overlaps booth (${b2.booth_number}). Please move them apart.`)
          }
        }
      }
    }

    // 6. Save the hall and all booths in one transaction (migration 021)
    const plan: Record<string, unknown> = {
      title: `مخطط ${exhibition.title || 'المعرض'}`,
      width: hall.width_m,
      height: hall.height_m,
      plan_mode: 'floorplan',
    }
    if (input.layout) plan.layout = normalizeLayout(input.layout, hall.width_m)
    if (input.background) {
      if (input.background.url && !isHallPlanImageUrl(input.background.url)) {
        return { success: false, error: tr(lang, 'رابط صورة المخطط غير صالح. ارفع الصورة من جديد.', 'The plan image link isn’t valid. Upload the image again.') }
      }
      plan.background_url = input.background.url
      plan.background_opacity = Math.min(1, Math.max(0.1, Number(input.background.opacity) || 0.55))
    }
    const rows = booths.map(b => ({
      id: b.id && existingBoothsMap.has(b.id) ? b.id : null,
      booth_number: b.booth_number.trim(),
      size_sqm: b.size_sqm || Math.round(b.width_m * b.height_m * 10) / 10,
      price: Number(b.price) || 0,
      position_x: Number(b.x),
      position_y: Number(b.y),
      width: Number(b.width_m),
      height: Number(b.height_m),
      rotation: Number(b.rotation || 0),
      operational_status: b.operational_status || 'operational',
      amenities: b.name ? [b.name] : [],
      open_sides: parseSides(b.open_sides),
    }))
    const saveErr = await savePlanAtomically(supabase, exhibitionId, plan, rows, lang)
    if (saveErr) return { success: false, error: saveErr }

    refreshPublicExhibitions()
    revalidatePath(`/explore/${exhibitionId}`)
    revalidatePath('/dashboard/organizer')
    revalidatePath(`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`)

    return {
      success: true,
      message: tr(lang, 'تم حفظ مخطط المعرض والبوثات بنجاح!', 'The hall plan and booths were saved.')
    }
  } catch (err: any) {
    console.error('Error saving floor plan:', err)
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Something went wrong while saving the plan') : tr(lang, 'حدث خطأ غير متوقع أثناء حفظ المخطط', 'Something went wrong while saving the plan')) }
  }
}

/**
 * Load full exhibition floor plan editor data
 */
export type FloorplanDataResponse = {
  exhibition: any
  hall: HallDimensions
  layout: HallLayout
  background: { url: string | null; opacity: number }
  booths: BoothInput[]
  bookedBoothIds: string[]
  bookingStatusMap?: Record<string, 'pending' | 'confirmed'>
  hasFloorplan?: boolean
}

export type SimpleBoothInput = {
  id?: string
  booth_number: string
  name?: string
  size_sqm: number
  price: number
  width_m?: number
  height_m?: number
  description?: string
  amenities?: string[]
  operational_status?: 'operational' | 'maintenance' | 'disabled'
}

export type SaveBoothsListInput = {
  exhibitionId: string
  booths: SimpleBoothInput[]
  /** Plan image shown to customers above the list: a hall-plans file, null to remove, omitted to keep */
  planImageUrl?: string | null
}

/**
 * Only images in public hall-plans storage on Supabase may be shown as a plan (any project, so plans
 * saved before a project move keep working)
 */
function isHallPlanImageUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/public/hall-plans/') && !u.pathname.includes('..')
  } catch {
    return false
  }
}

/**
 * Save exhibition booths as an organized list (without floor plan)
 * Validates ownership, ensures unique numbers, and strictly protects booked booths.
 */
export async function saveExhibitionBoothsList(input: SaveBoothsListInput) {
  const lang = await getLang()
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم أولاً لحفظ البوثات', 'Sign in as an organizer to save the booths') }
    }

    const { exhibitionId, booths } = input

    if (!exhibitionId) {
      return { success: false, error: tr(lang, 'معرّف المعرض غير محدد', 'No exhibition was specified') }
    }

    // 1. Verify exhibition ownership / organization access
    const { data: exhibition, error: exhError } = await supabase
      .from('exhibitions')
      .select('id, organization_id, title')
      .eq('id', exhibitionId)
      .maybeSingle()

    if (exhError || !exhibition) {
      return { success: false, error: tr(lang, 'المعرض غير موجود أو ليس لديك صلاحية للوصول إليه', 'The exhibition doesn’t exist or you don’t have access to it') }
    }

    // 2. Fetch existing booths and active bookings for this exhibition
    const adminClient = createAdminClient()
    const queryClient = adminClient || supabase

    const { data: existingBooths } = await queryClient
      .from('booths')
      .select('id, booth_number, size_sqm, price, operational_status, position_x, position_y, width, height, rotation')
      .eq('exhibition_id', exhibitionId)

    const { data: activeBookings } = await queryClient
      .from('bookings')
      .select('id, booth_id, status, booking_reference')
      .eq('exhibition_id', exhibitionId)
      .in('status', ['pending', 'confirmed'])

    const bookedBoothIds = new Set((activeBookings || []).map(b => b.booth_id))
    const existingBoothsMap = new Map<string, StoredBooth>((existingBooths || []).map(b => [b.id, b as StoredBooth]))

    // 3. Strictly prevent deleting or omitting reserved booths
    const newBoothIds = new Set(booths.map(b => b.id).filter(Boolean))
    for (const bookedId of bookedBoothIds) {
      if (!newBoothIds.has(bookedId)) {
        const bookedRecord = existingBoothsMap.get(bookedId)
        return {
          success: false,
          error: tr(lang, `لا يمكن حذف البوث رقم (${bookedRecord?.booth_number || bookedId}) لوجود حجز مؤكد أو قيد المعالجة عليه.`, `Booth (${bookedRecord?.booth_number || bookedId}) can’t be deleted because it has a confirmed or pending booking.`)
        }
      }
    }

    const lockedErr = lockedBoothChangeError(
      booths.map(x => ({ ...x, size_sqm: Number(x.size_sqm), price: Number(x.price) })),
      existingBoothsMap, bookedBoothIds, lang)
    if (lockedErr) return { success: false, error: lockedErr }

    // 4. Validate unique booth numbers and positive area/price
    const numbersSet = new Set<string>()
    for (const b of booths) {
      const num = b.booth_number?.trim()
      if (!num) {
        return { success: false, error: tr(lang, 'يجب تحديد رقم لكل بوث داخل المعرض', 'Every booth in the exhibition needs a number') }
      }
      if (numbersSet.has(num)) {
        return { success: false, error: tr(lang, `رقم البوث (${num}) مكرر، يجب أن يكون لكل بوث رقم فريد.`, `Booth number (${num}) is repeated; each booth needs a unique number.`) }
      }
      numbersSet.add(num)

      if (Number(b.size_sqm) <= 0) {
        return { success: false, error: tr(lang, `مساحة البوث (${num}) يجب أن تكون أكبر من الصفر.`, `The area of booth (${num}) must be greater than zero.`) }
      }
      if (Number(b.price) < 0) {
        return { success: false, error: tr(lang, `سعر البوث (${num}) لا يمكن أن يكون سالباً.`, `The price of booth (${num}) can’t be negative.`) }
      }
    }

    // 5. Save the list and all booths in one transaction (migration 021)
    // The list keeps the drawn hall (size and booth positions) so switching back to the
    // interactive plan later finds it as it was. plan_mode alone decides what customers see.
    const { data: storedPlan } = await queryClient
      .from('exhibition_plans')
      .select('title, width, height')
      .eq('exhibition_id', exhibitionId)
      .maybeSingle()
    const plan: Record<string, unknown> = {
      title: storedPlan?.title || `بدون مخطط - ${exhibition.title || 'المعرض'}`,
      plan_mode: 'list',
      width: Number(storedPlan?.width) || 0,
      height: Number(storedPlan?.height) || 0,
    }
    if (input.planImageUrl !== undefined) {
      if (input.planImageUrl && !isHallPlanImageUrl(input.planImageUrl)) {
        return { success: false, error: tr(lang, 'رابط صورة المخطط غير صالح. ارفع الصورة من جديد.', 'The plan image link isn’t valid. Upload the image again.') }
      }
      plan.background_url = input.planImageUrl || null
    }
    const rows = booths.map(b => {
      const amenitiesList: string[] = []
      if (b.name && b.name.trim()) amenitiesList.push(b.name.trim())
      if (b.description && b.description.trim() && !amenitiesList.includes(b.description.trim())) amenitiesList.push(b.description.trim())
      if (Array.isArray(b.amenities)) {
        b.amenities.forEach(a => {
          if (a && typeof a === 'string' && !amenitiesList.includes(a)) amenitiesList.push(a)
        })
      }
      const side = Math.round(Math.sqrt(Number(b.size_sqm) || 9))
      const stored = b.id ? existingBoothsMap.get(b.id) : undefined
      return {
        id: stored ? b.id : null,
        booth_number: b.booth_number.trim(),
        size_sqm: Number(b.size_sqm) || 9,
        price: Number(b.price) || 0,
        position_x: Number(stored?.position_x) || 0,
        position_y: Number(stored?.position_y) || 0,
        width: Number(b.width_m) || Number(stored?.width) || side,
        height: Number(b.height_m) || Number(stored?.height) || side,
        rotation: Number(stored?.rotation) || 0,
        operational_status: b.operational_status || 'operational',
        amenities: amenitiesList,
      }
    })
    const saveErr = await savePlanAtomically(supabase, exhibitionId, plan, rows, lang)
    if (saveErr) return { success: false, error: saveErr }

    refreshPublicExhibitions()
    revalidatePath(`/explore/${exhibitionId}`)
    revalidatePath('/dashboard/organizer')
    revalidatePath(`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`)

    return {
      success: true,
      message: tr(lang, 'تم حفظ وتحديث بوثات المعرض بنجاح!', 'The exhibition booths were saved.')
    }
  } catch (err: any) {
    console.error('Error saving booths list:', err)
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Something went wrong while saving the booths') : tr(lang, 'حدث خطأ غير متوقع أثناء حفظ البوثات', 'Something went wrong while saving the booths')) }
  }
}

export async function getExhibitionFloorplanData(exhibitionId: string): Promise<FloorplanDataResponse | null> {
  try {
    const supabase = await createClient()
    // Reads with the service role below, so check the caller manages this exhibition first
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !(await isUserExhibitionManager(user.id, user.email, exhibitionId))) return null
    const adminClient = createAdminClient()
    const queryClient = adminClient || supabase

    // 1. Exhibition info
    const { data: exhibition } = await queryClient
      .from('exhibitions')
      .select('*')
      .eq('id', exhibitionId)
      .maybeSingle()

    if (!exhibition) return null

    // 2. Plan info
    const { data: plan } = await queryClient
      .from('exhibition_plans')
      .select('*')
      .eq('exhibition_id', exhibitionId)
      .maybeSingle()

    // 3. Booths info
    const { data: booths } = await queryClient
      .from('booths')
      .select('*')
      .eq('exhibition_id', exhibitionId)
      .order('booth_number', { ascending: true })

    // 4. Bookings info
    const { data: bookings } = await queryClient
      .from('bookings')
      .select('booth_id, status')
      .eq('exhibition_id', exhibitionId)
      .in('status', ['pending', 'confirmed'])

    const bookingStatusMap: Record<string, 'pending' | 'confirmed'> = {}
    bookings?.forEach(b => {
      const existing = bookingStatusMap[b.booth_id]
      if (!existing || b.status === 'confirmed') {
        bookingStatusMap[b.booth_id] = b.status as 'pending' | 'confirmed'
      }
    })

    const hasFloorplan = await resolveExhibitionHasFloorplan(exhibitionId, plan, booths)

    const hall: HallDimensions = {
      width_m: plan?.width ? Number(plan.width) : (hasFloorplan ? 40 : 0),
      height_m: plan?.height ? Number(plan.height) : (hasFloorplan ? 30 : 0),
      total_area_sqm: (plan?.width ? Number(plan.width) : (hasFloorplan ? 40 : 0)) * (plan?.height ? Number(plan.height) : (hasFloorplan ? 30 : 0))
    }

    const mappedBooths: BoothInput[] = (booths || []).map(b => {
      return {
        id: b.id,
        booth_number: b.booth_number,
        name: Array.isArray(b.amenities) && b.amenities[0] ? String(b.amenities[0]) : '',
        width_m: Number(b.width) || 3,
        height_m: Number(b.height) || 3,
        size_sqm: Number(b.size_sqm) || (Number(b.width) * Number(b.height)),
        price: Number(b.price) || 0,
        x: Number(b.position_x) || 0,
        y: Number(b.position_y) || 0,
        rotation: Number(b.rotation) || 0,
        operational_status: (b.operational_status as any) || 'operational',
        open_sides: parseSides(b.open_sides)
      }
    })

    return {
      exhibition,
      hall,
      layout: normalizeLayout(plan?.layout, hall.width_m),
      background: { url: plan?.background_url || null, opacity: Number(plan?.background_opacity) || 0.55 },
      booths: mappedBooths,
      bookedBoothIds: Object.keys(bookingStatusMap),
      bookingStatusMap,
      hasFloorplan
    }
  } catch (err) {
    console.error('Error getting floor plan data:', err)
    return null
  }
}

export async function registerExhibitionPlanMode(exhibitionId: string, mode: 'floorplan' | 'list') {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !(await isUserExhibitionManager(user.id, user.email, exhibitionId))) {
    return { success: false, error: tr(lang, 'ليس لديك صلاحية على هذا المعرض', 'You don’t have access to this exhibition') }
  }
  const { data: existing } = await supabase.from('exhibition_plans').select('id').eq('exhibition_id', exhibitionId).maybeSingle()
  if (existing) {
    await supabase.from('exhibition_plans').update({ plan_mode: mode }).eq('id', existing.id)
  } else {
    await supabase.from('exhibition_plans').insert({ exhibition_id: exhibitionId, title: 'مخطط المعرض', plan_mode: mode })
  }
  revalidatePath(`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`)
  refreshPublicExhibitions()
  revalidatePath(`/explore/${exhibitionId}`)
  return { success: true }
}

export type HallScene = {
  hallW: number
  hallH: number
  layout: HallLayout
  background: { url: string | null; opacity: number }
  booths: import('@/lib/hall-layout').HallBooth[]
  hasFloorplan: boolean
}

/** Everything the public 3D view and walk mode need, from the shared cache plus live booking states. */
export async function getHallScene(exhibitionId: string): Promise<HallScene | null> {
  // Row-level security decides: visitors see published exhibitions, organizers their own, admins all
  const supabase = await createClient()
  const { data: visible } = await supabase.from('exhibitions').select('id').eq('id', exhibitionId).maybeSingle()
  if (!visible) return null

  const [booths, layoutRows] = await Promise.all([
    getExhibitionBooths(exhibitionId),
    getBoothLayout(exhibitionId).catch(() => null),
  ])
  if (!booths.length) return null
  const plan = layoutRows?.plan
  const hallW = Number(plan?.width) || Number(booths[0]?.hallWidth) || 40
  const hallH = Number(plan?.height) || Number(booths[0]?.hallHeight) || 30
  return {
    hallW,
    hallH,
    layout: normalizeLayout(plan?.layout, hallW),
    background: { url: plan?.background_url || null, opacity: Number(plan?.background_opacity) || 0.55 },
    hasFloorplan: booths[0]?.hasFloorplan !== false,
    booths: booths.map(b => ({
      id: b.id,
      number: b.number,
      x: b.x,
      y: b.y,
      w: b.width,
      h: b.height,
      openSides: parseSides(b.openSides),
      status: b.status,
      price: b.price,
      sizeSqm: b.size_sqm,
    })),
  }
}
