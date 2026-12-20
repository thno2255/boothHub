'use server'

import { isUserExhibitionManager } from '@/lib/exhibition-access'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { isBookingClosed } from '@/lib/exhibition-dates'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { emailBookingEvent, emailPaymentEvent } from '@/lib/email'
import { isExhibitionDeleted, getDeletedExhibitionIds } from '@/lib/deleted-exhibitions'
import { resolveExhibitionHasFloorplan } from '@/lib/exhibition-plan-mode'
import { getBoothLayout } from '@/lib/public-data'
import { getLang } from '@/lib/lang-server'
import { dbErrorText } from '@/lib/db-errors'
import { tr } from '@/lib/i18n'
import { checkBookingContact, bookingContactMessage } from '@/lib/validation'


export type BoothData = {
  id: string
  number: string
  name?: string
  description?: string
  size_sqm: number
  price: number
  status: 'available' | 'pending' | 'booked' | 'unavailable'
  x: number
  y: number
  width: number
  height: number
  rotation?: number
  shape?: 'rectangle' | 'circle'
  amenities?: string[]
  hallWidth?: number
  hallHeight?: number
  hasFloorplan?: boolean
  openSides?: string[]
  /** Booth-list exhibitions: the hall plan image the organizer uploaded, shown above the list */
  planImageUrl?: string
}

export type BookingRecord = {
  id: string
  booking_reference: string
  booth_id: string
  exhibition_id: string
  exhibition_title?: string
  exhibition_city?: string
  exhibition_venue?: string
  exhibition_dates?: string
  exhibition_start_date?: string
  /** False when the exhibition can no longer be read (ended or hidden): no link, plan or self-cancel */
  exhibition_visible?: boolean
  booth_number?: string
  booth_size_sqm?: number
  booth_price?: number
  organization_name?: string
  contact_name: string
  contact_phone: string
  contact_email?: string
  total_amount: number
  currency: string
  status: 'pending' | 'confirmed' | 'cancelled' | 'rejected' | 'expired'
  payment_status?: 'paid' | 'pending' | 'unpaid'
  /** Booth Hub team manages this exhibition's bookings and payments */
  managed_by_platform?: boolean
  payment_stage?: 'none' | 'awaiting_deposit' | 'deposit_paid' | 'paid_in_full'
  deposit_amount?: number | null
  deposit_due_at?: string | null
  balance_due_date?: string | null
  amount_paid?: number
  exhibitor_doc_type?: string | null
  has_tax_cert?: boolean
  created_at: string
}

export type OrganizerBoothRecord = {
  id: string
  booth_number: string
  exhibition_id: string
  exhibition_title: string
  size_sqm: number
  price: number
  currency: string
  operational_status: 'operational' | 'maintenance' | 'disabled'
  status: 'available' | 'pending' | 'booked' | 'unavailable'
  booking?: {
    id: string
    booking_reference: string
    contact_name: string
    contact_phone?: string
    contact_email?: string
    organization_name?: string
    status: 'pending' | 'confirmed'
    total_amount: number
    created_at?: string
  }
}

