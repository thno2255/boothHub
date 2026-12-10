'use client'

import { useState } from 'react'
import { FileText, Loader2 } from 'lucide-react'
import { getBookingDocumentUrl } from '@/app/actions/bookings'
import { EXHIBITOR_DOC_TYPE } from '@/lib/format'

export default function BookingDocumentLinks({ bookingId, docType, hasTaxCert }: {
  bookingId: string
  docType?: string | null
  hasTaxCert?: boolean
}) {
  const [busy, setBusy] = useState<'doc' | 'tax' | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!docType) return <p className="text-xs text-slate-400">طلب قديم بدون وثيقة.</p>

  const open = async (kind: 'doc' | 'tax') => {
    // Open the tab synchronously so Safari doesn't block it, then point it at the signed link
    const tab = window.open('', '_blank')
    setBusy(kind)
    setError(null)
    const res = await getBookingDocumentUrl(bookingId, kind)
    setBusy(null)
    if (res.url && tab) tab.location.href = res.url
    else {
      tab?.close()
      setError(res.error || 'تعذّر فتح الملف')
    }
  }

  const btn = 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#0868E9] ring-1 ring-[#0868E9]/30 hover:bg-[#EDF5FF]'
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => open('doc')} className={btn}>
          {busy === 'doc' ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
          {EXHIBITOR_DOC_TYPE[docType] || 'الوثيقة'}
        </button>
        {hasTaxCert && (
          <button type="button" onClick={() => open('tax')} className={btn}>
            {busy === 'tax' ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
            الشهادة الضريبية
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
