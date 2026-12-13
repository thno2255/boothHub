import { ilikeTerm, one, readListParams, requirePlatformAdmin, type BookingRow } from '@/lib/admin'
import { BOOKING_STATUS, formatDateTime, formatSAR, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { BookingDecisionActions } from '@/components/admin/AdminActions'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminBookings({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  let query = supabase
    .from('bookings')
    .select('id, booking_reference, status, total_amount, created_at, organization_name, contact_name, contact_phone, exhibitions(title, organizer_name, booking_management), booths(booth_number)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(p.from, p.to)
  if (p.status) query = query.eq('status', p.status)
  if (p.q) query = query.or(`booking_reference.ilike.${ilikeTerm(p.q)},contact_name.ilike.${ilikeTerm(p.q)},organization_name.ilike.${ilikeTerm(p.q)},contact_phone.ilike.${ilikeTerm(p.q)}`)

  const { data: rows, count } = await query

  return (
    <>
      <PageHeader title={L('الحجوزات', 'Bookings')} description={L('كل طلبات الحجز في المنصة. القرار فيها للمنظم.', 'Every booking request on the platform. The organizer makes the decision.')}>
        <SearchBox placeholder={L('ابحث برقم الحجز أو اسم العارض', 'Search by booking reference or exhibitor name')} q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/bookings" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: L('الكل', 'All') },
        ...Object.entries(BOOKING_STATUS).map(([value, s]) => ({ value, label: statusLabel(s, lang) })),
      ]} />

      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[860px]">
              <thead className="bg-slate-50">
                <tr><th className={th}>{L('الرقم', 'Reference')}</th><th className={th}>{L('المعرض والبوث', 'Exhibition and booth')}</th><th className={th}>{L('العارض', 'Exhibitor')}</th><th className={th}>{L('المبلغ', 'Amount')}</th><th className={th}>{L('التاريخ', 'Date')}</th><th className={th}>{L('الحالة', 'Status')}</th><th className={th}></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as unknown as BookingRow[]).map(b => {
                  const s = BOOKING_STATUS[b.status] || BOOKING_STATUS.pending
                  return (
                    <tr key={b.id}>
                      <td className={`${td} font-mono text-xs`} dir="ltr">{b.booking_reference}</td>
                      <td className={td}>
                        <p className="font-semibold text-[#102E70]">{one(b.exhibitions)?.title || '—'}</p>
                        <p className="text-xs text-slate-500">{L('بوث', 'Booth')} {one(b.booths)?.booth_number || '—'} · {one(b.exhibitions)?.organizer_name || '—'}</p>
                      </td>
                      <td className={td}>
                        <p>{b.organization_name || b.contact_name}</p>
                        <p className="text-xs text-slate-500">{b.contact_name} · <span dir="ltr">{b.contact_phone}</span></p>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{formatSAR(b.total_amount, lang)}</td>
                      <td className={`${td} whitespace-nowrap text-xs`}>{formatDateTime(b.created_at, lang)}</td>
                      <td className={td}><StatusBadge label={statusLabel(s, lang)} tone={s.tone} /></td>
                      <td className={td}>
                        {one(b.exhibitions)?.booking_management === 'platform' && (
                          <div className="flex flex-col items-start gap-1.5">
                            <span className="text-[11px] font-bold text-[#0868E9]">{L('تديره المنصة', 'Managed by the platform')}</span>
                            {(b.status === 'pending' || b.status === 'confirmed') && <BookingDecisionActions id={b.id} reference={b.booking_reference} status={b.status} />}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={p.q ? L('لا توجد نتائج لبحثك.', 'No results for your search.') : L('لا توجد حجوزات في هذه القائمة.', 'No bookings in this list.')} />}
        <Pagination base="/admin/bookings" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
