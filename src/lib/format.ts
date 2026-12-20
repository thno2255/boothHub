/** Shared display formats, so dates, money and statuses read the same on every page. Pass lang for English. */
import type { Lang } from '@/lib/i18n'

const dateFormatter = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Riyadh',
})

const dateTimeFormatter = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Riyadh',
})

const dateFormatterEn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' })
const dateTimeFormatterEn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' })

export function formatDate(value?: string | null, lang: Lang = 'ar'): string {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T12:00:00+03:00` : value)
  return Number.isNaN(date.getTime()) ? '—' : (lang === 'en' ? dateFormatterEn : dateFormatter).format(date)
}

export function formatDateTime(value?: string | null, lang: Lang = 'ar'): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : (lang === 'en' ? dateTimeFormatterEn : dateTimeFormatter).format(date)
}

export function formatSAR(amount?: number | string | null, lang: Lang = 'ar'): string {
  const n = Number(amount || 0)
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${lang === 'en' ? 'SAR' : 'ريال'}`
}

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'blue'

export const BOOKING_STATUS: Record<string, { label: string; en: string; tone: Tone }> = {
  pending: { label: 'قيد المراجعة', en: 'Under review', tone: 'amber' },
  confirmed: { label: 'مؤكد', en: 'Confirmed', tone: 'green' },
  rejected: { label: 'مرفوض', en: 'Rejected', tone: 'red' },
  cancelled: { label: 'ملغي', en: 'Cancelled', tone: 'slate' },
  expired: { label: 'منتهي', en: 'Expired', tone: 'slate' },
}

export const EXHIBITION_STATUS: Record<string, { label: string; en: string; tone: Tone }> = {
  published: { label: 'منشور', en: 'Published', tone: 'green' },
  draft: { label: 'مسودة', en: 'Draft', tone: 'slate' },
  hidden: { label: 'مخفي', en: 'Hidden', tone: 'amber' },
  cancelled: { label: 'محذوف', en: 'Deleted', tone: 'red' },
  completed: { label: 'منتهي', en: 'Ended', tone: 'slate' },
}

export const ORGANIZATION_STATUS: Record<string, { label: string; en: string; tone: Tone }> = {
  pending: { label: 'بانتظار الاعتماد', en: 'Awaiting approval', tone: 'amber' },
  approved: { label: 'معتمدة', en: 'Approved', tone: 'green' },
  rejected: { label: 'مرفوضة', en: 'Rejected', tone: 'red' },
  suspended: { label: 'موقوفة', en: 'Suspended', tone: 'red' },
}

export const ACCOUNT_TYPE: Record<string, string> = {
  exhibitor: 'عارض',
  organizer: 'منظم',
}

export const TONE_CLASSES: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/15',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/15',
  blue: 'bg-blue-50 text-[#0868E9] ring-[#0868E9]/15',
}

export const AUDIT_ACTION: Record<string, string> = {
  'organization.approved': 'اعتمد جهة',
  'organization.rejected': 'رفض جهة',
  'organization.suspended': 'أوقف جهة',
  'organization.pending': 'أعاد جهة للمراجعة',
  'exhibition.approved': 'اعتمد معرضاً',
  'exhibition.rejected': 'لم يعتمد معرضاً',
  'exhibition.cancelled': 'ألغى معرضاً',
  'exhibition.hidden': 'أخفى معرضاً',
  'exhibition.unhidden': 'رفع إخفاء معرض',
  'user.suspended': 'أوقف مستخدماً',
  'user.restored': 'ألغى إيقاف مستخدم',
  'booking.accepted': 'قبل طلب حجز وطلب العربون',
  'payment.verified': 'قبل إيصال دفع',
  'payment.rejected': 'رفض إيصال دفع',
  'payment.recorded': 'سجّل دفعة مستلمة',
  'exhibition.payment_terms': 'عدّل شروط الدفع لمعرض',
  'platform.bank_account': 'عدّل حساب التحويل',
  'organization.bank_account': 'عدّلت الجهة حسابها البنكي',
  'team.added': 'أضاف موظفاً للفريق',
  'team.updated': 'عدّل صلاحيات موظف',
  'team.removed': 'أزال موظفاً من الفريق',
}

/** Payment progress of a booking the Booth Hub team manages */
export const PAYMENT_STAGE: Record<string, { label: string; en: string; tone: Tone }> = {
  none: { label: 'لم يُقبل بعد', en: 'Not accepted yet', tone: 'slate' },
  awaiting_deposit: { label: 'بانتظار العربون', en: 'Awaiting deposit', tone: 'amber' },
  deposit_paid: { label: 'دُفع العربون', en: 'Deposit paid', tone: 'blue' },
  paid_in_full: { label: 'مدفوع بالكامل', en: 'Paid in full', tone: 'green' },
}

export const REVIEW_STATUS: Record<string, { label: string; en: string; tone: Tone }> = {
  pending: { label: 'بانتظار المراجعة', en: 'Awaiting review', tone: 'blue' },
  approved: { label: 'معتمد', en: 'Approved', tone: 'green' },
  rejected: { label: 'لم يُعتمد', en: 'Not approved', tone: 'red' },
}

