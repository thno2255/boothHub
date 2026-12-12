import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { countOf, ilikeTerm, readListParams, requirePlatformAdmin, type ExhibitionRow } from '@/lib/admin'
import { EXHIBITION_STATUS, REVIEW_STATUS, formatDate } from '@/lib/format'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'
import { ExhibitionActions } from '@/components/admin/AdminActions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminExhibitions({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams)

  let query = supabase
    .from('exhibitions')
    .select('id, title, city, venue, start_date, end_date, status, review_status, admin_hidden, admin_hidden_reason, organizer_name, booths(count), bookings(count)', { count: 'exact' })
    .order('start_date', { ascending: false })
    .range(p.from, p.to)
  if (p.status === 'review') query = query.eq('review_status', 'pending').neq('status', 'cancelled')
  else if (p.status === 'admin_hidden') query = query.eq('admin_hidden', true)
  else if (p.status) query = query.eq('status', p.status)
  else query = query.neq('status', 'cancelled')
  if (p.q) query = query.or(`title.ilike.${ilikeTerm(p.q)},city.ilike.${ilikeTerm(p.q)},organizer_name.ilike.${ilikeTerm(p.q)}`)

  const { data: rows, count } = await query

  return (
    <>
      <PageHeader title="المعارض" description="المعرض الذي تخفيه لا يستطيع منظمه إعادة نشره حتى ترفع الإخفاء.">
        <SearchBox placeholder="ابحث بالاسم أو المدينة أو الجهة" q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/exhibitions" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: 'الكل' },
        { value: 'review', label: 'بانتظار المراجعة' },
        { value: 'published', label: 'منشور' },
        { value: 'draft', label: 'مسودة' },
        { value: 'hidden', label: 'مخفي' },
        { value: 'admin_hidden', label: 'مخفي من الإدارة' },
        { value: 'cancelled', label: 'محذوف' },
      ]} />

      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[860px]">
              <thead className="bg-slate-50">
                <tr><th className={th}>المعرض</th><th className={th}>الجهة</th><th className={th}>التاريخ</th><th className={th}>البوثات / الحجوزات</th><th className={th}>الحالة</th><th className={th}></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as unknown as ExhibitionRow[]).map(e => {
                  const s = EXHIBITION_STATUS[e.status] || EXHIBITION_STATUS.draft
                  return (
                    <tr key={e.id} className="align-top">
                      <td className={td}>
                        <Link href={`/admin/exhibitions/${e.id}`} className="font-bold text-[#102E70] hover:text-[#0868E9]">{e.title}</Link>
                        <p className="text-xs text-slate-500">{e.city} · {e.venue}</p>
                      </td>
                      <td className={td}>{e.organizer_name || '—'}</td>
                      <td className={`${td} whitespace-nowrap text-xs`}>{formatDate(e.start_date)}<br />إلى {formatDate(e.end_date)}</td>
                      <td className={td}>{countOf(e.booths)} / {countOf(e.bookings)}</td>
                      <td className={td}>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge {...s} />
                          {e.review_status && e.review_status !== 'approved' && <StatusBadge {...(REVIEW_STATUS[e.review_status] || REVIEW_STATUS.pending)} />}
                          {e.admin_hidden && <StatusBadge label="مخفي من الإدارة" tone="red" />}
                          {e.admin_hidden_reason && <span className="max-w-[220px] text-xs text-slate-500">{e.admin_hidden_reason}</span>}
                        </div>
                      </td>
                      <td className={td}>
                        <div className="flex items-center justify-end gap-2">
                          {e.status === 'published' && (
                            <Link href={`/explore/${e.id}`} target="_blank" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50" aria-label="فتح صفحة المعرض">
                              <ExternalLink size={16} />
                            </Link>
                          )}
                          {e.review_status !== 'approved' && e.status !== 'cancelled' && (
                            <Link href={`/admin/exhibitions/${e.id}`} className="inline-flex h-10 items-center rounded-xl bg-[#0868E9] px-3.5 text-sm font-bold text-white hover:bg-[#075ad0]">مراجعة</Link>
                          )}
                          {e.status !== 'cancelled' && <ExhibitionActions id={e.id} title={e.title} adminHidden={e.admin_hidden} />}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={p.q ? 'لا توجد نتائج لبحثك.' : 'لا توجد معارض في هذه القائمة.'} />}
        <Pagination base="/admin/exhibitions" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
