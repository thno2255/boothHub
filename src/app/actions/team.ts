'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { requirePlatformAdmin, type AdminPermission, type StaffRole } from '@/lib/admin'
import { sendEmail } from '@/lib/email'
import { SITE_URL } from '@/lib/site-url'
import { getLang } from '@/lib/lang-server'
import { tr, type Lang } from '@/lib/i18n'
import { STAFF_ROLE } from '@/lib/format'

/**
 * The Booth Hub team: the owner invites people, gives them a title and permissions, and removes them.
 * The database functions (migration 024) allow all of this to the owner only; these actions add the
 * account creation and the invitation email, which need the service role.
 */

export type TeamResult = { ok: true; note?: string } | { ok: false; error: string }

const ROLES: StaffRole[] = ['owner', 'manager', 'bookings', 'reviewer', 'support']
const PERMISSIONS: AdminPermission[] = ['organizations', 'exhibitions', 'bookings', 'payments', 'users', 'messages']

function teamError(message: string | undefined, lang: Lang): string {
  const m = message || ''
  const known: [string, string, string][] = [
    ['not allowed', 'إدارة الفريق لمالك المنصة فقط', 'Only the platform owner manages the team'],
    ['already on the team', 'هذا الشخص موجود في الفريق', 'This person is already on the team'],
    ['not on the team', 'هذا الشخص ليس في الفريق', 'This person is not on the team'],
    ['cannot change your own access', 'ما تقدر تعدّل صلاحياتك بنفسك', 'You can’t change your own access'],
    ['cannot remove yourself', 'ما تقدر تشيل نفسك من الفريق', 'You can’t remove yourself from the team'],
    ['needs an owner', 'لازم يبقى للمنصة مالك واحد على الأقل', 'The platform needs at least one owner'],
    ['user not found', 'ما لقينا الحساب', 'Account not found'],
  ]
  const hit = known.find(([key]) => m.includes(key))
  return hit ? tr(lang, hit[1], hit[2]) : tr(lang, 'تعذّر تنفيذ الإجراء، حاول مرة ثانية', "Couldn't complete the action. Please try again.")
}

const cleanPermissions = (list: string[]) => PERMISSIONS.filter(p => list.includes(p))

/** A one-time link that signs the person in and opens the page to choose a password. */
async function passwordLink(email: string, kind: 'invite' | 'recovery', fullName?: string): Promise<{ link?: string; userId?: string; error?: string }> {
  const admin = createAdminClient()
  if (!admin) return { error: 'service role missing' }
  const { data, error } = await admin.auth.admin.generateLink(
    kind === 'invite'
      ? { type: 'invite', email, options: { data: { full_name: fullName, account_type: 'exhibitor' } } }
      : { type: 'recovery', email }
  )
  if (error || !data?.properties?.hashed_token) return { error: error?.message || 'no link' }
  const link = `${SITE_URL}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=${kind}&next=/reset-password`
  return { link, userId: data.user?.id }
}

async function sendTeamInvite(email: string, name: string, role: string, link: string, isNew: boolean) {
  const r = STAFF_ROLE[role] || STAFF_ROLE.support
  return sendEmail({
    to: email,
    subject: 'انضممت إلى فريق بوث هب',
    heading: `أهلاً ${name}`,
    lines: [
      `أُضفت إلى فريق بوث هب بمسمى «${r.label}».`,
      isNew ? 'اضغط الزر لتختار كلمة المرور، وبعدها تدخل لوحة الإدارة من صفحة تسجيل الدخول.' : 'حسابك موجود، واضغط الزر إذا تبي تختار كلمة مرور جديدة. تجد لوحة الإدارة بعد تسجيل الدخول.',
      'الرابط يُستخدم مرة واحدة ولمدة محدودة. إذا انتهى اطلب من مالك المنصة إرسال دعوة جديدة.',
    ],
    cta: { label: 'اختر كلمة المرور', path: link.replace(SITE_URL, '') },
    en: {
      subject: 'You joined the Booth Hub team',
      heading: `Welcome, ${name}`,
      lines: [
        `You were added to the Booth Hub team as “${r.en}”.`,
        isNew ? 'Press the button to choose your password, then sign in to reach the admin panel.' : 'Your account already exists; press the button if you want a new password. The admin panel opens after you sign in.',
        'The link works once and for a limited time. If it expires, ask the platform owner to send a new invite.',
      ],
      cta: 'Choose your password',
    },
  })
}

async function requireOwner() {
  const ctx = await requirePlatformAdmin()
  const { data: isOwner } = await ctx.supabase.rpc('is_platform_owner')
  return { ...ctx, isOwner: isOwner === true }
}

