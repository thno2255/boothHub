'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, X } from 'lucide-react'
import { updateBookingStatus } from '@/app/actions/bookings'
import {
  reviewExhibition,
  setExhibitionHidden,
  setOrganizationStatus,
  setUserSuspended,
  type AdminActionResult,
} from '@/app/actions/admin'

type Variant = 'primary' | 'danger' | 'neutral'

const VARIANT: Record<Variant, string> = {
  primary: 'bg-[#0868E9] text-white hover:bg-[#075ad0]',
  danger: 'bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50',
  neutral: 'bg-white text-[#102E70] ring-1 ring-slate-200 hover:bg-slate-50',
}

/**
 * One admin button. Actions that reach the other party (reject, suspend, hide) ask for a
 * reason first, because the reason is sent to them. Others run after a single confirmation.
 */
function ActionButton({ label, variant, title, needsReason, reasonLabel, confirmText, run }: {
  label: string
  variant: Variant
  title: string
  needsReason?: boolean
  reasonLabel?: string
  confirmText: string
  run: (reason: string) => Promise<AdminActionResult>
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    fieldRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !pending && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, pending])

  const submit = () => {
    if (needsReason && !reason.trim()) {
      setError('اكتب السبب، لأنه يصل للطرف الآخر.')
      return
    }
    setError(null)
    startTransition(async () => {
      const res = await run(reason)
      if (res.ok) {
        setOpen(false)
        setReason('')
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setError(null) }}
        className={`inline-flex h-10 min-w-[44px] items-center justify-center whitespace-nowrap rounded-xl px-3.5 text-sm font-bold transition ${VARIANT[variant]}`}
      >
        {label}
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" dir="rtl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#102E70]">{title}</h3>
              <button type="button" onClick={() => !pending && setOpen(false)} className="-m-2 rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label="إغلاق">
                <X size={18} />
              </button>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-slate-600">{confirmText}</p>

            {needsReason && (
              <label className="mb-4 block">
                <span className="mb-1.5 block text-sm font-bold text-[#102E70]">{reasonLabel || 'السبب'}</span>
                <textarea
                  ref={fieldRef}
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  rows={3}
                  maxLength={500}
                  className="w-full rounded-xl border border-slate-200 p-3 text-base text-[#102E70] outline-none focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm"
                />
              </label>
            )}

            {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={submit}
                disabled={pending}
                className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-60 ${variant === 'danger' ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-[#0868E9] text-white hover:bg-[#075ad0]'}`}
              >
                {pending && <Loader2 size={16} className="animate-spin" />}
                {label}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="h-11 rounded-xl px-5 text-sm font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function OrganizationActions({ id, name, status }: { id: string; name: string; status: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'approved' && (
        <ActionButton label="اعتماد" variant="primary" title={`اعتماد «${name}»`}
          confirmText="بعد الاعتماد تستطيع الجهة نشر معارضها، ويصلها إشعار بذلك."
          run={() => setOrganizationStatus(id, 'approved')} />
      )}
      {status === 'pending' && (
        <ActionButton label="رفض" variant="danger" title={`رفض «${name}»`} needsReason reasonLabel="سبب الرفض"
          confirmText="لا تستطيع الجهة المرفوضة نشر معارض، ويصلها السبب في إشعار."
          run={r => setOrganizationStatus(id, 'rejected', r)} />
      )}
      {status === 'approved' && (
        <ActionButton label="إيقاف" variant="danger" title={`إيقاف «${name}»`} needsReason reasonLabel="سبب الإيقاف"
          confirmText="تُخفى كل معارض الجهة المنشورة فوراً، ويصلها السبب في إشعار. الحجوزات القائمة تبقى كما هي."
          run={r => setOrganizationStatus(id, 'suspended', r)} />
      )}
      {(status === 'rejected' || status === 'suspended') && (
        <ActionButton label="إعادة للمراجعة" variant="neutral" title={`إعادة «${name}» للمراجعة`}
          confirmText="تعود الجهة إلى قائمة الانتظار، ولا تستطيع النشر حتى تعتمدها."
          run={() => setOrganizationStatus(id, 'pending')} />
      )}
    </div>
  )
}

export function ExhibitionActions({ id, title, adminHidden }: { id: string; title: string; adminHidden: boolean }) {
  return adminHidden ? (
    <ActionButton label="رفع الإخفاء" variant="neutral" title={`رفع الإخفاء عن «${title}»`}
      confirmText="لا يُنشر المعرض تلقائياً؛ يصل إلى المنظم إشعار، وهو يقرر موعد نشره."
      run={() => setExhibitionHidden(id, false)} />
  ) : (
    <ActionButton label="إخفاء" variant="danger" title={`إخفاء «${title}»`} needsReason reasonLabel="سبب الإخفاء"
      confirmText="يختفي المعرض من الموقع، ولا يستطيع المنظم إعادة نشره حتى ترفع الإخفاء، ويصله السبب في إشعار."
      run={r => setExhibitionHidden(id, true, r)} />
  )
}

export function UserActions({ id, name, suspended }: { id: string; name: string; suspended: boolean }) {
  return suspended ? (
    <ActionButton label="إلغاء الإيقاف" variant="neutral" title={`إلغاء إيقاف ${name}`}
      confirmText="يستطيع المستخدم تسجيل الدخول من جديد."
      run={() => setUserSuspended(id, false)} />
  ) : (
    <ActionButton label="إيقاف" variant="danger" title={`إيقاف ${name}`} needsReason reasonLabel="سبب الإيقاف"
      confirmText="ينقطع دخول المستخدم فوراً، ويظهر له السبب إذا حاول تسجيل الدخول."
      run={r => setUserSuspended(id, true, r)} />
  )
}

export function ExhibitionReviewActions({ id, title, status }: { id: string; title: string; status: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'approved' && (
        <ActionButton label="اعتماد المعرض" variant="primary" title={`اعتماد «${title}»`}
          confirmText="يُنشر المعرض مباشرة إذا كانت فيه بوثات، ويصل إلى المنظم إشعار. وإذا كانت جهته بانتظار الاعتماد فتُعتمد معه."
          run={() => reviewExhibition(id, true)} />
      )}
      <ActionButton label={status === 'approved' ? 'سحب الاعتماد' : 'رفض'} variant="danger" title={`رفض «${title}»`} needsReason reasonLabel="سبب الرفض"
        confirmText="يعود المعرض مسودة، ويصل السبب إلى المنظم ليعدّل الوثائق ويرسلها من جديد."
        run={r => reviewExhibition(id, false, r)} />
    </div>
  )
}

const asAdmin = (p: Promise<{ success: boolean; error?: string }>): Promise<AdminActionResult> =>
  p.then(r => (r.success ? { ok: true as const } : { ok: false as const, error: r.error || 'تعذّر تنفيذ الإجراء' }))

/** Bookings of exhibitions the platform manages are decided by the admin team. */
export function BookingDecisionActions({ id, reference, status }: { id: string; reference: string; status: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {status === 'pending' && (
        <ActionButton label="تأكيد" variant="primary" title={`تأكيد الطلب ${reference}`}
          confirmText="يتأكد الحجز، ويصل إلى العارض إشعار وبريد."
          run={() => asAdmin(updateBookingStatus(id, 'confirmed'))} />
      )}
      {status === 'pending' && (
        <ActionButton label="رفض" variant="danger" title={`رفض الطلب ${reference}`} needsReason reasonLabel="سبب عدم القبول"
          confirmText="يصل السبب إلى العارض في الإشعار والبريد."
          run={r => asAdmin(updateBookingStatus(id, 'rejected', r))} />
      )}
    </div>
  )
}