export async function getExhibitionBooths(exhibitionId: string): Promise<BoothData[]> {
  try {
    const supabase = await createClient()
    // The layout below is read with the service role, so let row-level security decide visibility first:
    // visitors see published exhibitions, organizers their own, admins all
    const { data: visible } = await supabase.from('exhibitions').select('id').eq('id', exhibitionId).maybeSingle()
    if (!visible) return []
    const adminClient = createAdminClient()
    const queryClient = adminClient || supabase

    // The layout comes from the shared cache; booking status is always read live, in parallel
    const [layout, { data: bookings }] = await Promise.all([
      getBoothLayout(exhibitionId),
      queryClient
        .from('bookings')
        .select('booth_id, status')
        .eq('exhibition_id', exhibitionId)
        .in('status', ['pending', 'confirmed']),
    ])
    const plan = layout.plan
    const booths = layout.booths
    const boothError = null

    const hasFloorplan = await resolveExhibitionHasFloorplan(exhibitionId, plan, booths)

    const hallWidth = plan?.width ? Number(plan.width) : (hasFloorplan ? 40 : undefined)
    const hallHeight = plan?.height ? Number(plan.height) : (hasFloorplan ? 30 : undefined)

    // Prioritize confirmed over pending if a booth has multiple records
    const bookingStatusByBoothId = new Map<string, 'pending' | 'confirmed'>()
    bookings?.forEach(b => {
      const existing = bookingStatusByBoothId.get(b.booth_id)
      if (!existing || b.status === 'confirmed') {
        bookingStatusByBoothId.set(b.booth_id, b.status as 'pending' | 'confirmed')
      }
    })

    // No booths yet: show nothing rather than placeholder booths that can't be booked
    if (boothError || !booths || booths.length === 0) {
      return []
    }

    return booths.map(b => {
      let status: 'available' | 'pending' | 'booked' | 'unavailable' = 'available'
      const bookingStatus = bookingStatusByBoothId.get(b.id)
      if (bookingStatus) {
        status = bookingStatus === 'confirmed' ? 'booked' : 'pending'
      } else if (b.operational_status === 'maintenance') {
        status = 'unavailable'
      } else if (b.operational_status === 'disabled') {
        status = 'unavailable'
      }

      const rawAmenities = Array.isArray(b.amenities) ? b.amenities : []
      const name = rawAmenities[0] ? String(rawAmenities[0]) : undefined
      const description = rawAmenities.length > 1 ? String(rawAmenities[1]) : (rawAmenities[0] && rawAmenities[0] !== name ? String(rawAmenities[0]) : undefined)

      return {
        id: b.id,
        number: b.booth_number,
        name,
        description,
        size_sqm: Number(b.size_sqm),
        price: Number(b.price),
        status,
        x: Number(b.position_x),
        y: Number(b.position_y),
        width: Number(b.width),
        height: Number(b.height),
        rotation: Number(b.rotation || 0),
        amenities: rawAmenities,
        hallWidth,
        hallHeight,
        hasFloorplan,
        openSides: Array.isArray(b.open_sides) ? b.open_sides : undefined,
        planImageUrl: !hasFloorplan && plan?.background_url ? String(plan.background_url) : undefined,
      }
    })
  } catch (err) {
    console.error('Error fetching booths:', err)
    return []
  }
}

export async function checkIsExhibitionManagerAction(exhibitionId: string): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false
    return await isUserExhibitionManager(user.id, user.email, exhibitionId)
  } catch {
    return false
  }
}

