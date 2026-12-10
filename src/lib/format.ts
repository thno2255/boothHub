/** Shared display formats, so dates, money and statuses read the same on every page. */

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

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T12:00:00+03:00` : value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormatter.format(date)
}

export function formatSAR(amount?: number | string | null): string {
  const n = Number(amount || 0)
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ريال`
}

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'blue'

export const BOOKING_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'قيد المراجعة', tone: 'amber' },
  confirmed: { label: 'مؤكد', tone: 'green' },
  rejected: { label: 'مرفوض', tone: 'red' },
  cancelled: { label: 'ملغي', tone: 'slate' },
  expired: { label: 'منتهي', tone: 'slate' },
}

export const EXHIBITION_STATUS: Record<string, { label: string; tone: Tone }> = {
  published: { label: 'منشور', tone: 'green' },
  draft: { label: 'مسودة', tone: 'slate' },
  hidden: { label: 'مخفي', tone: 'amber' },
  cancelled: { label: 'محذوف', tone: 'red' },
  completed: { label: 'منتهي', tone: 'slate' },
}

export const ORGANIZATION_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'بانتظار الاعتماد', tone: 'amber' },
  approved: { label: 'معتمدة', tone: 'green' },
  rejected: { label: 'مرفوضة', tone: 'red' },
  suspended: { label: 'موقوفة', tone: 'red' },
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
  'exhibition.hidden': 'أخفى معرضاً',
  'exhibition.unhidden': 'رفع إخفاء معرض',
  'user.suspended': 'أوقف مستخدماً',
  'user.restored': 'ألغى إيقاف مستخدم',
}

export const REVIEW_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'بانتظار المراجعة', tone: 'blue' },
  approved: { label: 'معتمد', tone: 'green' },
  rejected: { label: 'لم يُعتمد', tone: 'red' },
}

export const EXHIBITOR_DOC_TYPE: Record<string, string> = {
  commercial_register: 'سجل تجاري',
  freelance: 'وثيقة عمل حر',
  productive_family: 'شهادة أسر منتجة',
}
