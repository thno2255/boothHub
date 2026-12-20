import { BOOKING_STATUS, EXHIBITOR_DOC_TYPE, EXHIBITOR_DOC_TYPE_EN, PAYMENT_STAGE, compareBoothNumbers } from '@/lib/format'
import type { Lang } from '@/lib/i18n'
import type { Cell } from '@/lib/xlsx'

type One<T> = T | T[] | null | undefined
const one = <T,>(v: One<T>): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null)

export type ExportBooking = {
  booking_reference: string
  status: string
  payment_stage: string | null
  total_amount: number | string | null
  amount_paid: number | string | null
  deposit_amount: number | string | null
  balance_due_date: string | null
  created_at: string
  organization_name: string | null
  contact_name: string | null
  contact_phone: string | null
  exhibitor_doc_type: string | null
  exhibitions: One<{ title: string | null; booking_management: string | null }>
  booths: One<{ booth_number: string | null }>
  profiles?: One<{ full_name: string | null; email: string | null }>
}

const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? 0 : Number(v) || 0)
const day = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(iso)) : ''

/**
 * The booker table for Excel: one row per booking with its reference, sorted by exhibition then booth.
 * `withEmail` adds the account email (the Booth Hub team can read it; organizers can't).
 */
export function bookingSheet(rows: ExportBooking[], lang: Lang, withEmail: boolean): { header: string[]; cells: Cell[][] } {
  const L = (ar: string, en: string) => (lang === 'en' ? en : ar)
  const header = [
    L('رقم الطلب', 'Reference'),
    L('المعرض', 'Exhibition'),
    L('البوث', 'Booth'),
    L('اسم النشاط', 'Business name'),
    L('اسم المسؤول', 'Contact name'),
    L('الجوال', 'Mobile'),
    ...(withEmail ? [L('البريد', 'Email')] : []),
    L('نوع الوثيقة', 'Document type'),
    L('حالة الحجز', 'Booking status'),
    L('حالة الدفع', 'Payment status'),
    L('الإجمالي (ريال)', 'Total (SAR)'),
    L('المدفوع (ريال)', 'Paid (SAR)'),
    L('المتبقي (ريال)', 'Remaining (SAR)'),
    L('العربون (ريال)', 'Deposit (SAR)'),
    L('آخر موعد للباقي', 'Balance due by'),
    L('تاريخ الطلب', 'Requested on'),
    L('إدارة الحجز', 'Managed by'),
  ]
  const sorted = [...rows].sort((a, b) =>
    (one(a.exhibitions)?.title || '').localeCompare(one(b.exhibitions)?.title || '', 'ar') ||
    compareBoothNumbers(one(a.booths)?.booth_number, one(b.booths)?.booth_number) ||
    a.created_at.localeCompare(b.created_at)
  )
  const cells = sorted.map(b => {
    const ex = one(b.exhibitions)
    const managed = ex?.booking_management === 'platform'
    // Payments are tracked on the platform for team-managed bookings and for organizer bookings with a deposit (migration 028)
    const tracked = managed || (b.payment_stage || 'none') !== 'none'
    const status = BOOKING_STATUS[b.status]
    const stage = tracked ? PAYMENT_STAGE[b.payment_stage || 'none'] : null
    const total = num(b.total_amount)
    const paid = num(b.amount_paid)
    return [
      b.booking_reference,
      ex?.title || '',
      one(b.booths)?.booth_number || '',
      b.organization_name || '',
      b.contact_name || '',
      b.contact_phone || '',
      ...(withEmail ? [one(b.profiles)?.email || ''] : []),
      b.exhibitor_doc_type ? (lang === 'en' ? EXHIBITOR_DOC_TYPE_EN : EXHIBITOR_DOC_TYPE)[b.exhibitor_doc_type] || b.exhibitor_doc_type : '',
      status ? L(status.label, status.en) : b.status,
      stage ? L(stage.label, stage.en) : L('مع المنظم', 'With the organizer'),
      total,
      tracked ? paid : null,
      tracked ? Math.max(total - paid, 0) : null,
      tracked ? num(b.deposit_amount) || null : null,
      tracked ? b.balance_due_date || '' : '',
      day(b.created_at),
      managed ? L('فريق بوث هب', 'Booth Hub team') : L('المنظم', 'Organizer'),
    ] as Cell[]
  })
  return { header, cells }
}
