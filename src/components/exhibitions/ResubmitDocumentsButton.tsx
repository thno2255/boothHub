'use client'

import { useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Loader2, X } from 'lucide-react'
import { resubmitExhibitionDocuments } from '@/app/actions/exhibitions'
import ExhibitionDocumentsFields from '@/components/exhibitions/ExhibitionDocumentsFields'
import { dirOf, tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

export default function ResubmitDocumentsButton({ exhibitionId, title }: { exhibitionId: string; title: string }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setError(null)
    startTransition(async () => {
      const res = await resubmitExhibitionDocuments(exhibitionId, formData)
      if (res.success) {
        setOpen(false)
        router.refresh()
      } else {
        setError(res.error || L('تعذّر إرسال الوثائق', 'Could not send the documents'))
      }
    })
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center rounded-xl bg-white px-3 text-xs font-bold text-[#0868E9] ring-1 ring-[#0868E9]/30 hover:bg-[#EDF5FF]">
        {L('تحديث الوثائق', 'Update documents')}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={L(`وثائق ${title}`, `Documents for ${title}`)}>
          <form onSubmit={submit} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl sm:p-6" dir={dirOf(lang)}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#102E70]">{L(`وثائق «${title}»`, `Documents for “${title}”`)}</h3>
              <button type="button" onClick={() => !pending && setOpen(false)} className="-m-2 rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label={L('إغلاق', 'Close')}><X size={18} /></button>
            </div>
            <ExhibitionDocumentsFields />
            {error && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button type="submit" disabled={pending} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0868E9] text-sm font-bold text-white disabled:opacity-60">
                {pending && <Loader2 size={16} className="animate-spin" />}
                {L('إرسال للمراجعة', 'Send for review')}
              </button>
              <button type="button" onClick={() => setOpen(false)} disabled={pending} className="h-11 rounded-xl px-5 text-sm font-bold text-slate-600 ring-1 ring-slate-200">{L('إلغاء', 'Cancel')}</button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </>
  )
}
