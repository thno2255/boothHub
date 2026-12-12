'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { normalizeSaudiMobile } from '@/lib/validation'
import { adminEmails, sendEmail } from '@/lib/email'

export type AccountResult = { ok: boolean; message: string }

export async function updateMyProfile(formData: FormData): Promise<AccountResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'سجّل دخولك أولاً.' }
  const fullName = String(formData.get('fullName') || '').trim()
  const phoneRaw = String(formData.get('phone') || '').trim()
  if (fullName.length < 2 || fullName.length > 120) return { ok: false, message: 'اكتب اسمك الكامل.' }
  const phone = phoneRaw ? normalizeSaudiMobile(phoneRaw) : null
  if (phoneRaw && !phone) return { ok: false, message: 'رقم الجوال غير صحيح. مثال: 0551234567' }
  // Only these two columns; the account type and email are not editable here
  const { error } = await supabase.from('profiles').update({ full_name: fullName, phone }).eq('id', user.id)
  if (error) return { ok: false, message: 'تعذّر حفظ البيانات. حاول مرة أخرى.' }
  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: 'تم حفظ بياناتك.' }
}

export async function changeMyPassword(formData: FormData): Promise<AccountResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'سجّل دخولك أولاً.' }
  const password = String(formData.get('password') || '')
  const confirm = String(formData.get('confirm') || '')
  if (password.length < 8) return { ok: false, message: 'كلمة المرور 8 أحرف على الأقل.' }
  if (password !== confirm) return { ok: false, message: 'كلمتا المرور غير متطابقتين.' }
  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    if (/reauth|recent/i.test(error.message)) return { ok: false, message: 'لأمان حسابك، سجّل خروجك ثم ادخل من جديد وغيّر كلمة المرور مباشرة.' }
    if (/same|different/i.test(error.message)) return { ok: false, message: 'اختر كلمة مرور مختلفة عن الحالية.' }
    return { ok: false, message: 'تعذّر تغيير كلمة المرور. حاول مرة أخرى.' }
  }
  return { ok: true, message: 'تم تغيير كلمة المرور.' }
}

/** Account deletion is reviewed by the team (active bookings and exhibitions are settled first). */
export async function requestAccountDeletion(formData: FormData): Promise<AccountResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'سجّل دخولك أولاً.' }
  const reason = String(formData.get('reason') || '').trim().slice(0, 1000)
  const admin = createAdminClient()
  if (!admin) return { ok: false, message: 'تعذّر إرسال الطلب الآن.' }
  const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', user.id).maybeSingle()
  const name = profile?.full_name || 'مستخدم'
  const email = profile?.email || user.email || ''
  const message = `طلب حذف الحساب.${reason ? `\nالسبب: ${reason}` : ''}`
  const { error } = await admin.from('contact_messages').insert({ name, email, topic: 'other', message: message.padEnd(10, '.'), user_id: user.id })
  if (error) return { ok: false, message: 'تعذّر إرسال الطلب الآن.' }
  after(async () => {
    await sendEmail({
      to: await adminEmails(), replyTo: email, subject: `طلب حذف حساب: ${name}`, heading: 'طلب حذف حساب',
      lines: [`${name} (${email}) يطلب حذف حسابه.`, reason ? `السبب: ${reason}` : 'لم يذكر سبباً.', 'تأكد من عدم وجود حجوزات أو معارض قائمة، ثم احذف الحساب من Supabase.'],
      cta: { label: 'رسائل التواصل', path: '/admin/messages' },
    })
  })
  return { ok: true, message: 'وصلنا طلبك. نراجعه ونرد عليك على بريدك خلال يومي عمل.' }
}
