import { countOf, ilikeTerm, readListParams, requirePlatformAdmin, type OrganizationRow } from '@/lib/admin'
import { ORGANIZATION_STATUS, formatDate, formatDateTime } from '@/lib/format'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge } from '@/components/admin/AdminUI'
import { OrganizationActions } from '@/components/admin/AdminActions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminOrganizations({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams)

  let query = supabase
    .from('organizations')
    .select('id, name, contact_email, phone, approval_status, review_note, reviewed_at, created_at, organization_members(count), exhibitions(count)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(p.from, p.to)
  if (p.status) query = query.eq('approval_status', p.status)
  if (p.q) query = query.or(`name.ilike.${ilikeTerm(p.q)},contact_email.ilike.${ilikeTerm(p.q)},phone.ilike.${ilikeTerm(p.q)}`)

  const [{ data: orgs, count }, ...counts] = await Promise.all([
    query,
    ...['pending', 'approved', 'rejected', 'suspended'].map(s =>
      supabase.from('organizations').select('id', { count: 'exact', head: true }).eq('approval_status', s)),
  ])
  const [pending, approved, rejected, suspended] = counts.map(c => c.count || 0)

  return (
    <>
      <PageHeader title="الجهات المنظمة" description="لا تستطيع الجهة نشر معارضها حتى تعتمدها.">
        <SearchBox placeholder="ابحث بالاسم أو البريد أو الجوال" q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/organizations" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: 'الكل', count: pending + approved + rejected + suspended },
        { value: 'pending', label: 'بانتظار الاعتماد', count: pending },
        { value: 'approved', label: 'معتمدة', count: approved },
        { value: 'rejected', label: 'مرفوضة', count: rejected },
        { value: 'suspended', label: 'موقوفة', count: suspended },
      ]} />

      <Panel>
        {orgs?.length ? (
          <ul className="divide-y divide-slate-100">
            {(orgs as unknown as OrganizationRow[]).map(org => {
              const s = ORGANIZATION_STATUS[org.approval_status] || ORGANIZATION_STATUS.pending
              return (
                <li key={org.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[#102E70]">{org.name}</p>
                      <StatusBadge {...s} />
                    </div>
                    <p className="text-sm text-slate-600">
                      <span dir="ltr">{org.contact_email || 'بدون بريد'}</span>
                      {/\d/.test(org.phone || '') && <> · <span dir="ltr">{org.phone}</span></>}
                    </p>
                    <p className="text-xs text-slate-400">
                      سجّلت {formatDate(org.created_at)} · {countOf(org.exhibitions)} معرض · {countOf(org.organization_members)} عضو
                    </p>
                    {org.review_note && (
                      <p className="text-xs text-slate-500">ملاحظة الإدارة ({formatDateTime(org.reviewed_at)}): {org.review_note}</p>
                    )}
                  </div>
                  <OrganizationActions id={org.id} name={org.name} status={org.approval_status} />
                </li>
              )
            })}
          </ul>
        ) : <EmptyState text={p.q ? 'لا توجد نتائج لبحثك.' : 'لا توجد جهات في هذه القائمة.'} />}
        <Pagination base="/admin/organizations" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
