'use server'

import { isValidSaudiIban } from '@/lib/iban'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requirePlatformAdmin } from '@/lib/admin'
import { emailPaymentEvent } from '@/lib/email'
import { getLang } from '@/lib/lang-server'
import { tr, type Lang } from '@/lib/i18n'

/**
 * Deposit and balance payments for bookings the Booth Hub team manages.
 * Every change goes through a database function that checks who is asking and what stage
 * the booking is in; these actions only translate errors and refresh pages.
 */

export type PaymentResult = { ok: true; stage?: string } | { ok: false; error: string }
export type PaymentKind = 'deposit' | 'balance' | 'full'

export type BankAccount = { bank_name: string; account_name: string; iban: string }

export type BookingPayment = {
  id: string
  booking_id: string
  kind: PaymentKind
  amount: number
  status: 'submitted' | 'verified' | 'rejected'
  note: string | null
  has_receipt: boolean
  created_at: string
  reviewed_at: string | null
}

function paymentError(message: string | undefined, lang: Lang): string {
  const m = message || ''
  const known: [string, string, string][] = [
    ['not allowed', 'ليست لديك صلاحية لهذا الإجراء', "You don't have permission to do this"],
    ['PAYMENT_TERMS', 'شروط الدفع يحددها فريق بوث هب', 'Payment terms are set by the Booth Hub team'],
    ['not managed by the platform', 'هذا المعرض يدير حجوزاته المنظم', 'The organizer manages bookings for this exhibition'],
    ['already handled', 'سبق الرد على هذا الطلب', 'This request was already handled'],
    ['already reviewed', 'سبقت مراجعة هذا الإيصال', 'This receipt was already reviewed'],
    ['booking is not active', 'الحجز لم يعد قائماً', 'The booking is no longer active'],
    ['confirm after the deposit', 'لا يتأكد الحجز إلا بعد استلام العربون أو المبلغ كاملاً', 'The booking is confirmed only after the deposit or full payment arrives'],
    ['no deposit is due', 'لا يوجد عربون مطلوب على هذا الحجز الآن', 'No deposit is due on this booking right now'],
    ['no balance is due', 'لا يوجد مبلغ متبقٍّ مطلوب الآن', 'No remaining amount is due right now'],
    ['nothing of this kind is due', 'لا توجد دفعة من هذا النوع مطلوبة الآن', 'No payment of this kind is due right now'],
    ['receipt not uploaded', 'ارفع الإيصال أولاً ثم أرسله', 'Upload the receipt first, then send it'],
    ['receipt not found', 'الإيصال غير موجود', 'Receipt not found'],
    ['booking not found', 'الحجز غير موجود', 'Booking not found'],
    ['exhibition not found', 'المعرض غير موجود', 'Exhibition not found'],
    ['write the reason', 'اكتب سبب رفض الإيصال ليعرف العارض وش يصحح', 'Write why the receipt was rejected so the exhibitor knows what to fix'],
    ['exhibitions_payment_terms_check', 'نسبة العربون بين 1 و100، ومهلة العربون من يوم إلى 14 يوماً، وموعد الباقي من 0 إلى 60 يوماً قبل المعرض', 'Deposit 1–100%, deposit window 1–14 days, balance due 0–60 days before the exhibition'],
    ['platform_bank_account_iban_check', 'الآيبان غير صحيح. يبدأ بـ SA ويتبعه 22 رقماً، راجع الأرقام من كشف الحساب.', 'That IBAN isn’t valid. It’s SA followed by 22 digits; check the digits against your bank statement.'],
    ['platform_bank_account', 'تحقق من اسم البنك واسم الحساب', 'Check the bank name and account name'],
    ['receipt changed', 'العارض غيّر الإيصال للتو. افتح التفاصيل وراجع الإيصال الجديد.', 'The exhibitor just replaced the receipt. Open the details and check the new one.'],
    ['organizer bank account missing', 'المنظم لم يضف حسابه البنكي بعد', 'The organizer hasn’t added their bank account yet'],
  ]
  const hit = known.find(([key]) => m.includes(key))
  return hit ? tr(lang, hit[1], hit[2]) : tr(lang, 'تعذّر تنفيذ الإجراء، حاول مرة ثانية', "Couldn't complete the action. Please try again.")
}

function refreshBookingPages() {
  revalidatePath('/admin', 'layout')
  revalidatePath('/dashboard/exhibitor')
  revalidatePath('/dashboard/organizer')
}

// ── Exhibitor ────────────────────────────────────────────────────────────────

export type ExhibitionPaymentDetails = {
  managedBy: 'platform' | 'organizer'
  depositPercent: number
  bank: BankAccount | null
}

/**
 * Where the exhibitor pays for a booking in this exhibition: the organizer's account and deposit
 * percentage, or the Booth Hub account for exhibitions the team manages. Null when not allowed.
 */
