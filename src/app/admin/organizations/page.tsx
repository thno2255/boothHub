import Link from 'next/link'
import { countOf, ilikeTerm, readListParams, requirePlatformAdmin, type OrganizationRow, getAdminAccess } from '@/lib/admin'
import { ORGANIZATION_STATUS, formatDate, formatDateTime, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge } from '@/components/admin/AdminUI'
import { OrganizationActions } from '@/components/admin/AdminActions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminOrganizations({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const p = await readListParams(searchParams)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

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
      <PageHeader title={L('الجهات المنظمة', 'Organizations')} description={L('لا تستطيع الجهة نشر معارضها حتى تعتمدها.', 'An organization cannot publish its exhibitions until you approve it.')}>
        <SearchBox placeholder={L('ابحث بالاسم أو البريد أو الجوال', 'Search by name, email or mobile')} q={p.q} hidden={{ status: p.status }} />
      </PageHeader>

      <FilterTabs base="/admin/organizations" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: L('الكل', 'All'), count: pending + approved + rejected + suspended },
        { value: 'pending', label: L('بانتظار الاعتماد', 'Awaiting approval'), count: pending },
        { value: 'approved', label: L('معتمدة', 'Approved'), count: approved },
        { value: 'rejected', label: L('مرفوضة', 'Rejected'), count: rejected },
        { value: 'suspended', label: L('موقوفة', 'Suspended'), count: suspended },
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
                      <Link href={`/admin/organizations/${org.id}`} className="font-bold text-[#102E70] hover:text-[#0868E9]">{org.name}</Link>
                      <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
                    </div>
                    <p className="text-sm text-slate-600">
                      <span dir="ltr">{org.contact_email || L('بدون بريد', 'No email')}</span>
                      {/\d/.test(org.phone || '') && <> · <span dir="ltr">{org.phone}</span></>}
                    </p>
                    <p className="text-xs text-slate-400">
                      {L(
                        `سجّلت ${formatDate(org.created_at)} · ${countOf(org.exhibitions)} معرض · ${countOf(org.organization_members)} عضو`,
                        `Registered ${formatDate(org.created_at, 'en')} · ${countOf(org.exhibitions)} exhibitions · ${countOf(org.organization_members)} members`
                      )}
                    </p>
                    {org.review_note && (
                      <p className="text-xs text-slate-500">{L('ملاحظة الإدارة', 'Admin note')} ({formatDateTime(org.reviewed_at, lang)}): {org.review_note}</p>
                    )}
                  </div>
                  {access.can.organizations && <OrganizationActions id={org.id} name={org.name} status={org.approval_status} />}
                </li>
              )
            })}
          </ul>
        ) : <EmptyState text={p.q ? L('لا توجد نتائج لبحثك.', 'No results for your search.') : L('لا توجد جهات في هذه القائمة.', 'No organizations in this list.')} />}
        <Pagination base="/admin/organizations" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
      </Panel>
    </>
  )
}