export async function createBooking(data: {
  boothId: string
  exhibitionId: string
  organizationName?: string
  contactName: string
  contactPhone: string
  docType: 'commercial_register' | 'freelance' | 'productive_family' | ''
  docFile: string
  taxCertFile?: string
  /** Deposit transfer receipt: required in exhibitions the organizer manages (migration 028) */
  receiptFile?: string
}) {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { 
      success: false, 
      requireAuth: true, 
      error: tr(lang, 'يجب تسجيل الدخول لمتابعة حجز البوث', 'Please sign in to book this booth.') 
    }
  }

  // Contact details reach the organizer, so they must be usable: a real name and a Saudi mobile
  const contact = checkBookingContact(data)
  if (!contact.ok) return { success: false, error: bookingContactMessage(contact.problem, lang) }

  // 1. Verify booth exists and resolve its true exhibition_id directly from the database
  const { data: boothRecord, error: boothFetchError } = await supabase
    .from('booths')
    .select('id, exhibition_id, price, currency, operational_status')
    .eq('id', data.boothId)
    .maybeSingle()

  const targetExhibitionId = boothRecord?.exhibition_id || data.exhibitionId

  // 2. SERVER-SIDE SECURITY CHECK:
  // Strictly prevent exhibition organizers/managers/owners from booking booths in their own exhibitions!
  const isManager = await isUserExhibitionManager(user.id, user.email, targetExhibitionId)
  if (isManager) {
    return {
      success: false,
      isOrganizer: true,
      error: tr(lang, 'لا يمكنك حجز بوث في معرض تديره. يمكنك إدارة البوثات والحجوزات من لوحة تحكم المنظم.', 'You can’t book a booth in an exhibition you manage. You can manage booths and bookings from the organizer dashboard.')
    }
  }

  if (boothRecord && boothRecord.operational_status !== 'operational') {
    return {
      success: false,
      error: tr(lang, 'عذراً! هذا البوث غير متاح حالياً للحجز (تحت الصيانة أو مغلق).', 'Sorry, this booth isn’t available for booking right now (under maintenance or closed).')
    }
  }

  // 3. SERVER-SIDE CHECK: Ensure exhibition is published (not hidden or draft)
  const { data: exRecord } = await supabase
    .from('exhibitions')
    .select('id, status, title, start_date')
    .eq('id', targetExhibitionId)
    .maybeSingle()

  if ((await isExhibitionDeleted(targetExhibitionId)) || (exRecord && exRecord.status !== 'published')) {
    return {
      success: false,
      error: tr(lang, 'عذراً! هذا المعرض غير متاح للحجز حالياً (المعرض محذوف أو غير متاح).', 'Sorry, this exhibition isn’t open for booking right now (it was deleted or is unavailable).')
    }
  }

  if (exRecord && isBookingClosed(exRecord)) {
    return { success: false, error: tr(lang, 'انتهى وقت الحجز لأن المعرض بدأ', 'Booking has closed because the exhibition has started.') }
  }

  // The RPC is the only way to create a booking: direct inserts are revoked in migration 010.
  // It locks the booth row and takes the price and status from the database.
  const { data: rpcData, error: rpcError } = await supabase.rpc('create_booth_booking', {
    p_booth_id: data.boothId,
    p_exhibition_id: targetExhibitionId,
    p_organization_name: contact.organizationName || String(user.user_metadata?.organization_name || '').slice(0, 200),
    p_contact_name: contact.contactName,
    p_contact_phone: contact.contactPhone,
    p_doc_type: data.docType || null,
    p_doc_file: data.docFile || null,
    p_tax_cert_file: data.docType === 'commercial_register' && data.taxCertFile ? data.taxCertFile : null,
    p_receipt_file: data.receiptFile || null
  })

  if (rpcError || !rpcData?.success) {
    const message = rpcError?.message || ''
    if (message.includes('لا يمكنك حجز بوث في معرض تديره')) {
      return { success: false, isOrganizer: true, error: tr(lang, message, 'You can’t book a booth in an exhibition you manage. You can manage booths and bookings from the organizer dashboard.') }
    }
    // 23505: a concurrent request won the unique_active_booth_booking index
    if (message.includes('محجوز بالفعل') || rpcError?.code === '23505') {
      return { success: false, error: tr(lang, 'عذراً! هذا البوث محجوز أو يوجد طلب حجز قيد المراجعة عليه', 'Sorry, this booth is already booked or has a request under review.') }
    }
    // P0001: an Arabic message raised by the function itself, safe to show
    if (rpcError?.code === 'P0001') {
      return { success: false, error: dbErrorText(message, lang, 'Couldn’t complete the booking. Please try again.') }
    }
    console.error('create_booth_booking failed:', rpcError)
    return { success: false, error: tr(lang, 'تعذر إتمام الحجز، يرجى المحاولة مرة أخرى', 'Couldn’t complete the booking. Please try again.') }
  }

  revalidatePath(`/explore/${targetExhibitionId}`)
  revalidatePath('/dashboard/exhibitor')
  // Emails go out after the response so the exhibitor isn't kept waiting
  after(() => emailBookingEvent(rpcData.booking_id, 'created'))
  return {
    success: true,
    bookingReference: rpcData.booking_reference,
    bookingId: rpcData.booking_id
  }
}

