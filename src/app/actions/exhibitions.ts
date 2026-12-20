'use server'

import { createClient, createAdminClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { emailBookingEvent, emailExhibitionSubmitted } from '@/lib/email'
import { isUserExhibitionManager } from '@/lib/exhibition-access'
import { getDeletedExhibitionIds, isExhibitionDeleted } from '@/lib/deleted-exhibitions'
import { normalizeCR } from '@/lib/validation'
import { todayInRiyadh } from '@/lib/exhibition-dates'
import { resolveExhibitionHasFloorplan } from '@/lib/exhibition-plan-mode'
import { ensureOrganizerOrganization } from '@/lib/organizer-provisioning'
import { countAvailableBooths, getBoothLayout, getPublishedExhibitionRow, getPublishedExhibitionRows, getTakenBoothIds } from '@/lib/public-data'
import { refreshPublicExhibitions } from '@/lib/refresh-public-data'
import { hasExhibitionEnded, isBookingClosed } from '@/lib/exhibition-dates'
import { tr, type Lang } from '@/lib/i18n'
import { getLang } from '@/lib/lang-server'
import { dbErrorText } from '@/lib/db-errors'

export type Exhibition = {
  id: string
  organization_id?: string
  title: string
  description: string
  category: string
  city: string
  venue: string
  start_date: string
  end_date: string
  booking_start_date?: string
  booking_end_date?: string
  cover_image_url?: string
  status: 'draft' | 'published' | 'hidden' | 'cancelled' | 'completed'
  admin_hidden?: boolean
  admin_hidden_reason?: string | null
  review_status?: 'pending' | 'approved' | 'rejected'
  review_note?: string | null
  available_booths?: number
  total_booths?: number
  organization_name?: string
  has_floorplan?: boolean
  booking_management?: 'organizer' | 'platform'
}

// Fallback seed data in case database tables are not yet created in Supabase

export async function getExhibitions(filters?: {
  search?: string
  city?: string
  category?: string
  status?: string
}): Promise<Exhibition[]> {
  try {
    // Shared by every visitor and cached for a minute (see src/lib/public-data.ts)
    let data: any[] | null = null
    let error: unknown = null
    try {
      data = await getPublishedExhibitionRows({
        city: filters?.city,
        category: filters?.category,
        search: filters?.search,
      })
    } catch (err) {
      error = err
    }
    const deletedIds = await getDeletedExhibitionIds()

    // No sample exhibitions on the live site: an empty or failed read shows the empty state
    if (error) console.error('Error fetching exhibitions:', error)
    if (error || !data || data.length === 0) return []

    // Hide ended exhibitions, and list the ones still open for booking first
    const activeData = data
      .filter((item: any) =>
        !deletedIds.has(item.id) && item.status !== 'cancelled' && !hasExhibitionEnded(item)
      )
      .sort((a: any, b: any) => Number(isBookingClosed(a)) - Number(isBookingClosed(b)))
    const taken = await getTakenBoothIds(activeData.map((item: any) => item.id))

    return activeData.map((item: any) => {
      const isKleija = item.id === 'e0e920b6-b195-4e6d-ad6d-16dbf4d9af43' || item.title?.includes('كليجا')
      
      let coverImage = item.cover_image_url
      if (!coverImage || coverImage === '') {
        if (item.id === 'e06ecf0a-421d-431a-9fb7-72e2405ff77d' || item.id === '33333333-3333-3333-3333-333333333333' || item.title?.includes('عقار') || item.category === 'عقارات') {
          coverImage = '/images/exhibition-real-estate.jpg'
        } else if (item.id === 'd1823810-9069-43fa-bef8-485c95863d98' || item.id === '44444444-4444-4444-4444-444444444444' || item.title?.includes('قهوة') || item.title?.includes('شوكولاتة')) {
          coverImage = '/images/exhibition-coffee.jpg'
        } else if (item.id === 'a7569820-9fc0-4bcd-bb0a-ad37f6d39f37' || item.title?.includes('تقنية')) {
          coverImage = '/images/exhibition-tech.jpg'
        } else if (isKleija) {
          coverImage = '/images/exhibition-kleija.jpg'
        } else if (item.id === 'bde40e86-72c3-47f3-b90f-ed4510e4298b' || item.title?.includes('كتاب')) {
          coverImage = '/images/exhibition-book.jpg'
        }
      }

      return {
        ...item,
        cover_image_url: coverImage,
        organization_name: item.organizer_name || item.organizations?.name,
        total_booths: item.booths?.length || 0,
        available_booths: countAvailableBooths(item.booths, taken)
      }
    })
  } catch (err) {
    console.error('Error fetching exhibitions:', err)
    return []
  }
}

/**
 * Dedicated Live Exhibition Loader for Exhibitor AI Assistant
 * - Fetches exclusively from Supabase live database
 * - Excludes deleted exhibitions (from deleted_exhibitions.json and in-memory set)
 * - Excludes non-published, draft, cancelled, or hidden exhibitions
 * - Never uses hardcoded fallbacks or mock/demo data
 */
export async function getLiveActiveExhibitionsForAI(): Promise<Exhibition[]> {
  try {
    const supabase = await createClient()
    const admin = createAdminClient()
    const client = admin || supabase

    const { data, error } = await client
      .from('exhibitions')
      .select(`
        *,
        organizations (name),
        booths (id, operational_status)
      `)
      .eq('status', 'published')
      .order('start_date', { ascending: true })

    if (error || !data) {
      console.warn('Notice loading exhibitions for AI assistant:', error?.message)
      return []
    }

    const deletedIds = await getDeletedExhibitionIds()

    // Strictly filter out any deleted, cancelled, or hardcoded mock IDs
    const cleanList = data.filter((item: any) => {
      if (!item || !item.id) return false
      if (item.status !== 'published') return false
      if (deletedIds.has(item.id)) return false
      if (isBookingClosed(item)) return false
      if (
        item.id.startsWith('11111111-') || 
        item.id.startsWith('22222222-') || 
        item.id.startsWith('33333333-') || 
        item.id.startsWith('44444444-')
      ) {
        return false
      }
      return true
    })
    const taken = await getTakenBoothIds(cleanList.map((item: any) => item.id))

    return cleanList.map((item: any) => ({
      id: item.id,
      title: item.title,
      description: item.description || '',
      category: item.category || 'عام',
      city: item.city || '',
      venue: item.venue || '',
      start_date: item.start_date || '',
      end_date: item.end_date || '',
      status: item.status,
      cover_image_url: item.cover_image_url || '',
      organization_name: item.organizer_name || item.organizations?.name || '',
      total_booths: item.booths?.length || 0,
      available_booths: countAvailableBooths(item.booths, taken)
    }))
  } catch (err) {
    console.error('Error fetching live exhibitions for AI assistant:', err)
    return []
  }
}

/**
 * publicOnly: read published data only, never the visitor's session. Cached pages must pass it,
 * so a page rendered for an organizer (who can see a hidden exhibition) is never cached for others.
 */
export async function getExhibitionById(
  id: string,
  options: { publicOnly?: boolean } = {}
): Promise<Exhibition | null> {
  try {
    if (await isExhibitionDeleted(id)) {
      return null
    }

    // Public data comes from the shared cache; the exhibition row and its layout load together
    const [publicRow, layout] = await Promise.all([
      getPublishedExhibitionRow(id).catch(() => null),
      getBoothLayout(id).catch(() => null),
    ])

    let data = publicRow
    if (!data && !options.publicOnly) {
      // Not published (hidden or draft): only its organizer can see it, through their own session
      const supabase = await createClient()
      const { data: ownRow } = await supabase
        .from('exhibitions')
        .select(`
          *,
          organizations (name)
        `)
        .eq('id', id)
        .maybeSingle()
      data = ownRow
    }

    if (!data || data.status === 'cancelled') return null

    const isKleija = data.id === 'e0e920b6-b195-4e6d-ad6d-16dbf4d9af43' || data.title?.includes('كليجا')
    
    const planRecord = layout?.plan ?? null
    const boothRecords = layout?.booths ?? null
    const hasFloorplan = await resolveExhibitionHasFloorplan(id, planRecord, boothRecords)

    let coverImage = data.cover_image_url
    if (!coverImage || coverImage === '') {
      if (data.id === 'e06ecf0a-421d-431a-9fb7-72e2405ff77d' || data.id === '33333333-3333-3333-3333-333333333333' || data.title?.includes('عقار') || data.category === 'عقارات') {
        coverImage = '/images/exhibition-real-estate.jpg'
      } else if (data.id === 'd1823810-9069-43fa-bef8-485c95863d98' || data.id === '44444444-4444-4444-4444-444444444444' || data.title?.includes('قهوة') || data.title?.includes('شوكولاتة')) {
        coverImage = '/images/exhibition-coffee.jpg'
      } else if (data.id === 'a7569820-9fc0-4bcd-bb0a-ad37f6d39f37' || data.title?.includes('تقنية')) {
        coverImage = '/images/exhibition-tech.jpg'
      } else if (isKleija) {
        coverImage = '/images/exhibition-kleija.jpg'
      } else if (data.id === 'bde40e86-72c3-47f3-b90f-ed4510e4298b' || data.title?.includes('كتاب')) {
        coverImage = '/images/exhibition-book.jpg'
      }
    }

    return {
      ...data,
      city: isKleija ? 'القصيم' : data.city,
      venue: isKleija ? 'بريدة' : data.venue,
      cover_image_url: coverImage,
      organization_name: data.organizer_name || data.organizations?.name,
      has_floorplan: hasFloorplan
    }
  } catch (err) {
    console.error('Error getting exhibition by ID:', err)
    return null
  }
}

export async function createExhibition(formData: FormData) {
  const lang = await getLang()
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم أولاً', 'Please sign in as an organizer first') }
    }

    // 1. Resolve user organization ID securely and idempotently
    const provisionRes = await ensureOrganizerOrganization(supabase, user)
    if (!provisionRes.success || !provisionRes.organizationId) {
      return { 
        success: false, 
        error: provisionRes.error || tr(lang, 'تعذر تحديد المنظمة الخاصة بحسابك المنظم. يرجى التأكد من بيانات المنظمة والمحاولة مجدداً.', 'We could not find the organization for your organizer account. Check your organization details and try again.') 
      }
    }
    const organizationId = provisionRes.organizationId

    // Phone and bank account first: exhibitors transfer deposits to it (the database checks this too)
    const { data: profileReady } = await supabase.rpc('organization_profile_complete', { p_org: organizationId })
    if (profileReady !== true) {
      return { success: false, profileIncomplete: true, error: tr(lang, 'أكمل ملف جهتك أولاً: جوال التواصل والحساب البنكي والآيبان، من «الإعدادات» في لوحتك.', 'Complete your organization profile first (contact mobile, bank account and IBAN) from Settings in your dashboard.') }
    }

    const bookingManagement = formData.get('bookingManagement') === 'platform' ? 'platform' : 'organizer'
    const depositPercent = Number(formData.get('depositPercent') ?? 30)
    if (bookingManagement === 'organizer' && !(Number.isFinite(depositPercent) && depositPercent >= 10 && depositPercent <= 100)) {
      return { success: false, error: tr(lang, 'نسبة العربون من 10% إلى 100%.', 'The deposit must be between 10% and 100%.') }
    }

    const title = (formData.get('title') as string)?.trim()
    const description = (formData.get('description') as string)?.trim()
    const category = (formData.get('category') as string)?.trim()
    const city = (formData.get('city') as string)?.trim()
    const venue = (formData.get('venue') as string)?.trim()
    const startDate = formData.get('startDate') as string
    const endDate = formData.get('endDate') as string

    if (!title || !category || !city || !venue || !startDate || !endDate) {
      return { success: false, error: tr(lang, 'يرجى استكمال جميع الحقول الإلزامية (اسم المعرض، التصنيف، المدينة، المقر، وتواريخ البداية والنهاية)', 'Please fill in all required fields (exhibition name, category, city, venue, start and end dates)') }
    }

    if (endDate < startDate) return { success: false, error: tr(lang, 'تاريخ النهاية لازم يكون بعد تاريخ البداية أو نفسه.', 'The end date must be on or after the start date.') }
    if (startDate < todayInRiyadh()) return { success: false, error: tr(lang, 'تاريخ البداية في الماضي. اختر تاريخاً قادماً.', 'The start date is in the past. Choose an upcoming date.') }

    const docs = readExhibitionDocuments(formData, lang)
    if ('error' in docs) return { success: false, error: docs.error }
    if (docs.row.license_expiry < endDate) return { success: false, error: tr(lang, 'الترخيص ينتهي قبل آخر يوم في المعرض. ارفع ترخيصاً سارياً حتى نهاية المعرض.', 'The license expires before the last day of the exhibition. Upload a license that is valid until the end.') }

    let coverImageUrl = (formData.get('cover_image_url') as string)?.trim() || ''
    const coverImageFile = formData.get('cover_image') as File | null
    if (coverImageFile && typeof coverImageFile === 'object' && coverImageFile.size > 0) {
      const uploadRes = await saveExhibitionCoverFile(coverImageFile, supabase, user.id, lang)
      if (!uploadRes.success || !uploadRes.url) {
        return { success: false, error: uploadRes.error || tr(lang, 'فشل رفع صورة المعرض إلى مساحة التخزين', 'Could not upload the exhibition image') }
      }
      coverImageUrl = uploadRes.url
    }

    // Insert exhibition using the real columns present in Supabase exhibitions table
    const insertPayload = {
      organization_id: organizationId,
      title,
      description: description || '',
      category,
      city,
      venue,
      start_date: startDate,
      end_date: endDate,
      cover_image_url: coverImageUrl || null,
      booking_management: bookingManagement,
      ...(bookingManagement === 'organizer' ? { deposit_percent: Math.round(depositPercent) } : {}),
      // Always a draft first: it is published after booths are added (see CreateExhibitionModal)
      status: 'draft'
    }
    console.log('[createExhibition] Supabase INSERT payload fields:', Object.keys(insertPayload))

    const { data, error } = await supabase
      .from('exhibitions')
      .insert(insertPayload)
      .select()
      .single()

    if (error) {
      console.error('Error inserting exhibition:', error)
      return { success: false, error: (error.message ? dbErrorText(error.message, lang, 'Could not save the exhibition') : tr(lang, 'فشل حفظ المعرض في قاعدة البيانات', 'Could not save the exhibition')) }
    }

    // The documents are part of the submission: without them the exhibition is not kept
    const { error: docErr } = await supabase
      .from('exhibition_documents')
      .insert({ exhibition_id: data.id, ...docs.row })
    if (docErr) {
      await supabase.from('exhibitions').delete().eq('id', data.id)
      return { success: false, error: docErr.message || tr(lang, 'تعذّر حفظ وثائق المعرض', 'Could not save the exhibition documents') }
    }

    refreshPublicExhibitions()
    revalidatePath('/explore')
    revalidatePath('/dashboard/organizer')

    after(() => emailExhibitionSubmitted(data.id))
    return { success: true, exhibitionId: data.id }
  } catch (err: any) {
    console.error('Unexpected error in createExhibition:', err)
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Something went wrong while adding the exhibition') : tr(lang, 'حدث خطأ غير متوقع أثناء إضافة المعرض', 'Something went wrong while adding the exhibition')) }
  }
}

