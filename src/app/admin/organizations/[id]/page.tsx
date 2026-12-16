import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { countOf, one, requirePlatformAdmin, getAdminAccess } from '@/lib/admin'
import { EXHIBITION_STATUS, ORGANIZATION_STATUS, formatDate, formatDateTime, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, PageHeader, Panel, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'
import { OrganizationActions } from '@/components/admin/AdminActions'
import { cityLabel } from '@/lib/saudi-regions'

type Props = { params: Promise<{ id: string }> }

type Member = { role: string; user_id: string; profiles: { full_name: string | null; email: string | null; phone: string | null } | { full_name: string | null; email: string | null; phone: string | null }[] | null }
type Exhibition = { id: string; title: string; city: string; start_date: string; end_date: string; status: string; booking_management: string; admin_hidden: boolean; booths: { count: number }[] | null; bookings: { count: number }[] | null }

export default async function AdminOrganizationDetail({ params }: Props) {
  const { id } = await params
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  const [{ data: org }, { data: members }, { data: exhibitions }] = await Promise.all([
    supabase.from('organizations').select('id, name, contact_email, phone, approval_status, review_note, reviewed_at, created_at').eq('id', id).maybeSingle(),
    supabase.from('organization_members').select('role, user_id, profiles(full_name, email, phone)').eq('organization_id', id),
    supabase.from('exhibitions').select('id, title, city, start_date, end_date, status, booking_management, admin_hidden, booths(count), bookings(count)').eq('organization_id', id).order('start_date', { ascending: false }),
  ])
  if (!org) notFound()

  const s = ORGANIZATION_STATUS[org.approval_status] || ORGANIZATION_STATUS.pending
  const ROLE: Record<string, [string, string]> = { owner: ['مالك', 'Owner'], admin: ['مشرف', 'Admin'], member: ['عضو', 'Member'] }
  const row = 'flex flex-col gap-0.5 border-b border-slate-100 px-5 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between'

  return (
    <>
      <Link href="/admin/organizations" className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#0868E9]">
        <ArrowRight size={16} className="ltr:-scale-x-100" />{L('الجهات المنظمة', 'Organizations')}
      </Link>
      <PageHeader title={org.name} description={`${L('سجّلت', 'Registered')} ${formatDate(org.created_at, lang)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
          {access.can.organizations && <OrganizationActions id={org.id} name={org.name} status={org.approval_status} />}
        </div>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Panel title={L('التواصل', 'Contact')}>
            <div className={row}><span className="text-sm text-slate-500">{L('البريد', 'Email')}</span>{org.contact_email ? <a href={`mailto:${org.contact_email}`} dir="ltr" className="text-sm font-semibold text-[#0868E9]">{org.contact_email}</a> : <span className="text-sm text-slate-400">—</span>}</div>
            <div className={row}><span className="text-sm text-slate-500">{L('الجوال', 'Mobile')}</span>{/\d/.test(org.phone || '') ? <a href={`tel:${org.phone}`} dir="ltr" className="text-sm font-semibold text-[#0868E9]">{org.phone}</a> : <span className="text-sm text-slate-400">—</span>}</div>
            {org.review_note && <div className="px-5 py-3 text-sm text-slate-600">{L('ملاحظة الإدارة', 'Admin note')} ({formatDateTime(org.reviewed_at, lang)}): {org.review_note}</div>}
          </Panel>

          <Panel title={L('الأعضاء', 'Members')}>
            {members?.length ? (
              <ul className="divide-y divide-slate-100">
                {(members as unknown as Member[]).map(m => {
                  const p = one(m.profiles)
                  return (
                    <li key={m.user_id} className="px-5 py-3">
                      <Link href={`/admin/users/${m.user_id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{p?.full_name || p?.email || '—'}</Link>
                      <p className="text-xs text-slate-500">{ROLE[m.role] ? tr(lang, ...ROLE[m.role]) : m.role} · <span dir="ltr">{p?.email}</span>{/\d/.test(p?.phone || '') && <> · <span dir="ltr">{p?.phone}</span></>}</p>
                    </li>
                  )
                })}
              </ul>
            ) : <EmptyState text={L('لا يوجد أعضاء.', 'No members.')} />}
          </Panel>
        </div>

        <div className="lg:col-span-2">
          <Panel title={L(`المعارض (${exhibitions?.length || 0})`, `Exhibitions (${exhibitions?.length || 0})`)}>
            {exhibitions?.length ? (
              <TableWrap>
                <table className="w-full min-w-[620px]">
                  <thead className="bg-slate-50">
                    <tr><th className={th}>{L('المعرض', 'Exhibition')}</th><th className={th}>{L('التاريخ', 'Dates')}</th><th className={th}>{L('البوثات / الحجوزات', 'Booths / bookings')}</th><th className={th}>{L('الحالة', 'Status')}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(exhibitions as unknown as Exhibition[]).map(e => {
                      const es = EXHIBITION_STATUS[e.status] || EXHIBITION_STATUS.draft
                      return (
                        <tr key={e.id}>
                          <td className={td}>
                            <Link href={`/admin/exhibitions/${e.id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{e.title}</Link>
                            <p className="text-xs text-slate-500">{cityLabel(e.city, lang)}{e.booking_management === 'platform' && <> · <span className="font-bold text-[#0868E9]">{L('يديره فريق بوث هب', 'Managed by Booth Hub')}</span></>}</p>
                          </td>
                          <td className={`${td} whitespace-nowrap text-xs`}>{formatDate(e.start_date, lang)}<br />{L('إلى', 'to')} {formatDate(e.end_date, lang)}</td>
                          <td className={td}>{countOf(e.booths)} / {countOf(e.bookings)}</td>
                          <td className={td}>
                            <div className="flex flex-col items-start gap-1">
                              <StatusBadge label={statusLabel(es, lang)} tone={es.tone} />
                              {e.admin_hidden && <StatusBadge label={L('مخفي من الإدارة', 'Hidden by admin')} tone="red" />}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </TableWrap>
            ) : <EmptyState text={L('لا توجد معارض.', 'No exhibitions.')} />}
          </Panel>
        </div>
      </div>
    </>
  )
}