export async function getUserBookings(): Promise<BookingRecord[]> {
  try {
    const lang = await getLang()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const deletedIds = await getDeletedExhibitionIds()

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        exhibitions (id, title, status, start_date, booking_management),
        booths (booth_number)
      `)
      .eq('exhibitor_id', user.id)
      .order('created_at', { ascending: false })

    if (error || !data) return []

    // Exhibitions that ended or were hidden can't be read from the table any more;
    // this function returns just their title, dates and status for the exhibitor's own bookings (022)
    const { data: booked } = await supabase.rpc('my_booking_exhibitions')
    type BookedExhibition = { exhibition_id: string; title: string; start_date: string | null; status: string; admin_hidden: boolean; booking_management?: string }
    const bookedById = new Map(((booked as BookedExhibition[] | null) || []).map(e => [e.exhibition_id, e]))

    // Old test exhibitions are hidden; bookings of cancelled or ended exhibitions stay as history
    const activeBookings = data.filter((b: any) => b.exhibition_id && !deletedIds.has(b.exhibition_id))

    return activeBookings.map((b: any) => ({
      id: b.id,
      booking_reference: b.booking_reference,
      booth_id: b.booth_id,
      exhibition_id: b.exhibition_id,
      exhibition_title: b.exhibitions?.title || bookedById.get(b.exhibition_id)?.title || tr(lang, 'معرض لم يعد معروضاً', 'Exhibition no longer listed'),
      exhibition_start_date: b.exhibitions?.start_date || bookedById.get(b.exhibition_id)?.start_date || undefined,
      exhibition_visible: Boolean(b.exhibitions),
      managed_by_platform: (b.exhibitions?.booking_management || bookedById.get(b.exhibition_id)?.booking_management) === 'platform',
      payment_stage: b.payment_stage || 'none',
      deposit_amount: b.deposit_amount == null ? null : Number(b.deposit_amount),
      deposit_due_at: b.deposit_due_at || null,
      balance_due_date: b.balance_due_date || null,
      amount_paid: Number(b.amount_paid) || 0,
      booth_number: b.booths?.booth_number || '—',
      organization_name: b.organization_name,
      contact_name: b.contact_name,
      contact_phone: b.contact_phone,
      total_amount: Number(b.total_amount),
      currency: b.currency,
      status: b.status,
      created_at: b.created_at
    }))
  } catch (e) {
    console.error('Error fetching user bookings:', e)
    return []
  }
}

export async function getOrganizerBookings(): Promise<BookingRecord[]> {
  try {
    const lang = await getLang()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const deletedIds = await getDeletedExhibitionIds()

    // Fetch user's organization IDs
    const { data: members } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id)

    const orgIds: string[] = members?.map(m => m.organization_id).filter(Boolean) || []

    if (user.email) {
      const { data: emailOrgs } = await supabase
        .from('organizations')
        .select('id')
        .eq('contact_email', user.email)

      if (emailOrgs) {
        emailOrgs.forEach(o => {
          if (o.id && !orgIds.includes(o.id)) {
            orgIds.push(o.id)
          }
        })
      }
    }

    if (orgIds.length === 0) {
      return []
    }

    // All the organizer's exhibitions, cancelled and ended included, so their bookings stay as history
    const { data: myExhibitions } = await supabase
      .from('exhibitions')
      .select('id, status')
      .in('organization_id', orgIds)

    const activeExhibitionIds = (myExhibitions || [])
      .filter(e => !deletedIds.has(e.id))
      .map(e => e.id)

    if (activeExhibitionIds.length === 0) {
      return []
    }

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        exhibitions (id, title, city, venue, start_date, end_date, booking_management),
        booths (id, booth_number, size_sqm, price)
      `)
      .in('exhibition_id', activeExhibitionIds)
      .order('created_at', { ascending: false })

    if (error || !data) return []

    const validData = data.filter((b: any) => 
      activeExhibitionIds.includes(b.exhibition_id) && 
      !deletedIds.has(b.exhibition_id)
    )

    return validData.map((b: any) => ({
      id: b.id,
      booking_reference: b.booking_reference,
      booth_id: b.booth_id,
      exhibition_id: b.exhibition_id,
      exhibition_title: b.exhibitions?.title || tr(lang, 'معرض', 'Exhibition'),
      exhibition_city: b.exhibitions?.city,
      exhibition_venue: b.exhibitions?.venue,
      exhibition_dates: b.exhibitions?.start_date && b.exhibitions?.end_date ? `${b.exhibitions.start_date} ${tr(lang, 'إلى', 'to')} ${b.exhibitions.end_date}` : undefined,
      exhibition_start_date: b.exhibitions?.start_date || undefined,
      booth_number: b.booths?.booth_number || '—',
      booth_size_sqm: b.booths?.size_sqm ? Number(b.booths.size_sqm) : undefined,
      booth_price: b.booths?.price ? Number(b.booths.price) : undefined,
      organization_name: b.organization_name || b.contact_name,
      contact_name: b.contact_name,
      contact_phone: b.contact_phone,
      contact_email: b.contact_email || undefined,
      total_amount: Number(b.total_amount),
      currency: b.currency,
      status: b.status,
      // Payments are tracked only when the Booth Hub team manages the exhibition
      payment_status: b.payment_stage === 'paid_in_full' ? 'paid' : b.payment_stage === 'deposit_paid' ? 'pending' : 'unpaid',
      managed_by_platform: b.exhibitions?.booking_management === 'platform',
      payment_stage: b.payment_stage || 'none',
      deposit_amount: b.deposit_amount == null ? null : Number(b.deposit_amount),
      deposit_due_at: b.deposit_due_at || null,
      balance_due_date: b.balance_due_date || null,
      amount_paid: Number(b.amount_paid) || 0,
      exhibitor_doc_type: b.exhibitor_doc_type || null,
      has_tax_cert: !!b.tax_cert_file,
      created_at: b.created_at
    }))
  } catch (e) {
    console.error('Error getting organizer bookings:', e)
    return []
  }
}

