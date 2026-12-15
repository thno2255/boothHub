import Link from 'next/link'
import { FileText } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { one } from '@/lib/admin'
import { BOOKING_STATUS, EXHIBITOR_DOC_TYPE, EXHIBITOR_DOC_TYPE_EN, PAYMENT_STAGE, formatDateTime, formatSAR, mapLabel, statusLabel } from '@/lib/format'
import { tr, type Lang } from '@/lib/i18n'
import { EmptyState, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'

type One<T> = T | T[] | null

export type AdminBooking = {
  id: string; booking_reference: string; status: string; total_amount: number; created_at: string
  organization_name: string | null; contact_name: string; contact_phone: string
  exhibitor_id: string; exhibition_id: string
  exhibitor_doc_type: string | null; exhibitor_doc_file: string | null; tax_cert_file: string | null
  payment_stage: string | null; amount_paid: number | null; decision_note: string | null
  exhibitions: One<{ title: string; booking_management: string }>
  booths: One<{ booth_number: string }>
  profiles: One<{ full_name: string | null; email: string | null }>
}

const SELECT = 'id, booking_reference, status, total_amount, created_at, organization_name, contact_name, contact_phone, exhibitor_id, exhibition_id, exhibitor_doc_type, exhibitor_doc_file, tax_cert_file, payment_stage, amount_paid, decision_note, exhibitions(title, booking_management), booths(booth_number), profiles(full_name, email)'

/** Bookings of one exhibitor or one exhibition, with short-lived links to their documents. */
export async function loadAdminBookings(
  supabase: SupabaseClient,
  filter: { exhibitorId?: string; exhibitionId?: string },
  limit = 300
): Promise<{ rows: AdminBooking[]; urls: Map<string, string> }> {
  let query = supabase.from('bookings').select(SELECT).order('created_at', { ascending: false }).limit(limit)
  if (filter.exhibitorId) query = query.eq('exhibitor_id', filter.exhibitorId)
  if (filter.exhibitionId) query = query.eq('exhibition_id', filter.exhibitionId)
  const { data } = await query
  const rows = (data || []) as unknown as AdminBooking[]

  // The bucket is private; platform staff read through their own session (storage policy, migration 013)
  const paths = [...new Set(rows.flatMap(r => [r.exhibitor_doc_file, r.tax_cert_file]).filter((p): p is string => Boolean(p)))]
  const urls = new Map<string, string>()
  if (paths.length) {
    const { data: signed } = await supabase.storage.from('documents').createSignedUrls(paths, 600)
    signed?.forEach((s, i) => { if (s.signedUrl) urls.set(paths[i], s.signedUrl) })
  }
  return { rows, urls }
}

export function AdminBookingList({ rows, urls, lang, show }: {
  rows: AdminBooking[]
  urls: Map<string, string>
  lang: Lang
  /** Which side to show: the exhibition (on a user's page) or the exhibitor (on an exhibition's page) */
  show: 'exhibition' | 'exhibitor'
}) {
  const L = (ar: string, en: string) => tr(lang, ar, en)
  if (!rows.length) return <EmptyState text={L('لا توجد حجوزات.', 'No bookings.')} />

  const doc = (path: string | null, label: string) => {
    if (!path) return null
    const url = urls.get(path)
    return url ? (
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">
        <FileText size={13} />{label}
      </a>
    ) : <span className="text-xs text-red-600">{label}: {L('غير متاح', 'not available')}</span>
  }

  return (
    <TableWrap>
      <table className="w-full min-w-[900px]">
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{L('الرقم', 'Reference')}</th>
            <th className={th}>{show === 'exhibition' ? L('المعرض والبوث', 'Exhibition and booth') : L('العارض', 'Exhibitor')}</th>
            {show === 'exhibitor' && <th className={th}>{L('البوث', 'Booth')}</th>}
            <th className={th}>{L('التواصل', 'Contact')}</th>
            <th className={th}>{L('الوثائق', 'Documents')}</th>
            <th className={th}>{L('المبلغ', 'Amount')}</th>
            <th className={th}>{L('الحالة', 'Status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(b => {
            const s = BOOKING_STATUS[b.status] || BOOKING_STATUS.pending
            const ex = one(b.exhibitions)
            const managed = ex?.booking_management === 'platform'
            const stage = PAYMENT_STAGE[b.payment_stage || 'none'] || PAYMENT_STAGE.none
            const person = one(b.profiles)
            return (
              <tr key={b.id} className="align-top">
                <td className={td}>
                  <p className="font-mono text-xs" dir="ltr">{b.booking_reference}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTime(b.created_at, lang)}</p>
                </td>
                {show === 'exhibition' ? (
                  <td className={td}>
                    <Link href={`/admin/exhibitions/${b.exhibition_id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{ex?.title || '—'}</Link>
                    <p className="text-xs text-slate-500">{L('بوث', 'Booth')} {one(b.booths)?.booth_number || '—'}{managed && <> · <span className="font-bold text-[#0868E9]">{L('يديره فريق بوث هب', 'Managed by Booth Hub')}</span></>}</p>
                  </td>
                ) : (
                  <>
                    <td className={td}>
                      <Link href={`/admin/users/${b.exhibitor_id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{b.organization_name || b.contact_name}</Link>
                      {person?.full_name && person.full_name !== b.contact_name && <p className="text-xs text-slate-500">{L('الحساب:', 'Account:')} {person.full_name}</p>}
                    </td>
                    <td className={`${td} font-bold`}>{one(b.booths)?.booth_number || '—'}</td>
                  </>
                )}
                <td className={td}>
                  <p>{b.contact_name}</p>
                  <p className="text-xs text-slate-500"><a href={`tel:${b.contact_phone}`} dir="ltr" className="hover:text-[#0868E9]">{b.contact_phone}</a></p>
                  {person?.email && <p className="text-xs text-slate-500"><a href={`mailto:${person.email}`} dir="ltr" className="hover:text-[#0868E9]">{person.email}</a></p>}
                </td>
                <td className={td}>
                  {b.exhibitor_doc_type && <p className="text-xs text-slate-500">{mapLabel(EXHIBITOR_DOC_TYPE, EXHIBITOR_DOC_TYPE_EN, b.exhibitor_doc_type, lang)}</p>}
                  <div className="flex flex-wrap gap-1">
                    {doc(b.exhibitor_doc_file, L('الوثيقة', 'Document'))}
                    {doc(b.tax_cert_file, L('الشهادة الضريبية', 'Tax certificate'))}
                  </div>
                  {!b.exhibitor_doc_file && !b.tax_cert_file && <span className="text-xs text-slate-400">—</span>}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <p>{formatSAR(b.total_amount, lang)}</p>
                  {managed && (b.amount_paid || 0) > 0 && <p className="text-xs text-emerald-700">{L('المدفوع', 'Paid')} {formatSAR(b.amount_paid, lang)}</p>}
                </td>
                <td className={td}>
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
                    {managed && b.payment_stage && b.payment_stage !== 'none' && <StatusBadge label={statusLabel(stage, lang)} tone={stage.tone} />}
                    {b.decision_note && <span className="max-w-[200px] text-[11px] text-slate-500">{b.decision_note}</span>}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </TableWrap>
  )
}
