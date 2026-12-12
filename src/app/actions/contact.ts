'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { adminEmails, sendEmail } from '@/lib/email'
import { normalizeSaudiMobile } from '@/lib/validation'
import { requirePlatformAdmin } from '@/lib/admin'

export type ContactResult = { ok: true } | { ok: false; error: string; field?: string }

const TOPICS: Record<string, string> = {
  general: 'استفسار عام',
  exhibitor: 'حجز بوث',
  organizer: 'تنظيم معرض',
  managed_service: 'خدمة إدارة الحجوزات',
  technical: 'مشكلة تقنية',
  other: 'أخرى',
}

const recent = new Map<string, number[]>()

export async function sendContactMessage(formData: FormData): Promise<ContactResult> {
  // Bots fill the hidden field; people don't see it
  if (String(formData.get('website') || '')) return { ok: true }

  const name = String(formData.get('name') || '').trim()
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const phoneRaw = String(formData.get('phone') || '').trim()
  const topic = String(formData.get('topic') || 'general')
  const message = String(formData.get('message') || '').trim()

  if (name.length < 2 || name.length > 120) return { ok: false, field: 'name', error: 'اكتب اسمك.' }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return { ok: false, field: 'email', error: 'اكتب بريداً إلكترونياً صحيحاً لنتمكن من الرد عليك.' }
  const phone = phoneRaw ? normalizeSaudiMobile(phoneRaw) : null
  if (phoneRaw && !phone) return { ok: false, field: 'phone', error: 'رقم الجوال غير صحيح. مثال: 0551234567' }
  if (!TOPICS[topic]) return { ok: false, field: 'topic', error: 'اختر موضوع الرسالة.' }
  if (message.length < 10) return { ok: false, field: 'message', error: 'اكتب رسالتك (10 أحرف على الأقل).' }
  if (message.length > 3000) return { ok: false, field: 'message', error: 'الرسالة طويلة، اختصرها إلى 3000 حرف.' }

  // At most 3 messages per 10 minutes from the same address
  const h = await headers()
  const ip = h.get('x-real-ip') || h.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'unknown'
  const now = Date.now()
  const hits = (recent.get(ip) || []).filter(t => now - t < 10 * 60_000)
  if (hits.length >= 3) return { ok: false, error: 'أرسلت عدة رسائل للتو. انتظر قليلاً ثم حاول مرة ثانية.' }
  recent.set(ip, [...hits, now])

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: 'تعذّر إرسال الرسالة الآن. حاول بعد قليل.' }
  const { data: { user } } = await (await createClient()).auth.getUser()
  const { error } = await admin.from('contact_messages').insert({ name, email, phone, topic, message, user_id: user?.id || null })
  if (error) {
    console.error('contact insert failed', error.message)
    return { ok: false, error: 'تعذّر إرسال الرسالة الآن. حاول بعد قليل.' }
  }

  after(async () => {
    await sendEmail({
      to: await adminEmails(),
      replyTo: email,
      subject: `رسالة جديدة: ${TOPICS[topic]} من ${name}`,
      heading: `رسالة من صفحة التواصل: ${TOPICS[topic]}`,
      lines: [`من: ${name} · ${email}${phone ? ` · ${phone}` : ''}`, message, 'يمكنك الرد مباشرة على هذا البريد.'],
      cta: { label: 'كل الرسائل', path: '/admin/messages' },
    })
  })
  return { ok: true }
}

export async function markContactHandled(id: string, handled: boolean): Promise<{ ok: boolean }> {
  const { supabase } = await requirePlatformAdmin()
  const { error } = await supabase.from('contact_messages').update({ handled_at: handled ? new Date().toISOString() : null }).eq('id', id)
  revalidatePath('/admin', 'layout')
  return { ok: !error }
}