/**
 * Update a booking's status (Accept / Reject) with atomic validation and ownership checks
 */
export async function updateBookingStatus(
  bookingId: string, 
  newStatus: 'confirmed' | 'rejected' | 'cancelled',
  note?: string
) {
  const lang = await getLang()
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم أولاً', 'Please sign in as an organizer first.') }
    }

    // 1. Fetch booking record to verify exhibition ownership
    const { data: booking, error: fetchErr } = await supabase
      .from('bookings')
      .select('id, booth_id, exhibition_id, booking_reference, status, exhibitor_id, payment_stage')
      .eq('id', bookingId)
      .maybeSingle()

    if (fetchErr || !booking) {
      return { success: false, error: tr(lang, 'طلب الحجز غير موجود', 'Booking request not found.') }
    }
    // Cancelling an accepted booking always carries a reason for the exhibitor
    if (newStatus === 'cancelled' && !note?.trim()) {
      return { success: false, error: tr(lang, 'اكتب سبب الإلغاء، يصل إلى العارض.', 'Write the reason for cancelling. It is sent to the exhibitor.') }
    }

    // 2. Who decides: the organizer, or the platform team when the platform manages the bookings
    const [{ data: ex }, { data: isAdmin }] = await Promise.all([
      supabase.from('exhibitions').select('booking_management').eq('id', booking.exhibition_id).maybeSingle(),
      supabase.rpc('is_platform_admin'),
    ])
    const managedByPlatform = ex?.booking_management === 'platform'
    if (managedByPlatform) {
      if (isAdmin !== true) return { success: false, error: tr(lang, 'حجوزات هذا المعرض يديرها فريق بوث هب.', 'Bookings for this exhibition are managed by the Booth Hub team.') }
    } else {
      const isManager = await isUserExhibitionManager(user.id, user.email, booking.exhibition_id)
      if (!isManager) {
        return { success: false, error: tr(lang, 'ليس لديك صلاحية لإدارة حجوزات هذا المعرض', 'You don’t have permission to manage bookings for this exhibition.') }
      }
    }

    // 3. If confirming, ensure no conflict exists for this booth
    if (newStatus === 'confirmed') {
      const { data: conflict } = await supabase
        .from('bookings')
        .select('id, booking_reference')
        .eq('booth_id', booking.booth_id)
        .eq('status', 'confirmed')
        .neq('id', bookingId)
        .maybeSingle()

      if (conflict) {
        return { 
          success: false, 
          error: tr(lang, `عذراً! يوجد حجز مؤكد بالفعل لهذا البوث برقم مرجعي (${conflict.booking_reference}). لا يمكن تأكيد حجزين متعارضين.`, `Sorry, this booth already has a confirmed booking (ref. ${conflict.booking_reference}). Two overlapping bookings can’t both be confirmed.`) 
        }
      }
    }

    // 4a. A request that came with a deposit (organizer-managed, migration 028): accepting it means the
    //     organizer checked the deposit receipt. Verifying the receipt confirms the booking in the database.
    if (newStatus === 'confirmed' && !managedByPlatform && booking.payment_stage === 'awaiting_deposit') {
      const { data: receipt } = await supabase
        .from('booking_payments')
        .select('id, amount')
        .eq('booking_id', bookingId)
        .eq('status', 'submitted')
        .in('kind', ['deposit', 'full'])
        .maybeSingle()
      if (!receipt) {
        return { success: false, error: tr(lang, 'ما فيه إيصال عربون بانتظار تحققك. إذا رفضت الإيصال السابق، ينتظر العارض يرفع الصحيح.', 'There’s no deposit receipt waiting for you. If you rejected the last one, the exhibitor needs to upload a correct one.') }
      }
      const { error: reviewErr } = await supabase.rpc('organizer_review_booking_payment', { p_payment: receipt.id, p_approve: true, p_note: null, p_expected_amount: receipt.amount })
      if (reviewErr) {
        return { success: false, error: dbErrorText(reviewErr.message, lang, 'Couldn’t accept the booking.') }
      }
      after(() => emailPaymentEvent(bookingId, 'payment_verified'))
      revalidatePath('/dashboard/organizer')
      revalidatePath('/dashboard/exhibitor')
      revalidatePath(`/explore/${booking.exhibition_id}`)
      return { success: true }
    }

    // 4. Update booking status
    const { data: updatedRows, error: updateErr } = await supabase
      .from('bookings')
      .update({ status: newStatus, updated_at: new Date().toISOString(), decision_note: note?.trim().slice(0, 500) || null })
      .eq('id', bookingId)
      .select('id')

    // RLS filters unauthorized rows silently, so zero updated rows is a failure too
    if (updateErr || !updatedRows?.length) {
      return { success: false, error: (updateErr?.message ? dbErrorText(updateErr?.message, lang, 'Couldn’t update the booking status.') : tr(lang, 'فشل تحديث حالة الحجز', 'Couldn’t update the booking status.')) }
    }

    // The exhibitor is notified by the notify_booking_change trigger (migration 012)

    after(() => emailBookingEvent(bookingId, 'decided'))
    revalidatePath('/dashboard/organizer')
    revalidatePath('/dashboard/exhibitor')
    revalidatePath(`/explore/${booking.exhibition_id}`)

    return { success: true }
  } catch (err: any) {
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Something went wrong while updating the booking.') : tr(lang, 'حدث خطأ غير متوقع أثناء تحديث الحجز', 'Something went wrong while updating the booking.')) }
  }
}

