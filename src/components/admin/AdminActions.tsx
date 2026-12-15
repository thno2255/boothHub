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
import { dirOf, tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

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
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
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
      setError(L('اكتب السبب، لأنه يصل للطرف الآخر.', 'Write a reason. It is sent to the other party.'))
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
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" dir={dirOf(lang)}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#102E70]">{title}</h3>
              <button type="button" onClick={() => !pending && setOpen(false)} className="-m-2 rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label={L('إغلاق', 'Close')}>
                <X size={18} />
              </button>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-slate-600">{confirmText}</p>

            {needsReason && (
              <label className="mb-4 block">
                <span className="mb-1.5 block text-sm font-bold text-[#102E70]">{reasonLabel || L('السبب', 'Reason')}</span>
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
                {L('تراجع', 'Go back')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function OrganizationActions({ id, name, status }: { id: string; name: string; status: string }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'approved' && (
        <ActionButton label={L('اعتماد', 'Approve')} variant="primary" title={L(`اعتماد «${name}»`, `Approve “${name}”`)}
          confirmText={L('بعد الاعتماد تستطيع الجهة نشر معارضها، ويصلها إشعار بذلك.', 'Once approved, the organization can publish its exhibitions. It gets a notification.')}
          run={() => setOrganizationStatus(id, 'approved')} />
      )}
      {status === 'pending' && (
        <ActionButton label={L('رفض', 'Reject')} variant="danger" title={L(`رفض «${name}»`, `Reject “${name}”`)} needsReason reasonLabel={L('سبب الرفض', 'Reason for rejection')}
          confirmText={L('لا تستطيع الجهة المرفوضة نشر معارض، ويصلها السبب في إشعار.', 'A rejected organization cannot publish exhibitions. The reason is sent to it in a notification.')}
          run={r => setOrganizationStatus(id, 'rejected', r)} />
      )}
      {status === 'approved' && (
        <ActionButton label={L('إيقاف', 'Suspend')} variant="danger" title={L(`إيقاف «${name}»`, `Suspend “${name}”`)} needsReason reasonLabel={L('سبب الإيقاف', 'Reason for suspension')}
          confirmText={L('تُخفى كل معارض الجهة المنشورة فوراً، ويصلها السبب في إشعار. الحجوزات القائمة تبقى كما هي.', 'All of its published exhibitions are hidden right away, and the reason is sent in a notification. Existing bookings stay as they are.')}
          run={r => setOrganizationStatus(id, 'suspended', r)} />
      )}
      {(status === 'rejected' || status === 'suspended') && (
        <ActionButton label={L('إعادة للمراجعة', 'Return to review')} variant="neutral" title={L(`إعادة «${name}» للمراجعة`, `Return “${name}” to review`)}
          confirmText={L('تعود الجهة إلى قائمة الانتظار، ولا تستطيع النشر حتى تعتمدها.', 'The organization goes back to the waiting list and cannot publish until you approve it.')}
          run={() => setOrganizationStatus(id, 'pending')} />
      )}
    </div>
  )
}

export function ExhibitionActions({ id, title, adminHidden }: { id: string; title: string; adminHidden: boolean }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return adminHidden ? (
    <ActionButton label={L('رفع الإخفاء', 'Unhide')} variant="neutral" title={L(`رفع الإخفاء عن «${title}»`, `Unhide “${title}”`)}
      confirmText={L('لا يُنشر المعرض تلقائياً؛ يصل إلى المنظم إشعار، وهو يقرر موعد نشره.', 'The exhibition is not republished automatically. The organizer gets a notification and decides when to publish it.')}
      run={() => setExhibitionHidden(id, false)} />
  ) : (
    <ActionButton label={L('إخفاء', 'Hide')} variant="danger" title={L(`إخفاء «${title}»`, `Hide “${title}”`)} needsReason reasonLabel={L('سبب الإخفاء', 'Reason for hiding')}
      confirmText={L('يختفي المعرض من الموقع، ولا يستطيع المنظم إعادة نشره حتى ترفع الإخفاء، ويصله السبب في إشعار.', 'The exhibition disappears from the site and the organizer cannot republish it until you unhide it. The reason is sent in a notification.')}
      run={r => setExhibitionHidden(id, true, r)} />
  )
}

export function UserActions({ id, name, suspended }: { id: string; name: string; suspended: boolean }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return suspended ? (
    <ActionButton label={L('إلغاء الإيقاف', 'Restore')} variant="neutral" title={L(`إلغاء إيقاف ${name}`, `Restore ${name}`)}
      confirmText={L('يستطيع المستخدم تسجيل الدخول من جديد.', 'The user can sign in again.')}
      run={() => setUserSuspended(id, false)} />
  ) : (
    <ActionButton label={L('إيقاف', 'Suspend')} variant="danger" title={L(`إيقاف ${name}`, `Suspend ${name}`)} needsReason reasonLabel={L('سبب الإيقاف', 'Reason for suspension')}
      confirmText={L('ينقطع دخول المستخدم فوراً، ويظهر له السبب إذا حاول تسجيل الدخول.', 'The user is signed out right away and sees the reason if they try to sign in.')}
      run={r => setUserSuspended(id, true, r)} />
  )
}

export function ExhibitionReviewActions({ id, title, status }: { id: string; title: string; status: string }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'approved' && (
        <ActionButton label={L('اعتماد المعرض', 'Approve exhibition')} variant="primary" title={L(`اعتماد «${title}»`, `Approve “${title}”`)}
          confirmText={L('يُنشر المعرض مباشرة إذا كانت فيه بوثات، ويصل إلى المنظم إشعار. وإذا كانت جهته بانتظار الاعتماد فتُعتمد معه.', 'The exhibition is published right away if it has booths, and the organizer gets a notification. If its organization is awaiting approval, it is approved too.')}
          run={() => reviewExhibition(id, true)} />
      )}
      <ActionButton label={status === 'approved' ? L('سحب الاعتماد', 'Withdraw approval') : L('رفض', 'Reject')} variant="danger" title={L(`رفض «${title}»`, `Reject “${title}”`)} needsReason reasonLabel={L('سبب الرفض', 'Reason for rejection')}
        confirmText={L('يعود المعرض مسودة، ويصل السبب إلى المنظم ليعدّل الوثائق ويرسلها من جديد.', 'The exhibition goes back to draft, and the reason is sent to the organizer so they can fix the documents and resubmit.')}
        run={r => reviewExhibition(id, false, r)} />
    </div>
  )
}

