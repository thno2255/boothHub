import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { one, requirePlatformAdmin, getAdminAccess } from '@/lib/admin'
import { ACCOUNT_TYPE, ACCOUNT_TYPE_EN, AUDIT_ACTION, AUDIT_ACTION_EN, EXHIBITION_STATUS, ORGANIZATION_STATUS, formatDate, formatDateTime, mapLabel, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/admin/AdminUI'
import { UserActions } from '@/components/admin/AdminActions'
import { AdminBookingList, loadAdminBookings } from '@/components/admin/AdminBookingList'

type Props = { params: Promise<{ id: string }> }

type Membership = { role: string; organizations: { id: string; name: string; approval_status: string } | { id: string; name: string; approval_status: string }[] | null }

export default async function AdminUserDetail({ params }: Props) {
  const { id } = await params
  // The id goes into a filter string below, so only a real UUID gets that far
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound()
  const { supabase, user } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  const [{ data: profile }, { data: memberships }, bookings, { data: audit }, { data: staff }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, account_type, created_at, suspended_at, suspended_reason').eq('id', id).maybeSingle(),
    supabase.from('organization_members').select('role, organizations(id, name, approval_status)').eq('user_id', id),
    loadAdminBookings(supabase, { exhibitorId: id }),
    supabase.from('audit_logs').select('id, action, details, created_at, user_id').or(`entity_id.eq.${id},user_id.eq.${id}`).order('created_at', { ascending: false }).limit(15),
    supabase.from('platform_admins').select('user_id').eq('user_id', id).maybeSingle(),
  ])
  if (!profile) notFound()

  const orgs = ((memberships || []) as unknown as Membership[])
    .map(m => ({ role: m.role, org: one(m.organizations) }))
    .filter((m): m is { role: string; org: { id: string; name: string; approval_status: string } } => Boolean(m.org))
  const orgIds = orgs.map(m => m.org.id)
  const { data: exhibitions } = orgIds.length
    ? await supabase.from('exhibitions').select('id, title, start_date, status, booking_management').in('organization_id', orgIds).order('start_date', { ascending: false }).limit(50)
    : { data: [] as { id: string; title: string; start_date: string; status: string; booking_management: string }[] }

  const row = 'flex flex-col gap-0.5 border-b border-slate-100 px-5 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between'
  const ROLE: Record<string, [string, string]> = { owner: ['مالك', 'Owner'], admin: ['مشرف', 'Admin'], member: ['عضو', 'Member'] }

  return (
    <>
      <Link href="/admin/users" className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#0868E9]">
        <ArrowRight size={16} className="ltr:-scale-x-100" />{L('المستخدمون', 'Users')}
      </Link>
      <PageHeader title={profile.full_name || profile.email} description={`${mapLabel(ACCOUNT_TYPE, ACCOUNT_TYPE_EN, profile.account_type, lang)} · ${L('سجّل', 'Joined')} ${formatDate(profile.created_at, lang)}`}>
        <div className="flex flex-wrap items-center gap-2">
          {staff && <StatusBadge label={L('من فريق بوث هب', 'Booth Hub team')} tone="blue" />}
          {profile.suspended_at ? <StatusBadge label={L('موقوف', 'Suspended')} tone="red" /> : <StatusBadge label={L('نشط', 'Active')} tone="green" />}
          {profile.id !== user.id && access.can.users && <UserActions id={profile.id} name={profile.full_name || profile.email} suspended={!!profile.suspended_at} />}
        </div>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Panel title={L('البيانات', 'Details')}>
            <div className={row}><span className="text-sm text-slate-500">{L('الاسم', 'Name')}</span><span className="text-sm font-bold text-[#102E70]">{profile.full_name || '—'}</span></div>
            <div className={row}><span className="text-sm text-slate-500">{L('البريد', 'Email')}</span><a href={`mailto:${profile.email}`} dir="ltr" className="text-sm font-semibold text-[#0868E9]">{profile.email}</a></div>
            <div className={row}><span className="text-sm text-slate-500">{L('الجوال', 'Mobile')}</span>{/\d/.test(profile.phone || '') ? <a href={`tel:${profile.phone}`} dir="ltr" className="text-sm font-semibold text-[#0868E9]">{profile.phone}</a> : <span className="text-sm text-slate-400">—</span>}</div>
            <div className={row}><span className="text-sm text-slate-500">{L('نوع الحساب', 'Account type')}</span><span className="text-sm">{mapLabel(ACCOUNT_TYPE, ACCOUNT_TYPE_EN, profile.account_type, lang)}</span></div>
            {profile.suspended_at && (
              <div className="px-5 py-3 text-sm text-red-700">{L('موقوف منذ', 'Suspended since')} {formatDateTime(profile.suspended_at, lang)}{profile.suspended_reason ? ` · ${profile.suspended_reason}` : ''}</div>
            )}
          </Panel>

          <Panel title={L('الجهات المنظمة', 'Organizations')}>
            {orgs.length ? (
              <ul className="divide-y divide-slate-100">
                {orgs.map(({ role, org }) => {
                  const s = ORGANIZATION_STATUS[org.approval_status] || ORGANIZATION_STATUS.pending
                  return (
                    <li key={org.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <Link href={`/admin/organizations/${org.id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{org.name}</Link>
                        <p className="text-xs text-slate-500">{ROLE[role] ? tr(lang, ...ROLE[role]) : role}</p>
                      </div>
                      <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
                    </li>
                  )
                })}
              </ul>
            ) : <EmptyState text={L('ليس عضواً في أي جهة.', 'Not a member of any organization.')} />}
          </Panel>

          <Panel title={L('آخر العمليات', 'Recent activity')}>
            {audit?.length ? (
              <ul className="divide-y divide-slate-100">
                {audit.map(a => (
                  <li key={a.id} className="px-5 py-3 text-sm">
                    <p className="font-semibold text-[#102E70]">{mapLabel(AUDIT_ACTION, AUDIT_ACTION_EN, a.action, lang)}</p>
                    <p className="text-xs text-slate-500">{a.user_id === id ? L('نفّذها هو', 'Done by this user') : L('عليه', 'About this user')} · {formatDateTime(a.created_at, lang)}</p>
                  </li>
                ))}
              </ul>
            ) : <EmptyState text={L('لا توجد عمليات مسجّلة.', 'No recorded activity.')} />}
          </Panel>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Panel title={L(`الحجوزات (${bookings.rows.length})`, `Bookings (${bookings.rows.length})`)}>
            <AdminBookingList rows={bookings.rows} urls={bookings.urls} lang={lang} show="exhibition" />
          </Panel>

          {orgs.length > 0 && (
            <Panel title={L('معارض جهاته', 'Exhibitions of their organizations')}>
              {exhibitions?.length ? (
                <ul className="divide-y divide-slate-100">
                  {exhibitions.map(e => {
                    const s = EXHIBITION_STATUS[e.status] || EXHIBITION_STATUS.draft
                    return (
                      <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <Link href={`/admin/exhibitions/${e.id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{e.title}</Link>
                          <p className="text-xs text-slate-500">{formatDate(e.start_date, lang)}{e.booking_management === 'platform' && <> · <span className="font-bold text-[#0868E9]">{L('يديره فريق بوث هب', 'Managed by Booth Hub')}</span></>}</p>
                        </div>
                        <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
                      </li>
                    )
                  })}
                </ul>
              ) : <EmptyState text={L('لا توجد معارض.', 'No exhibitions.')} />}
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