// Helper to save exhibition cover image to Supabase Storage bucket 'exhibitions'
async function saveExhibitionCoverFile(
  file: File,
  client?: any,
  userId?: string,
  lang: Lang = 'ar'
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
    if (!validMimes.includes(file.type)) {
      return { success: false, error: tr(lang, 'صيغة الصورة غير مدعومة. يرجى اختيار صورة بصيغة JPG أو PNG أو WebP', 'Unsupported image type. Choose a JPG, PNG or WebP image.') }
    }

    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      return { success: false, error: tr(lang, 'حجم الصورة يتجاوز الحد المسموح به (الحد الأقصى 5 ميجابايت)', 'The image is larger than the 5 MB limit.') }
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const ext = ['jpeg', 'png', 'webp', 'jpg'].includes(rawExt) ? rawExt : 'jpg'

    const supabase = client || await createClient()

    let finalUserId = userId
    if (!finalUserId) {
      const { data: { user } } = await supabase.auth.getUser()
      finalUserId = user?.id
    }

    if (!finalUserId) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم لرفع صورة المعرض', 'Sign in as an organizer to upload the exhibition image') }
    }

    const baseName = `cover_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`
    const filePath = `${finalUserId}/${baseName}`

    const { error: uploadError } = await supabase.storage
      .from('exhibitions')
      .upload(filePath, buffer, {
        contentType: file.type || 'image/jpeg',
        upsert: true
      })

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError)
      return { 
        success: false, 
        error: tr(lang, `فشل رفع صورة المعرض إلى مساحة التخزين: ${uploadError.message || 'خطأ أثناء الرفع'}`, `Could not upload the exhibition image: ${uploadError.message || 'upload error'}`) 
      }
    }

    const { data: urlData } = supabase.storage
      .from('exhibitions')
      .getPublicUrl(filePath)

    if (!urlData?.publicUrl) {
      return { success: false, error: tr(lang, 'تعذر استخراج رابط صورة المعرض بعد رفعها بنجاح', 'The image uploaded but we could not get its link') }
    }

    return { success: true, url: urlData.publicUrl }
  } catch (err: any) {
    console.error('Error saving exhibition cover file:', err)
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Could not process the image file') : tr(lang, 'فشل حفظ ومعالجة ملف الصورة', 'Could not process the image file')) }
  }
}

