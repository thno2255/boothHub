'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, FileText, Loader2 } from 'lucide-react'
import DocumentField from '@/components/forms/DocumentField'
import { getPaymentReceiptUrl, submitBookingPayment, type BankAccount, type BookingPayment, type PaymentKind } from '@/app/actions/payments'
import { formatDate, formatDateTime, formatSAR } from '@/lib/format'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

type Props = {
  /** Who receives the money and checks the receipts: the Booth Hub team, or the organizer (migration 028) */
  payee?: 'platform' | 'organizer'
  bookingId: string
  reference: string
  status: string
  stage: 'none' | 'awaiting_deposit' | 'deposit_paid' | 'paid_in_full'
  total: number
  depositAmount: number | null
  depositDueAt: string | null
  balanceDueDate: string | null
  amountPaid: number
  bank: BankAccount | null
  payments: BookingPayment[]
}

const KIND_LABEL: Record<PaymentKind, [string, string]> = {
  deposit: ['العربون', 'Deposit'],
  balance: ['باقي المبلغ', 'Remaining amount'],
  full: ['كامل المبلغ', 'Full amount'],
}
const PAYMENT_STATUS: Record<BookingPayment['status'], [string, string, string]> = {
  submitted: ['قيد المراجعة', 'Under review', 'bg-amber-50 text-amber-700'],
  verified: ['مقبول', 'Accepted', 'bg-emerald-50 text-emerald-700'],
  rejected: ['مرفوض', 'Rejected', 'bg-red-50 text-red-700'],
}