export async function getExhibitionPaymentDetails(exhibitionId: string): Promise<ExhibitionPaymentDetails | null> {
  const supabase = await createClient()
  const { data } = await supabase.rpc('exhibition_payment_details', { p_exhibition: exhibitionId })
  const d = data as { managed_by?: string; deposit_percent?: number; bank_name?: string | null; account_name?: string | null; iban?: string | null } | null
  if (!d?.managed_by) return null
  if (d.managed_by === 'platform') {
    const { data: bank } = await supabase.from('platform_bank_account').select('bank_name, account_name, iban').maybeSingle()
    return { managedBy: 'platform', depositPercent: 0, bank: (bank as BankAccount | null) || null }
  }
  return {
    managedBy: 'organizer',
    depositPercent: Number(d.deposit_percent) || 0,
    bank: d.iban && d.bank_name && d.account_name ? { bank_name: d.bank_name, account_name: d.account_name, iban: d.iban } : null,
  }
}

/**
 * Bank accounts and payment history for the exhibitor's bookings: the Booth Hub account for
 * team-managed exhibitions, and each organizer's account (by exhibition) for the rest.
 */
export async function getMyPaymentInfo(bookingIds: string[], organizerExhibitionIds: string[] = []): Promise<{ bank: BankAccount | null; organizerBanks: Record<string, BankAccount | null>; payments: BookingPayment[] }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !bookingIds.length) return { bank: null, organizerBanks: {}, payments: [] }
  const exIds = [...new Set(organizerExhibitionIds)].slice(0, 50)
  const [{ data: bank }, { data: rows }, details] = await Promise.all([
    supabase.from('platform_bank_account').select('bank_name, account_name, iban').maybeSingle(),
    supabase
      .from('booking_payments')
      .select('id, booking_id, kind, amount, status, note, receipt_file, created_at, reviewed_at')
      .in('booking_id', bookingIds.slice(0, 200))
      .order('created_at', { ascending: false }),
    Promise.all(exIds.map(id => getExhibitionPaymentDetails(id))),
  ])
  return {
    bank: (bank as BankAccount | null) || null,
    organizerBanks: Object.fromEntries(exIds.map((id, i) => [id, details[i]?.bank ?? null])),
    payments: (rows || []).map(r => ({
      id: r.id,
      booking_id: r.booking_id,
      kind: r.kind as PaymentKind,
      amount: Number(r.amount) || 0,
      status: r.status as BookingPayment['status'],
      note: r.note,
      has_receipt: Boolean(r.receipt_file),
      created_at: r.created_at,
      reviewed_at: r.reviewed_at,
    })),
  }
}

export async function submitBookingPayment(bookingId: string, kind: PaymentKind, filePath: string): Promise<PaymentResult> {
  const lang = await getLang()
  if (!filePath) return { ok: false, error: paymentError('receipt not uploaded', lang) }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: tr(lang, 'سجّل دخولك أولاً', 'Please sign in first') }

  const { error } = await supabase.rpc('submit_booking_payment', { p_booking: bookingId, p_kind: kind, p_file: filePath })
  if (error) return { ok: false, error: paymentError(error.message, lang) }

  refreshBookingPages()
  after(() => emailPaymentEvent(bookingId, 'receipt_submitted'))
  return { ok: true }
}

/** Short-lived link to a receipt. Storage policies let only its uploader and platform admins read it. */
export async function getPaymentReceiptUrl(paymentId: string): Promise<{ url?: string; error?: string }> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data } = await supabase.from('booking_payments').select('receipt_file').eq('id', paymentId).maybeSingle()
  if (!data?.receipt_file) return { error: tr(lang, 'لا يوجد إيصال مرفق', 'No receipt attached.') }
  const { data: signed, error } = await supabase.storage.from('documents').createSignedUrl(data.receipt_file, 300)
  if (error || !signed?.signedUrl) return { error: tr(lang, 'لا يمكنك فتح هذا الملف', 'You can’t open this file.') }
  return { url: signed.signedUrl }
}

// ── Organizer (exhibitions they manage) ──────────────────────────────────────

/** Receipts of one booking, for the organizer's booking details. Row access is checked by RLS. */
export async function getBookingPayments(bookingId: string): Promise<BookingPayment[]> {
  const supabase = await createClient()
  const { data: rows } = await supabase
    .from('booking_payments')
    .select('id, booking_id, kind, amount, status, note, receipt_file, created_at, reviewed_at')
    .eq('booking_id', bookingId)
    .order('created_at', { ascending: false })
  return (rows || []).map(r => ({
    id: r.id,
    booking_id: r.booking_id,
    kind: r.kind as PaymentKind,
    amount: Number(r.amount) || 0,
    status: r.status as BookingPayment['status'],
    note: r.note,
    has_receipt: Boolean(r.receipt_file),
    created_at: r.created_at,
    reviewed_at: r.reviewed_at,
  }))
}