// Fetch exhibitions owned exclusively by the authenticated organizer
export async function getOrganizerExhibitions(): Promise<Exhibition[]> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    // Ensure the organizer has their dedicated organization provisioned
    await ensureOrganizerOrganization(supabase, user)

    // Fetch user's organization IDs
    const { data: members } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id)

    const orgIds: string[] = members?.map(m => m.organization_id).filter(Boolean) || []

    // Also check organizations where contact_email = user.email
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

    // Strict isolation: If the user has no associated organizations, they have NO exhibitions to view
    if (orgIds.length === 0) {
      return []
    }

    const { data, error } = await supabase
      .from('exhibitions')
      .select(`
        *,
        organizations (name),
        booths (id, operational_status)
      `)
      .in('organization_id', orgIds)
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })

    if (error || !data) {
      console.error('Error in getOrganizerExhibitions query:', error)
      return []
    }

    const deletedIds = await getDeletedExhibitionIds()
    const activeData = data.filter((item: any) => !deletedIds.has(item.id) && item.status !== 'cancelled')
    const taken = await getTakenBoothIds(activeData.map((item: any) => item.id))

    return activeData.map((item: any) => ({
      ...item,
      organization_name: item.organizer_name || item.organizations?.name,
      total_booths: item.booths?.length || 0,
      available_booths: countAvailableBooths(item.booths, taken)
    }))
  } catch (err) {
    console.error('Error fetching organizer exhibitions:', err)
    return []
  }
}

