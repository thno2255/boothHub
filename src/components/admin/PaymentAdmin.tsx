'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Loader2 } from 'lucide-react'
import { updateBookingStatus } from '@/app/actions/bookings'
import {
  acceptManagedBooking,
  getPaymentReceiptUrl,
  recordBookingPayment,
  reviewBookingPayment,
  setBankAccount,
  setPaymentTerms,
  type BankAccount,
} from '@/app/actions/payments'
import { ActionButton } from '@/components/admin/AdminActions'
import { formatSAR } from '@/lib/format'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

const asResult = (p: Promise<{ success: boolean; error?: string }>, fallback: string) =>
  p.then(r => (r.success ? { ok: true as const } : { ok: false as const, error: r.error || fallback }))

/** Booth Hub team actions on a booking it manages, by payment stage. */
export function ManagedBookingActions({ id, reference, status, stage, total, depositAmount, canDecide = true, canRecord = true }: {
  /** «bookings» permission: accept, reject, cancel */
  canDecide?: boolean
  /** «payments» permission: record a received transfer */
  canRecord?: boolean
  id: string
  reference: string
  status: string
  stage: string
  total: number
  depositAmount: number | null
}) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const fallback = L('تعذّر تنفيذ الإجراء', "Couldn't complete the action")
  const remaining = formatSAR(Math.max(total - (stage === 'deposit_paid' ? depositAmount || 0 : 0), 0), lang)
  return (
    <div className="flex flex-wrap gap-1.5">
      {canDecide && status === 'pending' && stage === 'none' && (
        <ActionButton label={L('قبول وطلب العربون', 'Accept and ask for deposit')} variant="primary" title={L(`قبول الطلب ${reference}`, `Accept request ${reference}`)}
          confirmText={L('راجعت وثائق العارض؟ يُحجز البوث له، ويصله مبلغ العربون (أو خيار دفع المبلغ كاملاً) وبيانات التحويل وآخر موعد. يتأكد الحجز بعد استلام الدفعة، ولا يُسلَّم البوث إلا بعد الدفع الكامل.', 'Checked the exhibitor’s documents? The booth is held for them, and they get the deposit (or the option to pay in full), bank details and deadline. The booking is confirmed once a payment arrives, and the booth is handed over only after full payment.')}
          run={() => acceptManagedBooking(id)} />
      )}
      {canRecord && status === 'pending' && stage === 'awaiting_deposit' && (
        <ActionButton label={L('استلمنا العربون', 'Deposit received')} variant="neutral" title={L(`تسجيل عربون ${reference}`, `Record deposit for ${reference}`)}
          confirmText={L(`سجّل هذا فقط بعد ما تتأكد من وصول ${formatSAR(depositAmount, lang)} للحساب. يتأكد الحجز ويصل العارض إشعار.`, `Only record this after ${formatSAR(depositAmount, lang)} is in the account. The booking is confirmed and the exhibitor is notified.`)}
          run={() => recordBookingPayment(id, 'deposit')} />
      )}
      {canRecord && status === 'pending' && stage === 'awaiting_deposit' && (
        <ActionButton label={L('استلمنا المبلغ كاملاً', 'Full amount received')} variant="neutral" title={L(`تسجيل الدفع الكامل ${reference}`, `Record full payment for ${reference}`)}
          confirmText={L(`سجّل هذا فقط بعد ما تتأكد من وصول ${formatSAR(total, lang)} للحساب. يتأكد الحجز ويكتمل دفعه.`, `Only record this after ${formatSAR(total, lang)} is in the account. The booking is confirmed and paid in full.`)}
          run={() => recordBookingPayment(id, 'full')} />
      )}
      {canRecord && status === 'confirmed' && stage === 'deposit_paid' && (
        <ActionButton label={L('استلمنا الباقي', 'Balance received')} variant="neutral" title={L(`تسجيل باقي ${reference}`, `Record balance for ${reference}`)}
          confirmText={L(`سجّل هذا فقط بعد ما تتأكد من وصول ${remaining} للحساب. يكتمل دفع الحجز.`, `Only record this after ${remaining} is in the account. The booking becomes paid in full.`)}
          run={() => recordBookingPayment(id, 'balance')} />
      )}
      {canDecide && status === 'pending' && (
        <ActionButton label={L('رفض', 'Reject')} variant="danger" title={L(`رفض الطلب ${reference}`, `Reject request ${reference}`)} needsReason reasonLabel={L('سبب عدم القبول', 'Reason for rejection')}
          confirmText={L('يعود البوث متاحاً، ويصل السبب إلى العارض في الإشعار والبريد.', 'The booth becomes available again. The reason is sent to the exhibitor by notification and email.')}
          run={r => asResult(updateBookingStatus(id, 'rejected', r), fallback)} />
      )}
      {canDecide && status === 'confirmed' && (
        <ActionButton label={L('إلغاء الحجز', 'Cancel booking')} variant="danger" title={L(`إلغاء الحجز ${reference}`, `Cancel booking ${reference}`)} needsReason reasonLabel={L('سبب الإلغاء', 'Reason for cancelling')}
          confirmText={L('يُلغى الحجز ويعود البوث متاحاً، ويصل السبب إلى العارض. أي مبلغ مستلم يُرد خارج المنصة.', 'The booking is cancelled and the booth becomes available. The reason is sent to the exhibitor. Any money received is refunded outside the platform.')}
          run={r => asResult(updateBookingStatus(id, 'cancelled', r), fallback)} />
      )}
    </div>
  )
}

