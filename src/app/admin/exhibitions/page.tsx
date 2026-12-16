import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { countOf, ilikeTerm, readListParams, requirePlatformAdmin, type ExhibitionRow, getAdminAccess } from '@/lib/admin'
import { EXHIBITION_STATUS, REVIEW_STATUS, formatDate, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { localePath, tr } from '@/lib/i18n'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'
import { ExhibitionActions } from '@/components/admin/AdminActions'
import { cityLabel } from '@/lib/saudi-regions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminExhibitions({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const p = await readListParams(searchParams)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  let query = supabase
    .from('exhibitions')
    .select('id, title, city, venue, start_date, end_date, status, review_status, admin_hidden, admin_hidden_reason, organizer_name, booking_management, booths(count), bookings(count)', { count: 'exact' })
    .order('start_date', { ascending: false })
    .range(p.from, p.to)
  if (p.status === 'review') query = query.eq('review_status', 'pending').neq('status', 'cancelled')
  else if (p.status === 'admin_hidden') query = query.eq('admin_hidden', true)
  else if (p.status === 'managed') query = query.eq('booking_management', 'platform').neq('status', 'cancelled')
  else if (p.status) query = query.eq('status', p.status)
  else query = query.neq('status', 'cancelled')
  if (p.q) query = query.or(`title.ilike.${ilikeTerm(p.q)},city.ilike.${ilikeTerm(p.q)},organizer_name.ilike.${ilikeTerm(p.q)}`)

  const { data: rows, count } = await query

  return (
    <>
      <PageHeader title={L('المعارض', 'Exhibitions')} description={L('المعرض الذي تخفيه لا يستطيع منظمه إعادة نشره حتى ترفع الإخفاء.', 'When you hide an exhibition, its organizer cannot republish it until you unhide it.')}>
        <SearchBox placeholder={L('ابحث بالاسم أو المدينة أو الجهة', 'Search by name, city or organization')} q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/exhibitions" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: L('الكل', 'All') },
        { value: 'managed', label: L('يديره فريق بوث هب', 'Managed by Booth Hub') },
        { value: 'review', label: L('بانتظار المراجعة', 'Awaiting review') },
        { value: 'published', label: L('منشور', 'Published') },
        { value: 'draft', label: L('مسودة', 'Draft') },
        { value: 'hidden', label: L('مخفي', 'Hidden') },
        { value: 'admin_hidden', label: L('مخفي من الإدارة', 'Hidden by admin') },
        { value: 'cancelled', label: L('محذوف', 'Deleted') },
      ]} />

      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[860px]">
              <thead className="bg-slate-50">
                <tr><th className={th}>{L('المعرض', 'Exhibition')}</th><th className={th}>{L('الجهة', 'Organization')}</th><th className={th}>{L('التاريخ', 'Dates')}</th><th className={th}>{L('البوثات / الحجوزات', 'Booths / bookings')}</th><th className={th}>{L('الحالة', 'Status')}</th><th className={th}></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as unknown as ExhibitionRow[]).map(e => {
                  const s = EXHIBITION_STATUS[e.status] || EXHIBITION_STATUS.draft
                  return (
                    <tr key={e.id} className="align-top">
                      <td className={td}>
                        <Link href={`/admin/exhibitions/${e.id}`} className="font-bold text-[#102E70] hover:text-[#0868E9]">{e.title}</Link>
                        <p className="text-xs text-slate-500">{cityLabel(e.city, lang)} · {e.venue}</p>
                        {e.booking_management === 'platform' && <p className="mt-1"><StatusBadge label={L('يديره فريق بوث هب', 'Managed by Booth Hub')} tone="blue" /></p>}
                      </td>
                      <td className={td}>{e.organizer_name || '—'}</td>
                      <td className={`${td} whitespace-nowrap text-xs`}>{formatDate(e.start_date, lang)}<br />{L('إلى', 'to')} {formatDate(e.end_date, lang)}</td>
                      <td className={td}>{countOf(e.booths)} / {countOf(e.bookings)}</td>
                      <td className={td}>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
                          {e.review_status && e.review_status !== 'approved' && <StatusBadge label={statusLabel(REVIEW_STATUS[e.review_status] || REVIEW_STATUS.pending, lang)} tone={(REVIEW_STATUS[e.review_status] || REVIEW_STATUS.pending).tone} />}
                          {e.admin_hidden && <StatusBadge label={L('مخفي من الإدارة', 'Hidden by admin')} tone="red" />}
                          {e.admin_hidden_reason && <span className="max-w-[220px] text-xs text-slate-500">{e.admin_hidden_reason}</span>}
                        </div>
                      </td>
                      <td className={td}>
                        <div className="flex items-center justify-end gap-2">
                          {e.status === 'published' && (
                            <Link href={localePath(lang, `/explore/${e.id}`)} target="_blank" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50" aria-label={L('فتح صفحة المعرض', 'Open exhibition page')}>
                              <ExternalLink size={16} />
                            </Link>
                          )}
                          {e.review_status !== 'approved' && e.status !== 'cancelled' && (
                            <Link href={`/admin/exhibitions/${e.id}`} className="inline-flex h-10 items-center rounded-xl bg-[#0868E9] px-3.5 text-sm font-bold text-white hover:bg-[#075ad0]">{L('مراجعة', 'Review')}</Link>
                          )}
                          {e.status !== 'cancelled' && access.can.exhibitions && <ExhibitionActions id={e.id} title={e.title} adminHidden={e.admin_hidden} />}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={p.q ? L('لا توجد نتائج لبحثك.', 'No results for your search.') : L('لا توجد معارض في هذه القائمة.', 'No exhibitions in this list.')} />}
        <Pagination base="/admin/exhibitions" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
