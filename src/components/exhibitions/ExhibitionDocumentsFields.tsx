'use client'

import DocumentField from '@/components/forms/DocumentField'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-[#102E70] outline-none focus:border-[#0868E9] sm:text-sm'

/** Licensing documents an organizer submits for each exhibition. Reviewed by the platform admin. */
export default function ExhibitionDocumentsFields() {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return (
    <fieldset className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <legend className="px-1 text-sm font-extrabold text-[#102E70]">{L('وثائق المعرض', 'Exhibition documents')}</legend>
      <p className="-mt-1 text-xs leading-relaxed text-slate-500">
        {L('تراجعها إدارة المنصة قبل نشر المعرض. الملفات خاصة ولا تظهر للعارضين.', 'Booth Hub reviews them before the exhibition is published. Files are private and never shown to exhibitors.')}
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('رقم السجل التجاري للمنظم *', 'Organizer commercial registration number *')}</span>
          <input name="crNumber" required inputMode="numeric" lang="en" maxLength={10} pattern="[0-9٠-٩]{10}" title={L('10 أرقام', '10 digits')} dir="ltr" className={input} placeholder="10xxxxxxxx" />
        </label>
        <DocumentField name="crFile" label={L('مرفق السجل التجاري', 'Commercial registration file')} required />

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('رقم ترخيص المعرض *', 'Event license number *')}</span>
          <input name="licenseNumber" required dir="ltr" className={input} />
        </label>
        <DocumentField name="licenseFile" label={L('شهادة الترخيص', 'License certificate')} required />

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('تاريخ انتهاء الترخيص *', 'License expiry date *')}</span>
          <input name="licenseExpiry" type="date" required className={input} />
          <span className="mt-1 block text-xs text-slate-400">{L('يجب أن يكون الترخيص سارياً حتى آخر يوم في المعرض.', 'The license must be valid until the last day of the exhibition.')}</span>
        </label>

        <DocumentField name="venueProofFile" label={L('إثبات حجز الموقع', 'Venue booking proof')} hint={L('عقد إيجار القاعة أو موافقة مالك الموقع', 'Hall rental contract or the venue owner’s approval')} required />
        <DocumentField name="municipalPermitFile" label={L('التصريح البلدي', 'Municipal permit')} required />
      </div>
    </fieldset>
  )
}
