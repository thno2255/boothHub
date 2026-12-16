import Link from 'next/link'
import { ilikeTerm, readListParams, requirePlatformAdmin, type ProfileRow, getAdminAccess } from '@/lib/admin'
import { ACCOUNT_TYPE, ACCOUNT_TYPE_EN, formatDate, formatDateTime, mapLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'
import { UserActions } from '@/components/admin/AdminActions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminUsers({ searchParams }: Props) {
  const { supabase, user } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const p = await readListParams(searchParams)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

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
      <PageHeader title={L('المستخدمون', 'Users')} description={L('الإيقاف يقطع دخول المستخدم فوراً.', 'Suspending a user signs them out right away.')}>
        <SearchBox placeholder={L('ابحث بالاسم أو البريد أو الجوال', 'Search by name, email or mobile')} q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/users" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: L('الكل', 'All') },
        { value: 'exhibitor', label: L('عارضون', 'Exhibitors') },
        { value: 'organizer', label: L('منظمون', 'Organizers') },
        { value: 'suspended', label: L('موقوفون', 'Suspended') },
      ]} />

      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[760px]">
              <thead className="bg-slate-50">
                <tr><th className={th}>{L('الاسم', 'Name')}</th><th className={th}>{L('التواصل', 'Contact')}</th><th className={th}>{L('النوع', 'Type')}</th><th className={th}>{L('التسجيل', 'Joined')}</th><th className={th}>{L('الحالة', 'Status')}</th><th className={th}></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rows as ProfileRow[]).map(u => (
                  <tr key={u.id}>
                    <td className={td}><Link href={`/admin/users/${u.id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{u.full_name || u.email}</Link></td>
                    <td className={td}>
                      <p dir="ltr" className={lang === 'en' ? 'text-left' : 'text-right'}>{u.email}</p>
                      {/\d/.test(u.phone || '') && <p dir="ltr" className={`${lang === 'en' ? 'text-left' : 'text-right'} text-xs text-slate-500`}>{u.phone}</p>}
                    </td>
                    <td className={td}>{mapLabel(ACCOUNT_TYPE, ACCOUNT_TYPE_EN, u.account_type, lang)}</td>
                    <td className={`${td} whitespace-nowrap text-xs`}>{formatDate(u.created_at, lang)}</td>
                    <td className={td}>
                      {u.suspended_at ? (
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge label={L('موقوف', 'Suspended')} tone="red" />
                          <span className="max-w-[220px] text-xs text-slate-500">{formatDateTime(u.suspended_at, lang)} · {u.suspended_reason}</span>
                        </div>
                      ) : <StatusBadge label={L('نشط', 'Active')} tone="green" />}
                    </td>
                    <td className={`${td} text-end`}>
                      {u.id !== user.id && access.can.users && <UserActions id={u.id} name={u.full_name || u.email} suspended={!!u.suspended_at} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={p.q ? L('لا توجد نتائج لبحثك.', 'No results for your search.') : L('لا يوجد مستخدمون في هذه القائمة.', 'No users in this list.')} />}
        <Pagination base="/admin/users" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
