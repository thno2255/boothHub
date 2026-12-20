'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, FileText, Loader2, X } from 'lucide-react'
import { getBookingPayments, getPaymentReceiptUrl, organizerReviewPayment, type BookingPayment, type PaymentKind } from '@/app/actions/payments'
import { formatDate, formatSAR } from '@/lib/format'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

const KIND: Record<PaymentKind, [string, string]> = {
  deposit: ['العربون', 'Deposit'],
  balance: ['باقي المبلغ', 'Remaining amount'],
  full: ['كامل المبلغ', 'Full amount'],
}
const STATUS: Record<BookingPayment['status'], [string, string, string]> = {
  submitted: ['بانتظار تحققك', 'Waiting for you', 'bg-amber-50 text-amber-700'],
  verified: ['مقبول', 'Accepted', 'bg-emerald-50 text-emerald-700'],
  rejected: ['مرفوض', 'Rejected', 'bg-red-50 text-red-700'],
}

/**
 * Receipts the exhibitor uploaded for a booking in an exhibition the organizer manages (migration 028).
 * The deposit receipt is accepted with the request itself (the accept button below the details);
 * the balance receipt is accepted here. Any receipt can be rejected with a reason.
 */
export default function OrganizerBookingPayments({ bookingId, active, onChanged }: { bookingId: string; active: boolean; onChanged?: (bookingId: string, payment: BookingPayment, approved: boolean, stage?: string) => void }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const router = useRouter()
  const [payments, setPayments] = useState<BookingPayment[] | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const load = useCallback(() => { getBookingPayments(bookingId).then(setPayments).catch(() => setPayments([])) }, [bookingId])
  useEffect(() => { load() }, [load])

  const open = async (id: string) => {
    const res = await getPaymentReceiptUrl(id)
    if (res.url) window.open(res.url, '_blank', 'noopener')
    else setMessage({ ok: false, text: res.error || L('تعذّر فتح الإيصال', 'Couldn’t open the receipt') })
  }

  const review = (p: BookingPayment, approve: boolean) => {
    let note: string | undefined
    if (approve) {
      if (!window.confirm(L(`تأكدت أن ${formatSAR(p.amount, lang)} وصلت حسابك؟`, `Did ${formatSAR(p.amount, lang)} reach your account?`))) return
    } else {
      const r = window.prompt(L('وش المشكلة في الإيصال؟ (يصل للعارض ليرفع إيصالاً صحيحاً)', 'What’s wrong with the receipt? (sent to the exhibitor so they upload a correct one)'), '')
      if (r === null) return
      if (r.trim().length < 3) { setMessage({ ok: false, text: L('اكتب سبب رفض الإيصال.', 'Write why the receipt is rejected.') }); return }
      note = r.trim()
    }
    setMessage(null)
    startTransition(async () => {
      const res = await organizerReviewPayment(p.id, approve, note)
      if (res.ok) {
        setMessage({ ok: true, text: approve ? L('قُبل الإيصال وتحدّث الحجز.', 'Receipt accepted and the booking updated.') : L('رُفض الإيصال ووصل السبب للعارض.', 'Receipt rejected; the exhibitor has the reason.') })
        load()
        onChanged?.(bookingId, p, approve, res.stage)
        router.refresh()
      } else {
        setMessage({ ok: false, text: res.error })
      }
    })
  }

  if (payments === null) return <p className="flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin" />{L('نحمّل الإيصالات...', 'Loading receipts...')}</p>
  if (!payments.length) return <p className="text-slate-500">{L('لا توجد إيصالات.', 'No receipts.')}</p>

  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {payments.map(p => {
          const st = STATUS[p.status]
          return (
            <li key={p.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-bold text-slate-700">{tr(lang, ...KIND[p.kind])}</span>
                <span className="font-semibold">{formatSAR(p.amount, lang)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st[2]}`}>{tr(lang, st[0], st[1])}</span>
                <span className="text-slate-400">{formatDate(p.created_at, lang)}</span>
                {p.has_receipt && (
                  <button type="button" onClick={() => open(p.id)} className="inline-flex h-8 items-center gap-1 rounded-lg px-1.5 font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">
                    <FileText size={13} />{L('افتح الإيصال', 'Open receipt')}
                  </button>
                )}
              </div>
              {p.status === 'rejected' && p.note && <p className="mt-1 text-red-700">{L('السبب:', 'Reason:')} {p.note}</p>}
              {p.status === 'submitted' && active && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {p.kind === 'balance' ? (
                    <button type="button" disabled={pending} onClick={() => review(p, true)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                      <Check size={14} />{L('وصل المبلغ، اقبل الإيصال', 'Money arrived, accept')}
                    </button>
                  ) : (
                    <span className="text-slate-500">{L('تأكد من وصول المبلغ لحسابك، ثم اقبل الطلب من الزر بالأسفل.', 'Check the money reached your account, then accept the request with the button below.')}</span>
                  )}
                  <button type="button" disabled={pending} onClick={() => review(p, false)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-red-50 px-3 font-bold text-red-700 hover:bg-red-100 disabled:opacity-50">
                    <X size={14} />{L('الإيصال غلط', 'Wrong receipt')}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {message && <p role="status" className={`font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
    </div>
  )
}