// Update exhibition basic details and cover image
export async function updateExhibition(formData: FormData): Promise<{ success: boolean; error?: string }> {
  const lang = await getLang()
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم أولاً', 'Please sign in as an organizer first') }
    }

    const id = formData.get('id') as string
    if (!id) {
      return { success: false, error: tr(lang, 'معرّف المعرض مفقود', 'Exhibition ID is missing') }
    }

    const isManager = await isUserExhibitionManager(user.id, user.email, id)
    if (!isManager) {
      return { success: false, error: tr(lang, 'ليس لديك صلاحية لتعديل هذا المعرض', 'You don’t have permission to edit this exhibition') }
    }

    const title = (formData.get('title') as string)?.trim()
    const description = (formData.get('description') as string)?.trim()
    const category = (formData.get('category') as string)?.trim()
    const city = (formData.get('city') as string)?.trim()
    const venue = (formData.get('venue') as string)?.trim()
    const startDate = formData.get('startDate') as string
    const endDate = formData.get('endDate') as string
    let coverImageUrl = (formData.get('cover_image_url') as string)?.trim() || ''

    const coverImageFile = formData.get('cover_image') as File | null
    if (coverImageFile && typeof coverImageFile === 'object' && coverImageFile.size > 0) {
      const uploadRes = await saveExhibitionCoverFile(coverImageFile, supabase, user.id, lang)
      if (!uploadRes.success || !uploadRes.url) {
        return { success: false, error: uploadRes.error || tr(lang, 'فشل رفع صورة المعرض إلى مساحة التخزين', 'Could not upload the exhibition image') }
      }
      coverImageUrl = uploadRes.url
    }

    if (!title || !category || !city || !venue || !startDate || !endDate) {
      return { success: false, error: tr(lang, 'يرجى استكمال جميع الحقول الإلزامية (اسم المعرض، التصنيف، المدينة، المقر، والتواريخ)', 'Please fill in all required fields (exhibition name, category, city, venue and dates)') }
    }
    if (endDate < startDate) {
      return { success: false, error: tr(lang, 'تاريخ النهاية لازم يكون بعد تاريخ البداية أو نفسه.', 'The end date must be on or after the start date.') }
    }

    const updatePayload: Record<string, any> = {
      title,
      description: description || '',
      category,
      city,
      venue,
      start_date: startDate,
      end_date: endDate,
      updated_at: new Date().toISOString()
    }

    if (coverImageUrl !== undefined) {
      updatePayload.cover_image_url = coverImageUrl || null
    }

    const { error } = await supabase
      .from('exhibitions')
      .update(updatePayload)
      .eq('id', id)

    if (error) {
      return { success: false, error: (error.message ? dbErrorText(error.message, lang, 'Could not update the exhibition') : tr(lang, 'فشل تحديث بيانات المعرض', 'Could not update the exhibition')) }
    }

    refreshPublicExhibitions()
    revalidatePath('/explore')
    revalidatePath(`/explore/${id}`)
    revalidatePath('/dashboard/organizer')

    return { success: true }
  } catch (err: any) {
    console.error('Error updating exhibition:', err)
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Something went wrong while editing the exhibition') : tr(lang, 'حدث خطأ أثناء تعديل المعرض', 'Something went wrong while editing the exhibition')) }
  }
}