const asAdmin = (p: Promise<{ success: boolean; error?: string }>, fallback: string): Promise<AdminActionResult> =>
  p.then(r => (r.success ? { ok: true as const } : { ok: false as const, error: r.error || fallback }))

/** Bookings of exhibitions the platform manages are decided by the admin team. */
export function BookingDecisionActions({ id, reference, status }: { id: string; reference: string; status: string }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const fallback = L('تعذّر تنفيذ الإجراء', "Couldn't complete the action")
  return (
    <div className="flex flex-wrap gap-1.5">
      {status === 'pending' && (
        <ActionButton label={L('تأكيد', 'Confirm')} variant="primary" title={L(`تأكيد الطلب ${reference}`, `Confirm request ${reference}`)}
          confirmText={L('يتأكد الحجز، ويصل إلى العارض إشعار وبريد.', 'The booking is confirmed, and the exhibitor gets a notification and an email.')}
          run={() => asAdmin(updateBookingStatus(id, 'confirmed'), fallback)} />
      )}
      {status === 'pending' && (
        <ActionButton label={L('رفض', 'Reject')} variant="danger" title={L(`رفض الطلب ${reference}`, `Reject request ${reference}`)} needsReason reasonLabel={L('سبب عدم القبول', 'Reason for rejection')}
          confirmText={L('يصل السبب إلى العارض في الإشعار والبريد.', 'The reason is sent to the exhibitor by notification and email.')}
          run={r => asAdmin(updateBookingStatus(id, 'rejected', r), fallback)} />
      )}
      {status === 'confirmed' && (
        <ActionButton label={L('إلغاء الحجز', 'Cancel booking')} variant="danger" title={L(`إلغاء الحجز ${reference}`, `Cancel booking ${reference}`)} needsReason reasonLabel={L('سبب الإلغاء', 'Reason for cancelling')}
          confirmText={L('يُلغى الحجز المؤكد ويعود البوث متاحاً، ويصل السبب إلى العارض في الإشعار والبريد.', 'The confirmed booking is cancelled and the booth becomes available. The reason is sent to the exhibitor by notification and email.')}
          run={r => asAdmin(updateBookingStatus(id, 'cancelled', r), fallback)} />
      )}
    </div>
  )
}