/** Open, accept or reject one uploaded receipt. */
export function PaymentReviewActions({ paymentId, reference, amount }: { paymentId: string; reference: string; amount: number }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)

  const open = async () => {
    setOpening(true)
    setError(null)
    const res = await getPaymentReceiptUrl(paymentId)
    setOpening(false)
    if (res.url) window.open(res.url, '_blank', 'noopener')
    else setError(res.error || L('تعذّر فتح الإيصال', 'Couldn’t open the receipt'))
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={open} disabled={opening}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-[#0868E9] ring-1 ring-slate-200 hover:bg-[#EDF5FF] disabled:opacity-60">
          {opening ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />}{L('افتح الإيصال', 'Open receipt')}
        </button>
        <ActionButton label={L('قبول', 'Accept')} variant="primary" title={L(`قبول إيصال ${reference}`, `Accept receipt for ${reference}`)}
          confirmText={L(`تأكد أن ${formatSAR(amount, lang)} وصلت فعلاً في كشف الحساب قبل القبول.`, `Make sure ${formatSAR(amount, lang)} actually arrived on the bank statement before accepting.`)}
          run={() => reviewBookingPayment(paymentId, true)} />
        <ActionButton label={L('رفض', 'Reject')} variant="danger" title={L(`رفض إيصال ${reference}`, `Reject receipt for ${reference}`)} needsReason reasonLabel={L('السبب (يصل للعارض)', 'Reason (sent to the exhibitor)')}
          confirmText={L('يبقى الطلب كما هو، ويُطلب من العارض رفع إيصال صحيح.', 'The request stays as it is, and the exhibitor is asked to upload a correct receipt.')}
          run={r => reviewBookingPayment(paymentId, false, r)} />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}

const input = 'h-11 w-full rounded-xl border border-slate-200 px-3 text-base text-[#102E70] outline-none focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm'

function useSave() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const save = (run: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) => {
    setMessage(null)
    startTransition(async () => {
      const res = await run()
      if (res.ok) { setMessage({ ok: true, text: done }); router.refresh() }
      else setMessage({ ok: false, text: res.error })
    })
  }
  return { pending, message, save }
}

/** Deposit percentage and deadlines for one exhibition the team manages. */
export function PaymentTermsForm({ exhibitionId, depositPercent, depositDueDays, balanceDueDays }: {
  exhibitionId: string
  depositPercent: number
  depositDueDays: number
  balanceDueDays: number
}) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const [pct, setPct] = useState(String(depositPercent))
  const [depDays, setDepDays] = useState(String(depositDueDays))
  const [balDays, setBalDays] = useState(String(balanceDueDays))
  const { pending, message, save } = useSave()

  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault()
        save(() => setPaymentTerms(exhibitionId, Number(pct), Number(depDays), Number(balDays)), L('حُفظت شروط الدفع. تنطبق على الطلبات التي تُقبل من الآن.', 'Payment terms saved. They apply to requests accepted from now on.'))
      }}
    >
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('نسبة العربون %', 'Deposit %')}</span>
          <input type="number" inputMode="decimal" min={1} max={100} step="0.5" required value={pct} onChange={e => setPct(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('مهلة العربون (أيام من القبول)', 'Deposit window (days after accepting)')}</span>
          <input type="number" inputMode="numeric" min={1} max={14} required value={depDays} onChange={e => setDepDays(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('الباقي يُسدَّد قبل المعرض بـ (أيام)', 'Balance due (days before the start)')}</span>
          <input type="number" inputMode="numeric" min={0} max={60} required value={balDays} onChange={e => setBalDays(e.target.value)} className={input} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white disabled:opacity-60">
          {pending && <Loader2 size={16} className="animate-spin" />}{L('حفظ شروط الدفع', 'Save payment terms')}
        </button>
        {message && <p role="status" className={`text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
      </div>
    </form>
  )
}

/** The Booth Hub account exhibitors transfer to. */
export function BankAccountForm({ current }: { current: BankAccount | null }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const [bank, setBank] = useState(current?.bank_name || '')
  const [account, setAccount] = useState(current?.account_name || '')
  const [iban, setIban] = useState(current?.iban || '')
  const { pending, message, save } = useSave()

  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault()
        save(() => setBankAccount(bank, account, iban), L('حُفظ الحساب. يظهر للعارضين المطلوب منهم دفع.', 'Account saved. Exhibitors with a payment due will see it.'))
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('اسم البنك', 'Bank name')}</span>
          <input required maxLength={100} value={bank} onChange={e => setBank(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('اسم صاحب الحساب', 'Account holder')}</span>
          <input required maxLength={150} value={account} onChange={e => setAccount(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('الآيبان', 'IBAN')}</span>
          <input required dir="ltr" maxLength={34} placeholder="SA00 0000 0000 0000 0000 0000" autoComplete="off" spellCheck={false}
            value={iban} onChange={e => setIban(e.target.value.toUpperCase())} className={`${input} font-mono`} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white disabled:opacity-60">
          {pending && <Loader2 size={16} className="animate-spin" />}{L('حفظ الحساب', 'Save account')}
        </button>
        {message && <p role="status" className={`text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
      </div>
    </form>
  )
}
