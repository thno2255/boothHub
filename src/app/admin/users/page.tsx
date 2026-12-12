import { ilikeTerm, readListParams, requirePlatformAdmin, type ProfileRow } from '@/lib/admin'
import { ACCOUNT_TYPE, formatDate, formatDateTime } from '@/lib/format'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'
import { UserActions } from '@/components/admin/AdminActions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminUsers({ searchParams }: Props) {
  const { supabase, user } = await requirePlatformAdmin()
  const p = await readListParams(searchParams)

  let query = supabase
    .from('profiles')
    .select('id, full_name, email, phone, account_type, created_at, suspended_at, suspended_reason', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(p.from, p.to)
  if (p.status === 'suspended') query = query.not('suspended_at', 'is', null)
  else if (p.status) query = query.eq('account_type', p.status)
  if (p.q) query = query.or(`full_name.ilike.${ilikeTerm(p.q)},email.ilike.${ilikeTerm(p.q)},phone.ilike.${ilikeTerm(p.q)}`)

  const { data: rows, count } = await query

  return (
    <>
      <PageHeader title="المستخدمون" description="الإيقاف يقطع دخول المستخدم فوراً.">
        <SearchBox placeholder="ابحث بالاسم أو البريد أو الجوال" q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/users" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: 'الكل' },
        { value: 'exhibitor', label: 'عارضون' },
        { value: 'organizer', label: 'منظمون' },
        { value: 'suspended', label: 'موقوفون' },
      ]} />

      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[760px]">
              <thead className="bg-slate-50">
                <tr><th className={th}>الاسم</th><th className={th}>التواصل</th><th className={th}>النوع</th><th className={th}>التسجيل</th><th className={th}>الحالة</th><th className={th}></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as ProfileRow[]).map(u => (
                  <tr key={u.id}>
                    <td className={`${td} font-semibold text-[#102E70]`}>{u.full_name}</td>
                    <td className={td}>
                      <p dir="ltr" className="text-right">{u.email}</p>
                      {/\d/.test(u.phone || '') && <p dir="ltr" className="text-right text-xs text-slate-500">{u.phone}</p>}
                    </td>
                    <td className={td}>{ACCOUNT_TYPE[u.account_type] || u.account_type}</td>
                    <td className={`${td} whitespace-nowrap text-xs`}>{formatDate(u.created_at)}</td>
                    <td className={td}>
                      {u.suspended_at ? (
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge label="موقوف" tone="red" />
                          <span className="max-w-[220px] text-xs text-slate-500">{formatDateTime(u.suspended_at)} · {u.suspended_reason}</span>
                        </div>
                      ) : <StatusBadge label="نشط" tone="green" />}
                    </td>
                    <td className={`${td} text-left`}>
                      {u.id !== user.id && <UserActions id={u.id} name={u.full_name || u.email} suspended={!!u.suspended_at} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={p.q ? 'لا توجد نتائج لبحثك.' : 'لا يوجد مستخدمون في هذه القائمة.'} />}
        <Pagination base="/admin/users" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
