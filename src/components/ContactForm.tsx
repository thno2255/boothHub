'use client'

import { useState, useTransition } from 'react'
import { CheckCircle2, Loader2, Send } from 'lucide-react'
import { sendContactMessage } from '@/app/actions/contact'
import { useLang } from '@/lib/use-lang'
import { tr } from '@/lib/i18n'

const field = 'h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base text-[#102E70] outline-none transition focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

export default function ContactForm() {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  // Server messages are Arabic; English pages show an English message for the same field
  const EN_FIELD: Record<string, string> = { name: 'Enter your name.', email: 'Enter a valid email so we can reply.', phone: 'That mobile number looks wrong. Example: 0551234567', topic: 'Choose a topic.', message: 'Write your message (at least 10 characters).' }
  const [pending, start] = useTransition()
  const [error, setError] = useState<{ text: string; field?: string } | null>(null)
  const [sent, setSent] = useState(false)

  if (sent) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
        <CheckCircle2 size={40} className="mx-auto text-emerald-600" />
        <h2 className="mt-3 text-xl font-bold text-[#102E70] dark:text-white">{L(L('وصلتنا رسالتك', 'We\'ve got your message'), 'We\'ve got your message')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{L(L('سنرد عليك عبر بريدك خلال يوم عمل.', 'We\'ll reply by email within one working day.'), 'We\'ll reply by email within one working day.')}</p>
        <button type="button" onClick={() => setSent(false)} className="mt-5 h-11 rounded-xl px-5 text-sm font-bold text-[#0868E9] ring-1 ring-[#0868E9]/30">{L(L('رسالة جديدة', 'New message'), 'New message')}</button>
      </div>
    )
  }

  const err = (name: string) => error?.field === name ? <p id={`${name}-err`} className="mt-1 text-sm text-red-600">{error.text}</p> : null

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={e => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        setError(null)
        start(async () => {
          const res = await sendContactMessage(fd)
          if (res.ok) setSent(true)
          else setError({ text: lang === 'en' ? (res.field ? EN_FIELD[res.field] : "We couldn't send your message right now. Please try again shortly.") : res.error, field: res.field })
        })
      }}
    >
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">{L(L('الاسم', 'Name'), 'Name')}</label>
          <input id="c-name" name="name" required autoComplete="name" className={field} aria-describedby="name-err" />
          {err('name')}
        </div>
        <div>
          <label htmlFor="c-email" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">{L(L('البريد الإلكتروني', 'Email'), 'Email')}</label>
          <input id="c-email" name="email" type="email" required autoComplete="email" dir="ltr" className={field} aria-describedby="email-err" />
          {err('email')}
        </div>
        <div>
          <label htmlFor="c-phone" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">{L(L('الجوال', 'Mobile'), 'Mobile')} <span className="font-normal text-slate-400">{L(L('(اختياري)', '(optional)'), '(optional)')}</span></label>
          <input id="c-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="05XXXXXXXX" className={field} aria-describedby="phone-err" />
          {err('phone')}
        </div>
        <div>
          <label htmlFor="c-topic" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">{L(L('الموضوع', 'Topic'), 'Topic')}</label>
          <select id="c-topic" name="topic" defaultValue="general" className={field}>
            <option value="general">{L(L('استفسار عام', 'General question'), 'General question')}</option>
            <option value="exhibitor">{L(L('حجز بوث', 'Booking a booth'), 'Booking a booth')}</option>
            <option value="organizer">{L(L('تنظيم معرض', 'Running an exhibition'), 'Running an exhibition')}</option>
            <option value="managed_service">{L(L('خدمة إدارة الحجوزات', 'Managed bookings service'), 'Managed bookings service')}</option>
            <option value="technical">{L(L('مشكلة تقنية', 'Technical issue'), 'Technical issue')}</option>
            <option value="other">{L(L('أخرى', 'Other'), 'Other')}</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-message" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">{L(L('رسالتك', 'Your message'), 'Your message')}</label>
        <textarea id="c-message" name="message" required rows={6} maxLength={3000} className={`${field} h-auto py-3 leading-relaxed`} aria-describedby="message-err" />
        {err('message')}
      </div>
      {error && !error.field && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error.text}</p>}
      <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0868E9] text-base font-bold text-white transition hover:bg-[#075ad0] disabled:opacity-60 sm:w-auto sm:px-8">
        {pending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="rotate-180" />}
        {L('أرسل الرسالة', 'Send message')}
      </button>
    </form>
  )
}