// Toggle exhibition visibility (Hide / Unhide)
export async function toggleExhibitionVisibility(
  id: string,
  newStatus: 'published' | 'hidden'
): Promise<{ success: boolean; status?: string; error?: string }> {
  const lang = await getLang()
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: tr(lang, 'يجب تسجيل الدخول كمنظم أولاً', 'Please sign in as an organizer first') }
    }

    const isManager = await isUserExhibitionManager(user.id, user.email, id)
    if (!isManager) {
      return { success: false, error: tr(lang, 'ليس لديك صلاحية لإدارة ظهور هذا المعرض', 'You don’t have permission to change this exhibition’s visibility') }
    }

    // When re-publishing / unhiding, validate essential fields
    if (newStatus === 'published') {
      const { data: exh, error: fetchErr } = await supabase
        .from('exhibitions')
        .select('title, city, venue, start_date, end_date, status')
        .eq('id', id)
        .single()

      if (fetchErr || !exh) {
        return { success: false, error: tr(lang, 'تعذر العثور على بيانات المعرض', 'Exhibition not found') }
      }

      // Migration 019 enforces this too
      if (exh.status === 'cancelled' || exh.status === 'completed') {
        return {
          success: false,
          error: exh.status === 'cancelled'
            ? tr(lang, 'المعرض ملغي ولا يعود للنشر. أنشئ معرضاً جديداً.', 'This exhibition is cancelled and can’t be published again. Create a new one.')
            : tr(lang, 'انتهى المعرض ولا يعود للنشر. أنشئ معرضاً جديداً لدورته القادمة.', 'This exhibition has ended and can’t be published again. Create a new one for its next edition.'),
        }
      }

      if (!exh.title || !exh.city || !exh.venue || !exh.start_date || !exh.end_date) {
        return { 
          success: false, 
          error: tr(lang, 'لا يمكن نشر المعرض: يرجى استكمال البيانات الأساسية أولاً (العنوان، المدينة، المقر، وتواريخ البداية والنهاية).', 'Can’t publish yet: complete the basic details first (title, city, venue, start and end dates).') 
        }
      }
      const { count: boothCount } = await supabase
        .from('booths')
        .select('id', { count: 'exact', head: true })
        .eq('exhibition_id', id)
      if (!boothCount) {
        return { success: false, error: tr(lang, 'أضف بوثاً واحداً على الأقل قبل نشر المعرض.', 'Add at least one booth before publishing the exhibition.') }
      }

      const { data: org } = await supabase
        .from('exhibitions')
        .select('organizations(approval_status)')
        .eq('id', id)
        .maybeSingle()
      const orgRel = (org as { organizations?: { approval_status?: string } | { approval_status?: string }[] | null } | null)?.organizations
      const approval = Array.isArray(orgRel) ? orgRel[0]?.approval_status : orgRel?.approval_status
      if (approval && approval !== 'approved') {
        return { success: false, error: tr(lang, 'المعرض محفوظ مسودة، ويمكنك نشره بعد أن تعتمد إدارة المنصة جهتك.', 'The exhibition is saved as a draft. You can publish it once Booth Hub approves your organization.') }
      }
    }

    // Try updating with newStatus ('published' | 'hidden')
    let { error } = await supabase
      .from('exhibitions')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', id)

    // Fallback: If DB check constraint only accepts ('draft', 'published', ...) before migration runs, map 'hidden' to 'draft'
    if (error && newStatus === 'hidden') {
      const fallbackResult = await supabase
        .from('exhibitions')
        .update({ status: 'draft', updated_at: new Date().toISOString() })
        .eq('id', id)
      error = fallbackResult.error
    }

    if (error) {
      return { success: false, error: (error.message ? dbErrorText(error.message, lang, 'Could not update the exhibition’s visibility') : tr(lang, 'فشل تحديث حالة ظهور المعرض', 'Could not update the exhibition’s visibility')) }
    }

    refreshPublicExhibitions()
    revalidatePath('/explore')
    revalidatePath(`/explore/${id}`)
    revalidatePath('/dashboard/organizer')

    return { success: true, status: newStatus }
  } catch (err: any) {
    console.error('Error toggling exhibition visibility:', err)
    return { success: false, error: (err.message ? dbErrorText(err.message, lang, 'Something went wrong while changing the exhibition status') : tr(lang, 'حدث خطأ أثناء تغيير حالة المعرض', 'Something went wrong while changing the exhibition status')) }
  }
}

