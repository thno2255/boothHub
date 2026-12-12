import Link from 'next/link'
import { ArrowLeft, Building2, CalendarDays, Ticket, Users } from 'lucide-react'
import { one, requirePlatformAdmin, type AuditRow, type BookingRow } from '@/lib/admin'
import { AUDIT_ACTION, BOOKING_STATUS, formatDateTime, formatSAR } from '@/lib/format'
import { EmptyState, PageHeader, Panel, StatusBadge, td, th, TableWrap } from '@/components/admin/AdminUI'
import { OrganizationActions } from '@/components/admin/AdminActions'

type Overview = Record<string, number>

export default async function AdminOverview() {
  const { supabase } = await requirePlatformAdmin()

  const [{ data: overview }, { data: pendingOrgs }, { data: latestBookings }, { data: latestAudit }] = await Promise.all([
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
  ])
  const o = (overview || {}) as Overview

  const cards = [
    { label: 'جهات بانتظار الاعتماد', value: o.organizations_pending, href: '/admin/organizations?status=pending', icon: Building2, alert: (o.organizations_pending || 0) > 0 },
    { label: 'معارض بانتظار المراجعة', value: o.exhibitions_pending_review, sub: `${o.exhibitions_published || 0} منشور من ${o.exhibitions_total || 0}`, href: '/admin/exhibitions?status=review', icon: CalendarDays, alert: (o.exhibitions_pending_review || 0) > 0 },
    { label: 'حجوزات قيد المراجعة', value: o.bookings_pending, sub: `${o.bookings_confirmed || 0} مؤكدة`, href: '/admin/bookings?status=pending', icon: Ticket },
    { label: 'المستخدمون', value: o.users, sub: `${o.new_users_7d || 0} جديد هذا الأسبوع`, href: '/admin/users', icon: Users },
  ]

  return (
    <>
      <PageHeader title="نظرة عامة" description="ملخص المنصة، وما ينتظر قرارك." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(c => (
          <Link key={c.label} href={c.href}
            className={`group rounded-2xl border bg-white p-4 transition hover:shadow-md sm:p-5 ${c.alert ? 'border-[#FF6D5C]/40' : 'border-slate-200'}`}>
            <div className="mb-3 flex items-center justify-between">
              <c.icon size={20} className={c.alert ? 'text-[#FF6D5C]' : 'text-[#0868E9]'} />
              <ArrowLeft size={16} className="text-slate-300 transition group-hover:-translate-x-0.5 group-hover:text-[#0868E9]" />
            </div>
            <p className="text-2xl font-extrabold text-[#102E70]">{(c.value || 0).toLocaleString('en-US')}</p>
            <p className="mt-1 text-sm text-slate-600">{c.label}</p>
            {c.sub && <p className="mt-0.5 text-xs text-slate-400">{c.sub}</p>}
          </Link>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">قيمة الحجوزات المؤكدة</p>
          <p className="mt-1 text-xl font-extrabold text-[#102E70]">{formatSAR(o.confirmed_value)}</p>
          <p className="mt-0.5 text-xs text-slate-400">قيمة الحجوزات، وليست مبالغ محصّلة</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">عارضون / منظمون</p>
          <p className="mt-1 text-xl font-extrabold text-[#102E70]">{o.exhibitors || 0} / {o.organizers || 0}</p>
          <p className="mt-0.5 text-xs text-slate-400">{o.suspended_users || 0} حساب موقوف</p>
        </div>
        <Link href="/admin/newsletter" className="rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-md">
          <p className="text-sm text-slate-500">مشتركو النشرة</p>
          <p className="mt-1 text-xl font-extrabold text-[#102E70]">{o.newsletter || 0}</p>
          <p className="mt-0.5 text-xs text-slate-400">{o.exhibitions_admin_hidden || 0} معرض مخفي من الإدارة</p>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="بانتظار الاعتماد" action={<Link href="/admin/organizations?status=pending" className="text-sm font-semibold text-[#0868E9]">الكل</Link>}>
          {pendingOrgs?.length ? (
            <ul className="divide-y divide-slate-100">
              {pendingOrgs.map(org => (
                <li key={org.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#102E70]">{org.name}</p>
                    <p className="truncate text-xs text-slate-500">{org.contact_email || 'بدون بريد'} · سجّلت {formatDateTime(org.created_at)}</p>
                  </div>
                  <OrganizationActions id={org.id} name={org.name} status={org.approval_status} />
                </li>
              ))}
            </ul>
          ) : <EmptyState text="لا توجد جهات بانتظار الاعتماد." />}
        </Panel>

        <Panel title="آخر الحجوزات" action={<Link href="/admin/bookings" className="text-sm font-semibold text-[#0868E9]">الكل</Link>}>
          {latestBookings?.length ? (
            <TableWrap>
              <table className="w-full min-w-[480px]">
                <thead className="bg-slate-50"><tr><th className={th}>الرقم</th><th className={th}>المعرض</th><th className={th}>المبلغ</th><th className={th}>الحالة</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(latestBookings as unknown as BookingRow[]).map(b => {
                    const s = BOOKING_STATUS[b.status] || BOOKING_STATUS.pending
                    return (
                      <tr key={b.id}>
                        <td className={`${td} font-mono text-xs`} dir="ltr">{b.booking_reference}</td>
                        <td className={td}><span className="line-clamp-1">{one(b.exhibitions)?.title || '—'}</span><span className="text-xs text-slate-400">بوث {one(b.booths)?.booth_number || '—'}</span></td>
                        <td className={`${td} whitespace-nowrap`}>{formatSAR(b.total_amount)}</td>
                        <td className={td}><StatusBadge {...s} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableWrap>
          ) : <EmptyState text="لا توجد حجوزات بعد." />}
        </Panel>

        <Panel title="آخر إجراءات الإدارة" action={<Link href="/admin/audit" className="text-sm font-semibold text-[#0868E9]">السجل</Link>}>
          {latestAudit?.length ? (
            <ul className="divide-y divide-slate-100">
              {(latestAudit as AuditRow[]).map(a => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 truncate text-slate-700">
                    <b className="text-[#102E70]">{AUDIT_ACTION[a.action] || a.action}</b>
                    {(a.details?.name || a.details?.title || a.details?.email) && <> · {a.details?.name || a.details?.title || a.details?.email}</>}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">{formatDateTime(a.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState text="لا توجد إجراءات مسجلة بعد." />}
        </Panel>
      </div>
    </>
  )
}
