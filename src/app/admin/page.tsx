import Link from 'next/link'
import { ArrowLeft, Building2, CalendarDays, Ticket, Users } from 'lucide-react'
import { one, requirePlatformAdmin, type AuditRow, type BookingRow, getAdminAccess } from '@/lib/admin'
import { AUDIT_ACTION, AUDIT_ACTION_EN, BOOKING_STATUS, formatDateTime, formatSAR, mapLabel, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, PageHeader, Panel, StatusBadge, td, th, TableWrap } from '@/components/admin/AdminUI'
import { OrganizationActions } from '@/components/admin/AdminActions'

type Overview = Record<string, number>

export default async function AdminOverview() {
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  const todayRiyadh = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
  const overdueFilter = `and(payment_stage.eq.awaiting_deposit,deposit_due_at.lt.${new Date().toISOString()}),and(payment_stage.eq.deposit_paid,balance_due_date.lt.${todayRiyadh})`
  const [{ data: overview }, { data: pendingOrgs }, { data: latestBookings }, { data: latestAudit }, { count: managedCount }, { count: managedPending }, { count: receipts }, { count: overdue }] = await Promise.all([
    supabase.rpc('admin_overview'),
    supabase.from('organizations')
      .select('id, name, contact_email, created_at, approval_status')
      .eq('approval_status', 'pending')
      .order('created_at', { ascending: true })
      .limit(5),
    supabase.from('bookings')
      .select('id, booking_reference, status, total_amount, created_at, exhibitions(title), booths(booth_number)')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase.from('audit_logs')
      .select('id, action, details, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    // Exhibitions the Booth Hub team runs, and what is waiting on the team
    supabase.from('exhibitions').select('id', { count: 'exact', head: true }).eq('booking_management', 'platform').in('status', ['published', 'draft', 'hidden']),
    supabase.from('bookings').select('id, exhibitions!inner(booking_management)', { count: 'exact', head: true }).eq('status', 'pending').eq('payment_stage', 'none').eq('exhibitions.booking_management', 'platform'),
    supabase.from('booking_payments').select('id, bookings!inner(exhibitions!inner(booking_management))', { count: 'exact', head: true }).eq('status', 'submitted').eq('bookings.exhibitions.booking_management', 'platform'),
    supabase.from('bookings').select('id, exhibitions!inner(booking_management)', { count: 'exact', head: true }).in('status', ['pending', 'confirmed']).or(overdueFilter).eq('exhibitions.booking_management', 'platform'),
  ])
  const o = (overview || {}) as Overview

  const cards = [
    { label: L('جهات بانتظار الاعتماد', 'Organizations awaiting approval'), value: o.organizations_pending, href: '/admin/organizations?status=pending', icon: Building2, alert: (o.organizations_pending || 0) > 0 },
    { label: L('معارض بانتظار المراجعة', 'Exhibitions awaiting review'), value: o.exhibitions_pending_review, sub: L(`${o.exhibitions_published || 0} منشور من ${o.exhibitions_total || 0}`, `${o.exhibitions_published || 0} of ${o.exhibitions_total || 0} published`), href: '/admin/exhibitions?status=review', icon: CalendarDays, alert: (o.exhibitions_pending_review || 0) > 0 },
    { label: L('حجوزات قيد المراجعة', 'Bookings under review'), value: o.bookings_pending, sub: L(`${o.bookings_confirmed || 0} مؤكدة`, `${o.bookings_confirmed || 0} confirmed`), href: '/admin/bookings?status=pending', icon: Ticket },
    { label: L('المستخدمون', 'Users'), value: o.users, sub: L(`${o.new_users_7d || 0} جديد هذا الأسبوع`, `${o.new_users_7d || 0} new this week`), href: '/admin/users', icon: Users },
  ]

  return (
    <>
      <PageHeader title={L('نظرة عامة', 'Overview')} description={L('ملخص المنصة، وما ينتظر قرارك.', 'A summary of the platform, and what is waiting for your decision.')} />

      <section className="mb-6 rounded-2xl border border-[#0868E9]/20 bg-[#EDF5FF]/60 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#102E70]">{L('معارض يديرها فريق بوث هب', 'Exhibitions run by the Booth Hub team')}</h2>
          <Link href="/admin/exhibitions?status=managed" className="text-sm font-semibold text-[#0868E9]">{L('عرضها', 'View')}</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: L('معارض قائمة', 'Active exhibitions'), value: managedCount, href: '/admin/exhibitions?status=managed' },
            { label: L('طلبات تنتظر قبولك', 'Requests waiting for you'), value: managedPending, href: '/admin/bookings?status=pending', alert: (managedPending || 0) > 0 },
            { label: L('إيصالات للمراجعة', 'Receipts to review'), value: receipts, href: '/admin/bookings?status=payments', alert: (receipts || 0) > 0 },
            { label: L('دفع متأخر', 'Overdue payments'), value: overdue, href: '/admin/bookings?status=overdue', alert: (overdue || 0) > 0 },
          ].map(c => (
            <Link key={c.label} href={c.href} className={`rounded-xl border bg-white p-3.5 transition hover:shadow-md ${c.alert ? 'border-[#FF6D5C]/40' : 'border-slate-200'}`}>
              <p className={`text-xl font-extrabold ${c.alert ? 'text-[#FF6D5C]' : 'text-[#102E70]'}`}>{(c.value || 0).toLocaleString('en-US')}</p>
              <p className="mt-0.5 text-sm text-slate-600">{c.label}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(c => (
          <Link key={c.label} href={c.href}
            className={`group rounded-2xl border bg-white p-4 transition hover:shadow-md sm:p-5 ${c.alert ? 'border-[#FF6D5C]/40' : 'border-slate-200'}`}>
            <div className="mb-3 flex items-center justify-between">
              <c.icon size={20} className={c.alert ? 'text-[#FF6D5C]' : 'text-[#0868E9]'} />
              <ArrowLeft size={16} className="text-slate-300 ltr:-scale-x-100 transition group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 group-hover:text-[#0868E9]" />
            </div>
            <p className="text-2xl font-extrabold text-[#102E70]">{(c.value || 0).toLocaleString('en-US')}</p>
            <p className="mt-1 text-sm text-slate-600">{c.label}</p>
            {c.sub && <p className="mt-0.5 text-xs text-slate-400">{c.sub}</p>}
          </Link>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">{L('قيمة الحجوزات المؤكدة', 'Confirmed bookings value')}</p>
          <p className="mt-1 text-xl font-extrabold text-[#102E70]">{formatSAR(o.confirmed_value, lang)}</p>
          <p className="mt-0.5 text-xs text-slate-400">{L('قيمة الحجوزات، وليست مبالغ محصّلة', 'Booking value, not money collected')}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">{L('عارضون / منظمون', 'Exhibitors / organizers')}</p>
          <p className="mt-1 text-xl font-extrabold text-[#102E70]">{o.exhibitors || 0} / {o.organizers || 0}</p>
          <p className="mt-0.5 text-xs text-slate-400">{L(`${o.suspended_users || 0} حساب موقوف`, `${o.suspended_users || 0} suspended accounts`)}</p>
        </div>
        <Link href="/admin/newsletter" className="rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-md">
          <p className="text-sm text-slate-500">{L('مشتركو النشرة', 'Newsletter subscribers')}</p>
          <p className="mt-1 text-xl font-extrabold text-[#102E70]">{o.newsletter || 0}</p>
          <p className="mt-0.5 text-xs text-slate-400">{L(`${o.exhibitions_admin_hidden || 0} معرض مخفي من الإدارة`, `${o.exhibitions_admin_hidden || 0} exhibitions hidden by admin`)}</p>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title={L('بانتظار الاعتماد', 'Awaiting approval')} action={<Link href="/admin/organizations?status=pending" className="text-sm font-semibold text-[#0868E9]">{L('الكل', 'All')}</Link>}>
          {pendingOrgs?.length ? (
            <ul className="divide-y divide-slate-100">
              {pendingOrgs.map(org => (
                <li key={org.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#102E70]">{org.name}</p>
                    <p className="truncate text-xs text-slate-500">{org.contact_email || L('بدون بريد', 'No email')} · {L('سجّلت', 'Registered')} {formatDateTime(org.created_at, lang)}</p>
                  </div>
                  {access.can.organizations && <OrganizationActions id={org.id} name={org.name} status={org.approval_status} />}
                </li>
              ))}
            </ul>
          ) : <EmptyState text={L('لا توجد جهات بانتظار الاعتماد.', 'No organizations awaiting approval.')} />}
        </Panel>

        <Panel title={L('آخر الحجوزات', 'Latest bookings')} action={<Link href="/admin/bookings" className="text-sm font-semibold text-[#0868E9]">{L('الكل', 'All')}</Link>}>
          {latestBookings?.length ? (
            <TableWrap>
              <table className="w-full min-w-[480px]">
                <thead className="bg-slate-50"><tr><th className={th}>{L('الرقم', 'Reference')}</th><th className={th}>{L('المعرض', 'Exhibition')}</th><th className={th}>{L('المبلغ', 'Amount')}</th><th className={th}>{L('الحالة', 'Status')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(latestBookings as unknown as BookingRow[]).map(b => {
                    const s = BOOKING_STATUS[b.status] || BOOKING_STATUS.pending
                    return (
                      <tr key={b.id}>
                        <td className={`${td} font-mono text-xs`} dir="ltr">{b.booking_reference}</td>
                        <td className={td}><span className="line-clamp-1">{one(b.exhibitions)?.title || '—'}</span><span className="text-xs text-slate-400">{L('بوث', 'Booth')} {one(b.booths)?.booth_number || '—'}</span></td>
                        <td className={`${td} whitespace-nowrap`}>{formatSAR(b.total_amount, lang)}</td>
                        <td className={td}><StatusBadge label={statusLabel(s, lang)} tone={s.tone} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableWrap>
          ) : <EmptyState text={L('لا توجد حجوزات بعد.', 'No bookings yet.')} />}
        </Panel>

        <Panel title={L('آخر إجراءات الإدارة', 'Latest admin actions')} action={<Link href="/admin/audit" className="text-sm font-semibold text-[#0868E9]">{L('السجل', 'Audit log')}</Link>}>
          {latestAudit?.length ? (
            <ul className="divide-y divide-slate-100">
              {(latestAudit as AuditRow[]).map(a => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 truncate text-slate-700">
                    <b className="text-[#102E70]">{mapLabel(AUDIT_ACTION, AUDIT_ACTION_EN, a.action, lang)}</b>
                    {(a.details?.name || a.details?.title || a.details?.email) && <> · {a.details?.name || a.details?.title || a.details?.email}</>}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">{formatDateTime(a.created_at, lang)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState text={L('لا توجد إجراءات مسجلة بعد.', 'No actions recorded yet.')} />}
        </Panel>
      </div>
    </>
  )
}