/**
 * The organizer accepts a receipt (accepting the deposit confirms the booking) or rejects it with a reason.
 * expectedAmount: the amount the organizer saw; if the exhibitor replaced the receipt meanwhile, nothing is accepted.
 */
export async function organizerReviewPayment(paymentId: string, approve: boolean, note?: string, expectedAmount?: number): Promise<PaymentResult> {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: tr(lang, 'سجّل دخولك أولاً', 'Please sign in first') }
  const { data: payment } = await supabase.from('booking_payments').select('booking_id').eq('id', paymentId).maybeSingle()
  const { data: stage, error } = await supabase.rpc('organizer_review_booking_payment', {
    p_payment: paymentId, p_approve: approve, p_note: note?.trim() || null, p_expected_amount: expectedAmount ?? null,
  })
  if (error) return { ok: false, error: paymentError(error.message, lang) }
  refreshBookingPages()
  if (payment?.booking_id) {
    const bookingId = payment.booking_id as string
    after(() => emailPaymentEvent(bookingId, approve ? 'payment_verified' : 'payment_rejected', note?.trim() || null))
  }
  return { ok: true, stage: typeof stage === 'string' ? stage : undefined }
}

// ── Booth Hub team ───────────────────────────────────────────────────────────

export async function acceptManagedBooking(bookingId: string): Promise<PaymentResult> {
  const { supabase } = await requirePlatformAdmin()
  const lang = await getLang()
  const { error } = await supabase.rpc('admin_accept_managed_booking', { p_booking: bookingId })
  if (error) return { ok: false, error: paymentError(error.message, lang) }

  refreshBookingPages()
  after(() => emailPaymentEvent(bookingId, 'accepted'))
  return { ok: true }
}

export async function reviewBookingPayment(paymentId: string, approve: boolean, note?: string): Promise<PaymentResult> {
  const { supabase } = await requirePlatformAdmin()
  const lang = await getLang()
  const { data: payment } = await supabase.from('booking_payments').select('booking_id').eq('id', paymentId).maybeSingle()
  const { error } = await supabase.rpc('admin_review_booking_payment', {
    p_payment: paymentId,
    p_approve: approve,
    p_note: note?.trim() || null,
  })
  if (error) return { ok: false, error: paymentError(error.message, lang) }

  refreshBookingPages()
  if (payment?.booking_id) {
    after(() => emailPaymentEvent(payment.booking_id, approve ? 'payment_verified' : 'payment_rejected', note?.trim() || null))
  }
  return { ok: true }
}

/** Records a transfer the team received without a receipt on the site (e.g. sent by WhatsApp). */
export async function recordBookingPayment(bookingId: string, kind: PaymentKind, note?: string): Promise<PaymentResult> {
  const { supabase } = await requirePlatformAdmin()
  const lang = await getLang()
  const { error } = await supabase.rpc('admin_record_booking_payment', {
    p_booking: bookingId,
    p_kind: kind,
    p_note: note?.trim() || null,
  })
  if (error) return { ok: false, error: paymentError(error.message, lang) }

  refreshBookingPages()
  after(() => emailPaymentEvent(bookingId, 'payment_verified'))
  return { ok: true }
}

export async function setPaymentTerms(
  exhibitionId: string,
  depositPercent: number,
  depositDueDays: number,
  balanceDueDays: number
): Promise<PaymentResult> {
  const { supabase } = await requirePlatformAdmin()
  const lang = await getLang()
  const ok = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max
  if (!ok(depositPercent, 1, 100) || !ok(depositDueDays, 1, 14) || !ok(balanceDueDays, 0, 60)) {
    return { ok: false, error: paymentError('exhibitions_payment_terms_check', lang) }
  }
  const { error } = await supabase.rpc('admin_set_payment_terms', {
    p_exhibition: exhibitionId,
    p_deposit_percent: Math.round(depositPercent * 100) / 100,
    p_deposit_due_days: Math.round(depositDueDays),
    p_balance_due_days: Math.round(balanceDueDays),
  })
  if (error) return { ok: false, error: paymentError(error.message, lang) }
  revalidatePath(`/admin/exhibitions/${exhibitionId}`)
  return { ok: true }
}

export async function setBankAccount(bankName: string, accountName: string, iban: string): Promise<PaymentResult> {
  const { supabase } = await requirePlatformAdmin()
  const lang = await getLang()
  const cleanIban = iban.replace(/\s/g, '').toUpperCase()
  if (!isValidSaudiIban(cleanIban)) return { ok: false, error: paymentError('platform_bank_account_iban_check', lang) }
  if (bankName.trim().length < 2 || accountName.trim().length < 2) return { ok: false, error: paymentError('platform_bank_account', lang) }
  const { error } = await supabase.rpc('admin_set_bank_account', {
    p_bank_name: bankName.trim(),
    p_account_name: accountName.trim(),
    p_iban: cleanIban,
  })
  if (error) return { ok: false, error: paymentError(error.message, lang) }
  revalidatePath('/admin', 'layout')
  return { ok: true }
}
