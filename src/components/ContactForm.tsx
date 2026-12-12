'use client'

import { useState, useTransition } from 'react'
import { CheckCircle2, Loader2, Send } from 'lucide-react'
import { sendContactMessage } from '@/app/actions/contact'

const field = 'h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base text-[#102E70] outline-none transition focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

export default function ContactForm() {
  const [pending, start] = useTransition()
  const [error, setError] = useState<{ text: string; field?: string } | null>(null)
  const [sent, setSent] = useState(false)

  if (sent) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
        <CheckCircle2 size={40} className="mx-auto text-emerald-600" />
        <h2 className="mt-3 text-xl font-bold text-[#102E70] dark:text-white">وصلتنا رسالتك</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">سنرد عليك عبر بريدك خلال يوم عمل.</p>
        <button type="button" onClick={() => setSent(false)} className="mt-5 h-11 rounded-xl px-5 text-sm font-bold text-[#0868E9] ring-1 ring-[#0868E9]/30">رسالة جديدة</button>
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
          else setError({ text: res.error, field: res.field })
        })
      }}
    >
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">الاسم</label>
          <input id="c-name" name="name" required autoComplete="name" className={field} aria-describedby="name-err" />
          {err('name')}
        </div>
        <div>
          <label htmlFor="c-email" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">البريد الإلكتروني</label>
          <input id="c-email" name="email" type="email" required autoComplete="email" dir="ltr" className={field} aria-describedby="email-err" />
          {err('email')}
        </div>
        <div>
          <label htmlFor="c-phone" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">الجوال <span className="font-normal text-slate-400">(اختياري)</span></label>
          <input id="c-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="05XXXXXXXX" className={field} aria-describedby="phone-err" />
          {err('phone')}
        </div>
        <div>
          <label htmlFor="c-topic" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">الموضوع</label>
          <select id="c-topic" name="topic" defaultValue="general" className={field}>
            <option value="general">استفسار عام</option>
            <option value="exhibitor">حجز بوث</option>
            <option value="organizer">تنظيم معرض</option>
            <option value="managed_service">خدمة إدارة الحجوزات</option>
            <option value="technical">مشكلة تقنية</option>
            <option value="other">أخرى</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-message" className="mb-1.5 block text-sm font-bold text-[#102E70] dark:text-slate-200">رسالتك</label>
        <textarea id="c-message" name="message" required rows={6} maxLength={3000} className={`${field} h-auto py-3 leading-relaxed`} aria-describedby="message-err" />
        {err('message')}
      </div>
      {error && !error.field && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error.text}</p>}
      <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0868E9] text-base font-bold text-white transition hover:bg-[#075ad0] disabled:opacity-60 sm:w-auto sm:px-8">
        {pending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="rotate-180" />}
        أرسل الرسالة
      </button>
    </form>
  )
}
