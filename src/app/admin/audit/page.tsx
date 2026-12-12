import { readListParams, requirePlatformAdmin, type AuditRow } from '@/lib/admin'
import { AUDIT_ACTION, formatDateTime } from '@/lib/format'
import { EmptyState, PageHeader, Pagination, Panel, TableWrap, td, th } from '@/components/admin/AdminUI'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminAudit({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams, 50)

  const { data: rows, count } = await supabase
    .from('audit_logs')
    .select('id, user_id, action, details, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(p.from, p.to)

  const actorIds = [...new Set((rows || []).map(r => r.user_id).filter(Boolean))]
  const { data: actors } = actorIds.length
    ? await supabase.from('profiles').select('id, full_name, email').in('id', actorIds)
    : { data: [] as { id: string; full_name: string; email: string }[] }
  const actorName = new Map((actors || []).map(a => [a.id, a.full_name || a.email]))

  return (
    <>
      <PageHeader title="سجل العمليات" description="كل إجراء من الإدارة: من سوّاه، ومتى، وعلى ماذا." />
      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[720px]">
              <thead className="bg-slate-50"><tr><th className={th}>الوقت</th><th className={th}>المسؤول</th><th className={th}>الإجراء</th><th className={th}>التفاصيل</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as AuditRow[]).map(r => (
                  <tr key={r.id}>
                    <td className={`${td} whitespace-nowrap text-xs`}>{formatDateTime(r.created_at)}</td>
                    <td className={td}>{actorName.get(r.user_id || '') || '—'}</td>
                    <td className={`${td} font-semibold text-[#102E70]`}>{AUDIT_ACTION[r.action] || r.action}</td>
                    <td className={`${td} text-xs text-slate-600`}>
                      {r.details?.name || r.details?.title || r.details?.email || ''}
                      {(r.details?.note || r.details?.reason) && <> · السبب: {r.details?.note || r.details?.reason}</>}
                      {(r.details?.hidden_exhibitions ?? 0) > 0 && <> · أُخفي {r.details?.hidden_exhibitions} معرض</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text="لا توجد إجراءات مسجلة بعد." />}
        <Pagination base="/admin/audit" page={p.page} total={count || 0} pageSize={p.pageSize} />
      </Panel>
    </>
  )
}