/**
 * Fetch all booths belonging to all exhibitions owned by the authenticated organizer
 */
export async function getOrganizerBooths(): Promise<OrganizerBoothRecord[]> {
  try {
    const lang = await getLang()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const deletedIds = await getDeletedExhibitionIds()

    // Fetch user's organization IDs
    const { data: members } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id)

    const orgIds: string[] = members?.map(m => m.organization_id).filter(Boolean) || []

    if (user.email) {
      const { data: emailOrgs } = await supabase
        .from('organizations')
        .select('id')
        .eq('contact_email', user.email)

      if (emailOrgs) {
        emailOrgs.forEach(o => {
          if (o.id && !orgIds.includes(o.id)) {
            orgIds.push(o.id)
          }
        })
      }
    }

    if (orgIds.length === 0) return []

    // Fetch active organizer exhibitions only (not cancelled and not deleted)
    const { data: myExhibitions } = await supabase
      .from('exhibitions')
      .select('id, title, status')
      .in('organization_id', orgIds)
      .neq('status', 'cancelled')

    const activeExhibitions = (myExhibitions || []).filter(e => !deletedIds.has(e.id))
    if (activeExhibitions.length === 0) return []

    const exhMap = new Map(activeExhibitions.map(e => [e.id, e.title]))
    const myExhIds = activeExhibitions.map(e => e.id)

    // Fetch all booths belonging exclusively to active, non-deleted exhibitions
    const { data: booths, error: boothErr } = await supabase
      .from('booths')
      .select('*')
      .in('exhibition_id', myExhIds)
      .order('booth_number', { ascending: true })

    if (boothErr || !booths) return []

    // Exclude any booths belonging to deleted or cancelled exhibitions
    const validBooths = booths.filter(b => myExhIds.includes(b.exhibition_id) && !deletedIds.has(b.exhibition_id))

    // Fetch active bookings for these exhibitions
    const { data: bookings } = await supabase
      .from('bookings')
      .select('id, booth_id, booking_reference, contact_name, contact_phone, organization_name, status, total_amount, created_at')
      .in('exhibition_id', myExhIds)
      .in('status', ['pending', 'confirmed'])

    const bookingByBoothId = new Map<string, any>()
    bookings?.forEach(b => {
      // Prioritize confirmed over pending if multiple
      const existing = bookingByBoothId.get(b.booth_id)
      if (!existing || b.status === 'confirmed') {
        bookingByBoothId.set(b.booth_id, b)
      }
    })

    return validBooths.map(b => {
      const activeBooking = bookingByBoothId.get(b.id)
      let status: 'available' | 'pending' | 'booked' | 'unavailable' = 'available'
      if (activeBooking) {
        status = activeBooking.status === 'confirmed' ? 'booked' : 'pending'
      } else if (b.operational_status === 'maintenance' || b.operational_status === 'disabled') {
        status = 'unavailable'
      }

      return {
        id: b.id,
        booth_number: b.booth_number,
        exhibition_id: b.exhibition_id,
        exhibition_title: exhMap.get(b.exhibition_id) || tr(lang, 'معرض', 'Exhibition'),
        size_sqm: Number(b.size_sqm),
        price: Number(b.price),
        currency: b.currency || 'SAR',
        operational_status: b.operational_status || 'operational',
        status,
        booking: activeBooking ? {
          id: activeBooking.id,
          booking_reference: activeBooking.booking_reference,
          contact_name: activeBooking.contact_name,
          contact_phone: activeBooking.contact_phone,
          organization_name: activeBooking.organization_name,
          status: activeBooking.status,
          total_amount: Number(activeBooking.total_amount),
          created_at: activeBooking.created_at
        } : undefined
      }
    })
  } catch (err) {
    console.error('Error fetching organizer booths:', err)
    return []
  }
}

