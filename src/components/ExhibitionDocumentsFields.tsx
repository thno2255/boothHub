'use client'

import DocumentField from '@/components/DocumentField'

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-[#102E70] outline-none focus:border-[#0868E9] sm:text-sm'

/** Licensing documents an organizer submits for each exhibition. Reviewed by the platform admin. */
export default function ExhibitionDocumentsFields() {
  return (
    <fieldset className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <legend className="px-1 text-sm font-extrabold text-[#102E70]">وثائق المعرض</legend>
      <p className="-mt-1 text-xs leading-relaxed text-slate-500">
        تراجعها إدارة المنصة قبل نشر المعرض. الملفات خاصة ولا تظهر للعارضين.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">رقم السجل التجاري للمنظم *</span>
          <input name="crNumber" required inputMode="numeric" lang="en" maxLength={10} pattern="[0-9٠-٩]{10}" title="10 أرقام" dir="ltr" className={input} placeholder="10xxxxxxxx" />
        </label>
        <DocumentField name="crFile" label="مرفق السجل التجاري" required />

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">رقم ترخيص المعرض *</span>
          <input name="licenseNumber" required dir="ltr" className={input} />
        </label>
        <DocumentField name="licenseFile" label="شهادة الترخيص" required />

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">تاريخ انتهاء الترخيص *</span>
          <input name="licenseExpiry" type="date" required className={input} />
          <span className="mt-1 block text-xs text-slate-400">يجب أن يكون الترخيص سارياً حتى آخر يوم في المعرض.</span>
        </label>

        <DocumentField name="venueProofFile" label="إثبات حجز الموقع" hint="عقد إيجار القاعة أو موافقة مالك الموقع" required />
        <DocumentField name="municipalPermitFile" label="التصريح البلدي" required />
      </div>
    </fieldset>
  )
}
