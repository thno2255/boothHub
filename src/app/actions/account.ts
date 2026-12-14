'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { normalizeSaudiMobile } from '@/lib/validation'
import { adminEmails, sendEmail } from '@/lib/email'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'

export type AccountResult = { ok: boolean; message: string }

export async function updateMyProfile(formData: FormData): Promise<AccountResult> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: tr(lang, 'سجّل دخولك أولاً.', 'Please sign in first.') }
  const fullName = String(formData.get('fullName') || '').trim()
  const phoneRaw = String(formData.get('phone') || '').trim()
  if (fullName.length < 2 || fullName.length > 120) return { ok: false, message: tr(lang, 'اكتب اسمك الكامل.', 'Enter your full name.') }
  const phone = phoneRaw ? normalizeSaudiMobile(phoneRaw) : null
  if (phoneRaw && !phone) return { ok: false, message: tr(lang, 'رقم الجوال غير صحيح. مثال: 0551234567', 'That mobile number isn’t valid. Example: 0551234567') }
  // Only these two columns; the account type and email are not editable here
  const { error } = await supabase.from('profiles').update({ full_name: fullName, phone }).eq('id', user.id)
  if (error) return { ok: false, message: tr(lang, 'تعذّر حفظ البيانات. حاول مرة أخرى.', 'Couldn’t save your details. Please try again.') }
  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: tr(lang, 'تم حفظ بياناتك.', 'Your details were saved.') }
}

export async function changeMyPassword(formData: FormData): Promise<AccountResult> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: tr(lang, 'سجّل دخولك أولاً.', 'Please sign in first.') }
  const password = String(formData.get('password') || '')
  const confirm = String(formData.get('confirm') || '')
  if (password.length < 8) return { ok: false, message: tr(lang, 'كلمة المرور 8 أحرف على الأقل.', 'Password must be at least 8 characters.') }
  if (password !== confirm) return { ok: false, message: tr(lang, 'كلمتا المرور غير متطابقتين.', 'The passwords don’t match.') }
  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    if (/reauth|recent/i.test(error.message)) return { ok: false, message: tr(lang, 'لأمان حسابك، سجّل خروجك ثم ادخل من جديد وغيّر كلمة المرور مباشرة.', 'For your security, sign out, sign back in, then change your password right away.') }
    if (/same|different/i.test(error.message)) return { ok: false, message: tr(lang, 'اختر كلمة مرور مختلفة عن الحالية.', 'Choose a password different from your current one.') }
    return { ok: false, message: tr(lang, 'تعذّر تغيير كلمة المرور. حاول مرة أخرى.', 'Couldn’t change your password. Please try again.') }
  }
  // End every other session (other devices, or someone who had the old password); this one stays
  await supabase.auth.signOut({ scope: 'others' }).catch(() => {})
  return { ok: true, message: tr(lang, 'تم تغيير كلمة المرور.', 'Your password was changed.') }
}

/** Account deletion is reviewed by the team (active bookings and exhibitions are settled first). */
export async function requestAccountDeletion(formData: FormData): Promise<AccountResult> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: tr(lang, 'سجّل دخولك أولاً.', 'Please sign in first.') }
  const reason = String(formData.get('reason') || '').trim().slice(0, 1000)
  const admin = createAdminClient()
  if (!admin) return { ok: false, message: tr(lang, 'تعذّر إرسال الطلب الآن.', 'Couldn’t send the request right now.') }
  const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', user.id).maybeSingle()
  const name = profile?.full_name || 'مستخدم'
  const email = profile?.email || user.email || ''
  const message = `طلب حذف الحساب.${reason ? `\nالسبب: ${reason}` : ''}`
  const { error } = await admin.from('contact_messages').insert({ name, email, topic: 'other', message: message.padEnd(10, '.'), user_id: user.id })
  if (error) return { ok: false, message: tr(lang, 'تعذّر إرسال الطلب الآن.', 'Couldn’t send the request right now.') }
  after(async () => {
    await sendEmail({
      to: await adminEmails(), replyTo: email, subject: `طلب حذف حساب: ${name}`, heading: 'طلب حذف حساب',
      lines: [`${name} (${email}) يطلب حذف حسابه.`, reason ? `السبب: ${reason}` : 'لم يذكر سبباً.', 'تأكد من عدم وجود حجوزات أو معارض قائمة، ثم احذف الحساب من Supabase.'],
      cta: { label: 'رسائل التواصل', path: '/admin/messages' },
    })
  })
  return { ok: true, message: tr(lang, 'وصلنا طلبك. نراجعه ونرد عليك على بريدك خلال يومي عمل.', 'We got your request. We’ll review it and reply by email within two working days.') }
}