/** Payment steps for a booking: bank details, amounts, deadlines and receipts. */
export default function ManagedBookingPayment(p: Props) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const byOrganizer = p.payee === 'organizer'
  const router = useRouter()
  const [file, setFile] = useState('')
  const [fieldKey, setFieldKey] = useState(0)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [pending, startTransition] = useTransition()

  const remaining = Math.max(p.total - p.amountPaid, 0)
  // Before confirmation the deposit and the full amount are one slot: the exhibitor picks which to pay
  const firstPayment = p.stage === 'awaiting_deposit'
  const slot = (k: PaymentKind) => (firstPayment ? k === 'deposit' || k === 'full' : k === 'balance')
  const waiting = firstPayment || p.stage === 'deposit_paid' ? p.payments.find(x => slot(x.kind) && x.status === 'submitted') : undefined
  const [choice, setChoice] = useState<'deposit' | 'full'>(waiting?.kind === 'full' ? 'full' : 'deposit')
  const due: PaymentKind | null = firstPayment ? choice : p.stage === 'deposit_paid' ? 'balance' : null
  const dueAmount = due === 'deposit' ? p.depositAmount || 0 : remaining
  const lastRejected = due ? p.payments.find(x => slot(x.kind) && x.status !== 'verified') : undefined
  // A receipt waiting for review isn't late, whoever is taking time to check it
  const overdue = !waiting && (firstPayment
    ? Boolean(p.depositDueAt && new Date(p.depositDueAt) < new Date())
    : due === 'balance' && Boolean(p.balanceDueDate && new Date(`${p.balanceDueDate}T23:59:59+03:00`) < new Date()))

  const send = () => {
    if (!due || !file) return
    setMessage(null)
    startTransition(async () => {
      const res = await submitBookingPayment(p.bookingId, due, file)
      if (res.ok) {
        setMessage({ ok: true, text: byOrganizer ? L('وصل الإيصال للمنظم. يراجعه ويصلك إشعار بالنتيجة.', 'The organizer has your receipt. You’ll be notified once it’s checked.') : L('وصلنا الإيصال. نراجعه ونبلغك بالنتيجة.', 'We got your receipt. We’ll check it and let you know.') })
        setFile('')
        setFieldKey(k => k + 1)
        router.refresh()
      } else {
        setMessage({ ok: false, text: res.error })
      }
    })
  }

  const openReceipt = async (id: string) => {
    const res = await getPaymentReceiptUrl(id)
    if (res.url) window.open(res.url, '_blank', 'noopener')
    else setMessage({ ok: false, text: res.error || L('تعذّر فتح الإيصال', 'Couldn’t open the receipt') })
  }

  const copyIban = async () => {
    if (!p.bank) return
    try {
      await navigator.clipboard.writeText(p.bank.iban)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard blocked: the IBAN is still on screen */ }
  }

  const handover = (
    <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs font-semibold text-[#102E70]">
      {L('لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً قبل المعرض.', 'The booth is handed over only after the full amount is paid before the exhibition.')}
    </p>
  )

  // Waiting for the team to review the documents and accept the request
  if (p.status === 'pending' && p.stage === 'none') {
    return (
      <div className="mt-3 rounded-xl border border-blue-100 bg-[#EDF5FF] px-3.5 py-3 text-sm">
        <p className="font-bold text-[#102E70]">{L('فريق بوث هب يراجع وثائقك', 'The Booth Hub team is reviewing your documents')}</p>
        <p className="mt-1 text-slate-600">{L('بعد القبول يظهر لك هنا مبلغ العربون وبيانات التحويل. تقدر تدفع العربون ليتأكد الحجز، أو تدفع المبلغ كاملاً مرة وحدة.', 'Once accepted, the deposit and bank details show here. You can pay the deposit to confirm your booking, or pay the full amount at once.')}</p>
        {handover}
      </div>
    )
  }

  return (
    <div className={`mt-3 rounded-xl border px-3.5 py-3 text-sm ${p.stage === 'paid_in_full' ? 'border-emerald-100 bg-emerald-50' : overdue ? 'border-red-100 bg-red-50/60' : 'border-amber-100 bg-amber-50/60'}`}>
      {/* Progress */}
      <p className="font-bold text-[#102E70]">
        {p.stage === 'paid_in_full' ? L('اكتمل الدفع، نراك في المعرض', 'Paid in full. See you at the exhibition')
          : firstPayment && byOrganizer && waiting ? L('المنظم يراجع وثيقتك وإيصال العربون', 'The organizer is checking your document and deposit receipt')
          : firstPayment ? L('الخطوة التالية: ادفع العربون أو المبلغ كاملاً ليتأكد الحجز', 'Next step: pay the deposit or the full amount to confirm your booking')
          : L('حجزك مؤكد. باقي تسديد المبلغ المتبقي', 'Your booking is confirmed. The remaining amount is due')}
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-slate-600 sm:grid-cols-4">
        <div><dt className="text-xs text-slate-500">{L('الإجمالي', 'Total')}</dt><dd className="font-bold text-slate-800">{formatSAR(p.total, lang)}</dd></div>
        <div><dt className="text-xs text-slate-500">{L('المدفوع', 'Paid')}</dt><dd className="font-bold text-emerald-700">{formatSAR(p.amountPaid, lang)}</dd></div>
        {due && (
          <div><dt className="text-xs text-slate-500">{due === 'deposit' ? L('العربون المطلوب', 'Deposit due') : due === 'full' ? L('المبلغ كاملاً', 'Full amount') : L('المتبقي', 'Remaining')}</dt><dd className="font-bold text-slate-800">{formatSAR(dueAmount, lang)}</dd></div>
        )}
        {due && (
          <div>
            <dt className="text-xs text-slate-500">{L('آخر موعد', 'Due by')}</dt>
            <dd className={`font-bold ${overdue ? 'text-red-700' : 'text-slate-800'}`}>
              {firstPayment ? formatDateTime(p.depositDueAt, lang) : formatDate(p.balanceDueDate, lang)}
            </dd>
          </div>
        )}
      </dl>
      {overdue && (
        <p className="mt-2 font-semibold text-red-700">{byOrganizer
          ? L('تجاوزت الموعد. حوّل في أقرب وقت وارفع الإيصال، أو تواصل مع المنظم.', 'The due date has passed. Transfer as soon as you can and upload the receipt, or contact the organizer.')
          : L('تجاوزت الموعد. حوّل في أقرب وقت أو تواصل معنا، ويقرر الفريق في الحجز.', 'The due date has passed. Transfer as soon as you can or contact us; the team will decide on the booking.')}</p>
      )}

      {p.stage !== 'paid_in_full' && handover}

      {firstPayment && (p.depositAmount || 0) < remaining && (
        <div role="radiogroup" aria-label={L('وش تبي تدفع؟', 'What would you like to pay?')} className="mt-3 grid gap-2 sm:grid-cols-2">
          {([
            ['deposit', L('العربون', 'Deposit'), formatSAR(p.depositAmount, lang), L('يتأكد الحجز، والباقي قبل المعرض', 'Confirms the booking; the rest is due before the exhibition')],
            ['full', L('المبلغ كاملاً', 'Full amount'), formatSAR(remaining, lang), L('يتأكد الحجز ويكتمل الدفع مرة وحدة', 'Confirms the booking and completes payment at once')],
          ] as const).map(([k, label, amount, hint]) => (
            <button key={k} type="button" role="radio" aria-checked={choice === k} onClick={() => setChoice(k)}
              className={`rounded-xl border px-3 py-2.5 text-start transition ${choice === k ? 'border-[#0868E9] bg-white ring-2 ring-[#0868E9]/20' : 'border-slate-200 bg-white/70 hover:border-slate-300'}`}>
              <span className="flex items-center justify-between gap-2 font-bold text-[#102E70]">{label}<span dir="ltr">{amount}</span></span>
              <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>
            </button>
          ))}
        </div>
      )}

      {due && (
        <>
          {/* Bank details */}
          {p.bank ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
              <p className="text-xs font-bold text-slate-500">{byOrganizer
                ? L('حوّل إلى حساب الجهة المنظمة واكتب رقم الطلب في وصف التحويل', 'Transfer to the organizer’s account and put the request number in the description')
                : L('حوّل إلى حساب بوث هب واكتب رقم الطلب في وصف التحويل', 'Transfer to the Booth Hub account and put the request number in the description')}</p>
              <p className="mt-1.5 text-slate-700">{p.bank.bank_name} · {p.bank.account_name}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span dir="ltr" className="font-mono text-[13px] font-bold tracking-wide text-[#102E70]">{p.bank.iban.replace(/(.{4})/g, '$1 ').trim()}</span>
                <button type="button" onClick={copyIban} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">
                  {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? L('نُسخ', 'Copied') : L('نسخ الآيبان', 'Copy IBAN')}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">{L('رقم الطلب:', 'Request number:')} <span className="font-mono font-bold text-slate-700">{p.reference}</span></p>
            </div>
          ) : (
            <p className="mt-3 text-slate-600">{byOrganizer ? L('تواصل مع المنظم لبيانات الحساب البنكي.', 'Contact the organizer for the bank details.') : L('بيانات الحساب البنكي تصلك من فريق بوث هب. ', 'The Booth Hub team will send you the bank details. ')}</p>
          )}

          {/* Receipt */}
          {lastRejected?.status === 'rejected' && !waiting && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-red-700">
              {L('لم يُقبل الإيصال السابق', 'Your previous receipt was not accepted')}{lastRejected.note ? `: ${lastRejected.note}` : ''}
            </p>
          )}
          {waiting && (
            <p className="mt-3 rounded-lg bg-white px-3 py-2 text-slate-600">
              {L('إيصالك قيد المراجعة. لو أرسلت الإيصال الخطأ ارفع الصحيح وسيحل محله.', 'Your receipt is under review. If you sent the wrong one, upload the right one and it will replace it.')}
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
            <DocumentField
              key={fieldKey}
              name="receipt"
              label={due === 'deposit' ? L('إيصال تحويل العربون', 'Deposit transfer receipt') : due === 'full' ? L('إيصال تحويل المبلغ كاملاً', 'Full amount transfer receipt') : L('إيصال تحويل باقي المبلغ', 'Remaining amount transfer receipt')}
              hint={L('PDF أو صورة، حتى 10 ميجابايت', 'PDF or image, up to 10 MB')}
              onChange={setFile}
            />
            <button
              type="button"
              onClick={send}
              disabled={!file || pending}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending && <Loader2 size={16} className="animate-spin" />}
              {waiting ? L('استبدل الإيصال', 'Replace receipt') : L('أرسل الإيصال', 'Send receipt')}
            </button>
          </div>
        </>
      )}

      {message && (
        <p role="status" className={`mt-2 text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>
      )}

      {/* History */}
      {p.payments.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-2.5">
          {p.payments.map(x => {
            const st = PAYMENT_STATUS[x.status]
            return (
              <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">{tr(lang, ...KIND_LABEL[x.kind])}</span>
                <span>{formatSAR(x.amount, lang)}</span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${st[2]}`}>{tr(lang, st[0], st[1])}</span>
                <span>{formatDate(x.created_at, lang)}</span>
                {x.has_receipt && (
                  <button type="button" onClick={() => openReceipt(x.id)} className="inline-flex h-8 items-center gap-1 rounded-lg px-1.5 font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">
                    <FileText size={13} />{L('الإيصال', 'Receipt')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