export async function inviteStaff(input: { name: string; email: string; role: string; permissions: string[] }): Promise<TeamResult> {
  const lang = await getLang()
  const { supabase, isOwner } = await requireOwner()
  if (!isOwner) return { ok: false, error: teamError('not allowed', lang) }

  const name = input.name.trim()
  const email = input.email.trim().toLowerCase()
  const role = ROLES.includes(input.role as StaffRole) ? input.role : null
  if (name.length < 2 || name.length > 120) return { ok: false, error: tr(lang, 'اكتب اسم الموظف', 'Enter the staff member’s name') }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { ok: false, error: tr(lang, 'البريد غير صحيح', 'The email address isn’t valid') }
  if (!role) return { ok: false, error: tr(lang, 'اختر المسمى', 'Choose a title') }
  if (!createAdminClient()) return { ok: false, error: tr(lang, 'إنشاء الحسابات يحتاج مفتاح الخدمة على الخادم', 'Creating accounts needs the service role key on the server') }

  // A new person gets an account through an invite link; someone already registered is added as they are
  let invite = await passwordLink(email, 'invite', name)
  let isNew = true
  let userId = invite.userId
  if (invite.error) {
    const admin = createAdminClient()!
    const { data: existing } = await admin.from('profiles').select('id').ilike('email', email.replace(/[\\%_]/g, c => `\\${c}`)).maybeSingle()
    if (!existing) return { ok: false, error: tr(lang, 'تعذّر إنشاء الحساب لهذا البريد', 'Couldn’t create an account for this email') }
    userId = existing.id
    isNew = false
    invite = await passwordLink(email, 'recovery')
  }
  if (!userId) return { ok: false, error: tr(lang, 'تعذّر إنشاء الحساب لهذا البريد', 'Couldn’t create an account for this email') }

  const { error } = await supabase.rpc('admin_add_staff', {
    p_user: userId,
    p_role: role,
    p_permissions: role === 'owner' ? [] : cleanPermissions(input.permissions),
  })
  if (error) return { ok: false, error: teamError(error.message, lang) }

  const sent = invite.link ? await sendTeamInvite(email, name, role, invite.link, isNew) : false
  revalidatePath('/admin', 'layout')
  return {
    ok: true,
    note: sent
      ? tr(lang, `أُضيف للفريق، ووصلته دعوة على ${email}.`, `Added to the team, and an invite was sent to ${email}.`)
      : tr(lang, 'أُضيف للفريق، لكن تعذّر إرسال البريد. استخدم «إرسال رابط الدخول» بعد قليل.', 'Added to the team, but the email couldn’t be sent. Use “Send sign-in link” in a moment.'),
  }
}

export async function updateStaff(userId: string, role: string, permissions: string[]): Promise<TeamResult> {
  const lang = await getLang()
  const { supabase, isOwner } = await requireOwner()
  if (!isOwner) return { ok: false, error: teamError('not allowed', lang) }
  if (!ROLES.includes(role as StaffRole)) return { ok: false, error: tr(lang, 'اختر المسمى', 'Choose a title') }
  const { error } = await supabase.rpc('admin_update_staff', {
    p_user: userId,
    p_role: role,
    p_permissions: role === 'owner' ? [] : cleanPermissions(permissions),
  })
  if (error) return { ok: false, error: teamError(error.message, lang) }
  revalidatePath('/admin', 'layout')
  return { ok: true }
}

export async function removeStaff(userId: string): Promise<TeamResult> {
  const lang = await getLang()
  const { supabase, isOwner } = await requireOwner()
  if (!isOwner) return { ok: false, error: teamError('not allowed', lang) }
  const { error } = await supabase.rpc('admin_remove_staff', { p_user: userId })
  if (error) return { ok: false, error: teamError(error.message, lang) }
  revalidatePath('/admin', 'layout')
  return { ok: true }
}

/** A fresh one-time link, for when the invite expired or the person forgot their password. */
export async function resendStaffLink(userId: string): Promise<TeamResult> {
  const lang = await getLang()
  const { supabase, isOwner } = await requireOwner()
  if (!isOwner) return { ok: false, error: teamError('not allowed', lang) }
  const [{ data: member }, { data: profile }] = await Promise.all([
    supabase.from('platform_admins').select('role').eq('user_id', userId).maybeSingle(),
    supabase.from('profiles').select('full_name, email').eq('id', userId).maybeSingle(),
  ])
  if (!member || !profile?.email) return { ok: false, error: teamError('not on the team', lang) }
  const link = await passwordLink(profile.email, 'recovery')
  if (!link.link) return { ok: false, error: tr(lang, 'تعذّر إنشاء الرابط', 'Couldn’t create the link') }
  const sent = await sendTeamInvite(profile.email, profile.full_name || profile.email, member.role, link.link, false)
  return sent
    ? { ok: true, note: tr(lang, `وصله رابط جديد على ${profile.email}.`, `A new link was sent to ${profile.email}.`) }
    : { ok: false, error: tr(lang, 'تعذّر إرسال البريد', 'Couldn’t send the email') }
}
