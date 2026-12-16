'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { emailExhibitionHidden, emailExhibitionReviewed, emailOrganizationStatus, emailUserSuspended } from '@/lib/email'
import { createAdminClient } from '@/lib/supabase/server'
import { requirePlatformAdmin } from '@/lib/admin'
import { refreshPublicExhibitions } from '@/lib/refresh-public-data'
import { getLang } from '@/lib/lang-server'
import { dbErrorText } from '@/lib/db-errors'
import { tr } from '@/lib/i18n'

export type AdminActionResult = { ok: true } | { ok: false; error: string }

async function failure(error: { message?: string } | null | undefined): Promise<AdminActionResult> {
  const lang = await getLang()
  // Each admin action needs its permission (migration 024); the database refuses it otherwise
  if (error?.message?.includes('not allowed')) return { ok: false, error: tr(lang, 'ليست لديك صلاحية لهذا الإجراء. اطلبها من مالك المنصة.', 'You don’t have permission for this. Ask the platform owner.') }
  if (!error?.message) return { ok: false, error: tr(lang, 'تعذر تنفيذ الإجراء', "Couldn't complete the action") }
  return { ok: false, error: dbErrorText(error.message, lang, "Couldn't complete the action. Please try again.") }
}

export async function setOrganizationStatus(
  organizationId: string,
  status: 'pending' | 'approved' | 'rejected' | 'suspended',
  note?: string
): Promise<AdminActionResult> {
  const { supabase } = await requirePlatformAdmin()
  const { error } = await supabase.rpc('admin_set_organization_status', {
    p_org: organizationId,
    p_status: status,
    p_note: note?.trim() || null,
  })
  if (error) return failure(error)

  refreshPublicExhibitions()
  revalidatePath('/admin', 'layout')
  after(() => emailOrganizationStatus(organizationId, status, note))
  return { ok: true }
}

export async function setExhibitionHidden(
  exhibitionId: string,
  hidden: boolean,
  reason?: string
): Promise<AdminActionResult> {
  const { supabase } = await requirePlatformAdmin()
  const { error } = await supabase.rpc('admin_set_exhibition_hidden', {
    p_exhibition: exhibitionId,
    p_hidden: hidden,
    p_reason: reason?.trim() || null,
  })
  if (error) return failure(error)

  refreshPublicExhibitions()
  revalidatePath('/admin', 'layout')
  revalidatePath(`/explore/${exhibitionId}`)
  after(() => emailExhibitionHidden(exhibitionId, hidden))
  return { ok: true }
}

export async function setUserSuspended(
  userId: string,
  suspended: boolean,
  reason?: string
): Promise<AdminActionResult> {
  const { supabase } = await requirePlatformAdmin()
  const { error } = await supabase.rpc('admin_set_user_suspended', {
    p_user: userId,
    p_suspended: suspended,
    p_reason: reason?.trim() || null,
  })
  if (error) return failure(error)

  // Blocks sign-in and ends active sessions. Needs the service role key on the server.
  const admin = createAdminClient()
  if (admin) {
    const { error: banError } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: suspended ? '876000h' : 'none',
    })
    if (banError) {
      revalidatePath('/admin', 'layout')
      return { ok: false, error: tr(await getLang(), `حُفظ الإيقاف في الملف، لكن تعذر منع الدخول: ${banError.message}`, `The suspension was saved to the profile, but sign-in couldn't be blocked: ${banError.message}`) }
    }
  }

  revalidatePath('/admin', 'layout')
  after(() => emailUserSuspended(userId, suspended, reason))
  return { ok: true }
}

export async function reviewExhibition(
  exhibitionId: string,
  approve: boolean,
  note?: string
): Promise<AdminActionResult> {
  const { supabase } = await requirePlatformAdmin()
  const { data: reviewed, error } = await supabase.rpc('admin_review_exhibition', {
    p_exhibition: exhibitionId,
    p_approve: approve,
    p_note: note?.trim() || null,
  })
  if (error) return failure(error)

  refreshPublicExhibitions()
  revalidatePath('/admin', 'layout')
  after(() => emailExhibitionReviewed(exhibitionId, approve, !!(reviewed as { published?: boolean } | null)?.published))
  return { ok: true }
}
