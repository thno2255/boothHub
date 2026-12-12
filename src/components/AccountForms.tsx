'use client'

import { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { changeMyPassword, requestAccountDeletion, updateMyProfile, type AccountResult } from '@/app/actions/account'

const field = 'h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base text-[#102E70] outline-none focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm'
const card = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-6'

function useAction(fn: (fd: FormData) => Promise<AccountResult>) {
  const [pending, start] = useTransition()
  const [res, setRes] = useState<AccountResult | null>(null)
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    start(async () => {
      const r = await fn(fd)
      setRes(r)
      if (r.ok && form.dataset.reset === 'true') form.reset()
    })
  }
  const note = res && <p role="status" className={`rounded-xl px-4 py-2.5 text-sm ${res.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{res.message}</p>
  return { pending, onSubmit, note }
}

export default function AccountForms({ fullName, phone, email }: { fullName: string; phone: string; email: string }) {
  const profile = useAction(updateMyProfile)
  const password = useAction(changeMyPassword)
  const deletion = useAction(requestAccountDeletion)
  const btn = 'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold disabled:opacity-60'

  return (
    <div className="space-y-5">
      <form onSubmit={profile.onSubmit} className={`${card} space-y-4`}>
        <h2 className="text-base font-extrabold text-[#102E70]">البيانات الشخصية</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="a-name" className="mb-1.5 block text-sm font-bold text-[#102E70]">الاسم الكامل</label>
            <input id="a-name" name="fullName" defaultValue={fullName} autoComplete="name" required className={field} />
          </div>
          <div>
            <label htmlFor="a-phone" className="mb-1.5 block text-sm font-bold text-[#102E70]">الجوال</label>
            <input id="a-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" defaultValue={phone} placeholder="05XXXXXXXX" className={field} />
          </div>
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-sm font-bold text-[#102E70]">البريد الإلكتروني</span>
            <p dir="ltr" className="rounded-xl bg-slate-50 px-4 py-3 text-right text-sm text-slate-600">{email}</p>
          </div>
        </div>
        {profile.note}
        <button type="submit" disabled={profile.pending} className={`${btn} bg-[#0868E9] text-white`}>{profile.pending && <Loader2 size={16} className="animate-spin" />}حفظ</button>
      </form>

      <form onSubmit={password.onSubmit} data-reset="true" className={`${card} space-y-4`}>
        <h2 className="text-base font-extrabold text-[#102E70]">كلمة المرور</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="a-pass" className="mb-1.5 block text-sm font-bold text-[#102E70]">كلمة المرور الجديدة</label>
            <input id="a-pass" name="password" type="password" autoComplete="new-password" minLength={8} required dir="ltr" className={field} />
          </div>
          <div>
            <label htmlFor="a-pass2" className="mb-1.5 block text-sm font-bold text-[#102E70]">تأكيد كلمة المرور</label>
            <input id="a-pass2" name="confirm" type="password" autoComplete="new-password" minLength={8} required dir="ltr" className={field} />
          </div>
        </div>
        {password.note}
        <button type="submit" disabled={password.pending} className={`${btn} bg-[#102E70] text-white`}>{password.pending && <Loader2 size={16} className="animate-spin" />}تغيير كلمة المرور</button>
      </form>

      <form onSubmit={e => { if (!window.confirm('نرسل طلب حذف حسابك لفريق بوث هب؟')) { e.preventDefault(); return } deletion.onSubmit(e) }} className={`${card} space-y-4 border-red-200`}>
        <h2 className="text-base font-extrabold text-red-700">حذف الحساب</h2>
        <p className="text-sm leading-relaxed text-slate-600">نحذف حسابك وبياناتك بعد التأكد من عدم وجود حجوزات أو معارض قائمة، ونبلغك على بريدك.</p>
        <label htmlFor="a-reason" className="block text-sm font-bold text-[#102E70]">السبب <span className="font-normal text-slate-400">(اختياري)</span></label>
        <textarea id="a-reason" name="reason" rows={3} maxLength={1000} className={`${field} h-auto py-3`} />
        {deletion.note}
        <button type="submit" disabled={deletion.pending} className={`${btn} text-red-700 ring-1 ring-red-200 hover:bg-red-50`}>{deletion.pending && <Loader2 size={16} className="animate-spin" />}طلب حذف الحساب</button>
      </form>
    </div>
  )
}
