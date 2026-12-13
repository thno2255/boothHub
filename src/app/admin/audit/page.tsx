import { readListParams, requirePlatformAdmin, type AuditRow } from '@/lib/admin'
import { AUDIT_ACTION, AUDIT_ACTION_EN, formatDateTime, mapLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, PageHeader, Pagination, Panel, TableWrap, td, th } from '@/components/admin/AdminUI'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminAudit({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams, 50)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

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
      <PageHeader title={L('سجل العمليات', 'Audit log')} description={L('كل إجراء من الإدارة: من سوّاه، ومتى، وعلى ماذا.', 'Every admin action: who did it, when, and on what.')} />
      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[720px]">
              <thead className="bg-slate-50"><tr><th className={th}>{L('الوقت', 'Time')}</th><th className={th}>{L('المسؤول', 'Admin')}</th><th className={th}>{L('الإجراء', 'Action')}</th><th className={th}>{L('التفاصيل', 'Details')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as AuditRow[]).map(r => (
                  <tr key={r.id}>
                    <td className={`${td} whitespace-nowrap text-xs`}>{formatDateTime(r.created_at, lang)}</td>
                    <td className={td}>{actorName.get(r.user_id || '') || '—'}</td>
                    <td className={`${td} font-semibold text-[#102E70]`}>{mapLabel(AUDIT_ACTION, AUDIT_ACTION_EN, r.action, lang)}</td>
                    <td className={`${td} text-xs text-slate-600`}>
                      {r.details?.name || r.details?.title || r.details?.email || ''}
                      {(r.details?.note || r.details?.reason) && <> · {L('السبب:', 'Reason:')} {r.details?.note || r.details?.reason}</>}
                      {(r.details?.hidden_exhibitions ?? 0) > 0 && <> · {L(`أُخفي ${r.details?.hidden_exhibitions} معرض`, `${r.details?.hidden_exhibitions} exhibitions hidden`)}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={L('لا توجد إجراءات مسجلة بعد.', 'No actions recorded yet.')} />}
        <Pagination base="/admin/audit" page={p.page} total={count || 0} pageSize={p.pageSize} />
      </Panel>
    </>
  )
}