// Secure and safe delete exhibition
export async function deleteExhibition(id: string): Promise<{ success: boolean; error?: string }> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: tr(lang, 'سجّل دخولك أولاً', 'Please sign in first') }

  // One database call: checks the caller, cancels only active bookings (their exhibitors are
  // notified by the booking trigger), marks the exhibition cancelled and writes the audit log.
  // Active bookings before cancelling, so their exhibitors get an email
  const { data: active } = await supabase.from('bookings').select('id').eq('exhibition_id', id).in('status', ['pending', 'confirmed'])

  const { error } = await supabase.rpc('cancel_exhibition', { p_exhibition: id })
  if (error) return { success: false, error: (error.message ? dbErrorText(error.message, lang, 'Could not delete the exhibition') : tr(lang, 'تعذّر حذف المعرض', 'Could not delete the exhibition')) }
  if (active?.length) after(() => Promise.all(active.map(b => emailBookingEvent(b.id, 'decided'))).then(() => undefined))

  refreshPublicExhibitions()
  revalidatePath('/explore')
  revalidatePath(`/explore/${id}`)
  revalidatePath('/dashboard/organizer')
  revalidatePath('/dashboard/exhibitor')
  revalidatePath('/')
  return { success: true }
}

type ExhibitionDocumentsRow = {
  cr_number: string
  cr_file: string
  license_number: string
  license_file: string
  license_expiry: string
  venue_proof_file: string
  municipal_permit_file: string
}