/** Exhibitor withdraws their own pending or confirmed booking. RLS allows only this transition. */
export async function cancelMyBooking(bookingId: string): Promise<{ success: boolean; error?: string }> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: tr(lang, 'سجّل دخولك أولاً', 'Please sign in first.') }

  const { data: rows, error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('exhibitor_id', user.id)
    .in('status', ['pending', 'confirmed'])
    .select('exhibition_id')

  if (error?.message?.includes('CANCEL_CUTOFF')) {
    return { success: false, error: tr(lang, 'الإلغاء متاح حتى 7 أيام قبل بداية المعرض. تواصل مع المنظم لإلغاء الحجز.', 'You can cancel up to 7 days before the exhibition starts. Contact the organizer to cancel.') }
  }
  if (error || !rows?.length) return { success: false, error: tr(lang, 'تعذّر إلغاء الطلب. حدّث الصفحة وحاول مرة ثانية.', 'Couldn’t cancel the booking. Refresh the page and try again.') }

  revalidatePath('/dashboard/exhibitor')
  revalidatePath('/dashboard/organizer')
  revalidatePath(`/explore/${rows[0].exhibition_id}`)
  after(() => emailBookingEvent(bookingId, 'cancelled_by_exhibitor'))
  return { success: true }
}

/** Short-lived link to a booking document. Storage policies decide who may read it. */
export async function getBookingDocumentUrl(
  bookingId: string,
  kind: 'doc' | 'tax'
): Promise<{ url?: string; error?: string }> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: booking } = await supabase
    .from('bookings')
    .select('exhibitor_doc_file, tax_cert_file')
    .eq('id', bookingId)
    .maybeSingle()
  const path = kind === 'doc' ? booking?.exhibitor_doc_file : booking?.tax_cert_file
  if (!path) return { error: tr(lang, 'لا يوجد ملف مرفق', 'No file attached.') }

  const { data, error } = await supabase.storage.from('documents').createSignedUrl(path, 300)
  if (error || !data?.signedUrl) return { error: tr(lang, 'لا يمكنك فتح هذا الملف', 'You can’t open this file.') }
  return { url: data.signedUrl }
}
