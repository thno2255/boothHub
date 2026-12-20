'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Landmark, Loader2 } from 'lucide-react'
import { saveOrganizationProfile } from '@/app/actions/organization-profile'
import type { OrganizationProfile } from '@/lib/organization-profile'
import { isValidSaudiIban } from '@/lib/iban'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

/** Organization name, phone and the bank account exhibitors transfer deposits to. */
export default function OrganizationProfileForm({ profile, fallbackName, fallbackPhone }: {
  profile: OrganizationProfile | null
  fallbackName?: string
  fallbackPhone?: string
}) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [badField, setBadField] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: profile?.name || fallbackName || '',
    phone: (profile?.phone || fallbackPhone || '').replace(/^\+966/, '0'),
    bankName: profile?.bank_name || '',
    accountName: profile?.bank_account_name || '',
    iban: (profile?.iban || '').replace(/(.{4})/g, '$1 ').trim(),
  })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }))
  const ibanTyped = form.iban.replace(/\s/g, '')
  const ibanLooksWrong = ibanTyped.length >= 24 && !isValidSaudiIban(ibanTyped)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setBadField(null)
    startTransition(async () => {
      const res = await saveOrganizationProfile(form)
      if (res.ok) {
        setMessage({ ok: true, text: L('حُفظ ملف الجهة. تقدر الحين تنشئ معارضك.', 'Profile saved. You can now create your exhibitions.') })
        router.refresh()
      } else {
        setBadField(res.field || null)
        setMessage({ ok: false, text: res.error })
      }
    })
  }

  const input = (k: string) => `w-full rounded-xl border px-4 py-2.5 text-base sm:text-sm focus:outline-none focus:border-[#0868E9] ${badField === k ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50'}`
  const nameLocked = Boolean(profile?.approved)

  return (
    <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="org-name" className="mb-1 block font-bold text-slate-700">{L('اسم الجهة المنظمة *', 'Organization name *')}</label>
          <input id="org-name" value={form.name} onChange={set('name')} disabled={nameLocked} maxLength={150} autoComplete="organization" className={`${input('name')} disabled:text-slate-500`} />
          {nameLocked && <p className="mt-1 text-[11px] text-slate-500">{L('اسم الجهة المعتمدة يتغير عن طريق فريق بوث هب.', 'An approved organization’s name is changed by the Booth Hub team.')}</p>}
        </div>
        <div>
          <label htmlFor="org-phone" className="mb-1 block font-bold text-slate-700">{L('جوال التواصل *', 'Contact mobile *')}</label>
          <input id="org-phone" value={form.phone} onChange={set('phone')} type="tel" inputMode="tel" autoComplete="tel-national" dir="ltr" maxLength={20} placeholder="05xxxxxxxx" className={input('phone')} />
        </div>
      </div>

      <fieldset className="space-y-3 rounded-2xl border border-slate-200 p-4">
        <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-[#102E70]"><Landmark size={15} />{L('الحساب البنكي لاستلام العربون', 'Bank account for deposits')}</legend>
        <p className="text-slate-500">{L('العارضون يحوّلون العربون وباقي المبلغ لهذا الحساب، ويرفعون الإيصال مع طلب الحجز.', 'Exhibitors transfer the deposit and the rest to this account and upload the receipt with their request.')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="org-bank" className="mb-1 block font-bold text-slate-700">{L('اسم البنك *', 'Bank name *')}</label>
            <input id="org-bank" value={form.bankName} onChange={set('bankName')} maxLength={100} placeholder={L('مثال: مصرف الراجحي', 'e.g. Al Rajhi Bank')} className={input('bankName')} />
          </div>
          <div>
            <label htmlFor="org-account" className="mb-1 block font-bold text-slate-700">{L('اسم صاحب الحساب *', 'Account holder *')}</label>
            <input id="org-account" value={form.accountName} onChange={set('accountName')} maxLength={150} placeholder={L('كما يظهر في البنك', 'As the bank shows it')} className={input('accountName')} />
          </div>
        </div>
        <div>
          <label htmlFor="org-iban" className="mb-1 block font-bold text-slate-700">{L('رقم الآيبان *', 'IBAN *')}</label>
          <input id="org-iban" value={form.iban} onChange={set('iban')} dir="ltr" autoComplete="off" spellCheck={false} maxLength={34} placeholder="SA00 0000 0000 0000 0000 0000" className={`${input('iban')} font-mono tracking-wide`} aria-invalid={ibanLooksWrong || badField === 'iban'} />
          {ibanLooksWrong && <p className="mt-1 font-semibold text-red-700">{L('الآيبان فيه رقم غلط. راجعه من كشف الحساب.', 'A digit in the IBAN is wrong. Check it against your bank statement.')}</p>}
        </div>
      </fieldset>

      {message && (
        <p role="status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${message.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{message.text}</p>
      )}
      <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0868E9] px-6 text-sm font-bold text-white hover:bg-[#0868E9]/90 disabled:opacity-60">
        {pending && <Loader2 size={16} className="animate-spin" />}
        {L('حفظ ملف الجهة', 'Save profile')}
      </button>
    </form>
  )
}