function readExhibitionDocuments(formData: FormData, lang: Lang): { row: ExhibitionDocumentsRow } | { error: string } {
  const get = (k: string) => ((formData.get(k) as string) || '').trim()
  const cr = normalizeCR(get('crNumber'))
  if (!cr) return { error: tr(lang, 'رقم السجل التجاري 10 أرقام.', 'The commercial registration number is 10 digits.') }
  const row = {
    cr_number: cr,
    cr_file: get('crFile'),
    license_number: get('licenseNumber'),
    license_file: get('licenseFile'),
    license_expiry: get('licenseExpiry'),
    venue_proof_file: get('venueProofFile'),
    municipal_permit_file: get('municipalPermitFile'),
  }
  if (!row.cr_number || !row.license_number || !row.license_expiry) {
    return { error: tr(lang, 'اكتب رقم السجل التجاري ورقم الترخيص وتاريخ انتهائه.', 'Enter the commercial registration number, the license number and its expiry date.') }
  }
  if (!row.cr_file || !row.license_file || !row.venue_proof_file || !row.municipal_permit_file) {
    return { error: tr(lang, 'ارفع كل الوثائق: السجل التجاري، والترخيص، وإثبات حجز الموقع، والتصريح البلدي.', 'Upload all documents: commercial registration, license, venue booking proof and municipal permit.') }
  }
  return { row }
}

/** Organizer resubmits documents (e.g. after a rejection). The database puts the exhibition back in review. */
export async function resubmitExhibitionDocuments(
  exhibitionId: string,
  formData: FormData
): Promise<{ success: boolean; error?: string }> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: tr(lang, 'سجّل دخولك أولاً', 'Please sign in first') }

  const docs = readExhibitionDocuments(formData, lang)
  if ('error' in docs) return { success: false, error: docs.error }

  const { error } = await supabase
    .from('exhibition_documents')
    .upsert({ exhibition_id: exhibitionId, ...docs.row }, { onConflict: 'exhibition_id' })
  if (error) return { success: false, error: dbErrorText(error.message, lang, 'Couldn’t complete the action. Please try again.') }

  refreshPublicExhibitions()
  revalidatePath('/dashboard/organizer')
  after(() => emailExhibitionSubmitted(exhibitionId, true))
  return { success: true }
}