export const EXHIBITOR_DOC_TYPE: Record<string, string> = {
  commercial_register: 'سجل تجاري',
  freelance: 'وثيقة عمل حر',
  productive_family: 'شهادة أسر منتجة',
}

export const ACCOUNT_TYPE_EN: Record<string, string> = { exhibitor: 'Exhibitor', organizer: 'Organizer' }

export const AUDIT_ACTION_EN: Record<string, string> = {
  'organization.approved': 'Approved an organization',
  'organization.rejected': 'Rejected an organization',
  'organization.suspended': 'Suspended an organization',
  'organization.pending': 'Returned an organization to review',
  'exhibition.approved': 'Approved an exhibition',
  'exhibition.rejected': 'Rejected an exhibition',
  'exhibition.cancelled': 'Cancelled an exhibition',
  'exhibition.hidden': 'Hid an exhibition',
  'exhibition.unhidden': 'Unhid an exhibition',
  'user.suspended': 'Suspended a user',
  'user.restored': 'Restored a user',
  'booking.accepted': 'Accepted a booking and asked for the deposit',
  'payment.verified': 'Accepted a payment receipt',
  'payment.rejected': 'Rejected a payment receipt',
  'payment.recorded': 'Recorded a received payment',
  'exhibition.payment_terms': 'Changed payment terms of an exhibition',
  'platform.bank_account': 'Changed the transfer account',
  'organization.bank_account': 'Organization changed its bank account',
  'team.added': 'Added a team member',
  'team.updated': "Changed a team member's access",
  'team.removed': 'Removed a team member',
}

export const EXHIBITOR_DOC_TYPE_EN: Record<string, string> = {
  commercial_register: 'Commercial registration',
  freelance: 'Freelance document',
  productive_family: 'Productive family certificate',
}

/** Label of a status entry ({ label, en }) in the page language. */
export const statusLabel = (entry: { label: string; en: string } | undefined, lang: Lang, fallback = '') =>
  entry ? (lang === 'en' ? entry.en : entry.label) : fallback

/** Label from a pair of plain maps (e.g. ACCOUNT_TYPE / ACCOUNT_TYPE_EN). */
export const mapLabel = (ar: Record<string, string>, en: Record<string, string>, key: string, lang: Lang) =>
  (lang === 'en' ? en[key] : ar[key]) || key

const boothCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
/** Booth numbers in the order people expect: A1, A2 … A10, A11 (not A1, A11, A2). */
export function compareBoothNumbers(a?: string | null, b?: string | null): number {
  return boothCollator.compare((a || '').trim(), (b || '').trim())
}

/** Booth Hub team titles (migration 024). `permissions` mirrors staff_permissions() in the database. */
export const STAFF_ROLE: Record<string, { label: string; en: string; hint: string; hintEn: string; permissions: string[] }> = {
  owner: { label: 'مالك المنصة', en: 'Platform owner', hint: 'كل الصلاحيات، ويضيف الموظفين ويعدّل صلاحياتهم', hintEn: 'Everything, including adding staff and changing their access', permissions: ['organizations', 'exhibitions', 'bookings', 'payments', 'users', 'messages'] },
  manager: { label: 'مدير عام', en: 'General manager', hint: 'كل الصلاحيات ما عدا إدارة الفريق', hintEn: 'Everything except managing the team', permissions: ['organizations', 'exhibitions', 'bookings', 'payments', 'users', 'messages'] },
  bookings: { label: 'مسؤول الحجوزات والمدفوعات', en: 'Bookings and payments', hint: 'قبول الطلبات والإيصالات والدفعات وحساب التحويل', hintEn: 'Requests, receipts, payments and the transfer account', permissions: ['bookings', 'payments'] },
  reviewer: { label: 'مراجع الجهات والمعارض', en: 'Organizations and exhibitions reviewer', hint: 'اعتماد الجهات والمعارض وإخفاؤها', hintEn: 'Approving and hiding organizations and exhibitions', permissions: ['organizations', 'exhibitions'] },
  support: { label: 'دعم فني', en: 'Technical support', hint: 'يطّلع على كل شيء ويرد على رسائل التواصل', hintEn: 'Sees everything and handles contact messages', permissions: ['messages'] },
}

export const ADMIN_PERMISSION: Record<string, { label: string; en: string }> = {
  organizations: { label: 'الجهات المنظمة: اعتماد ورفض وإيقاف', en: 'Organizations: approve, reject, suspend' },
  exhibitions: { label: 'المعارض: اعتماد وإخفاء وحذف', en: 'Exhibitions: approve, hide, delete' },
  bookings: { label: 'حجوزات معارض الفريق: قبول ورفض وإلغاء', en: 'Team-run bookings: accept, reject, cancel' },
  payments: { label: 'المدفوعات: الإيصالات وتسجيل الدفعات وشروط الدفع وحساب التحويل', en: 'Payments: receipts, recording, terms, transfer account' },
  users: { label: 'المستخدمون: إيقاف الحسابات', en: 'Users: suspend accounts' },
  messages: { label: 'رسائل التواصل', en: 'Contact messages' },
}
