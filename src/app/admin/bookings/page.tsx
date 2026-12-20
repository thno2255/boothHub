import Link from 'next/link'
import { ilikeTerm, one, readListParams, requirePlatformAdmin, type BookingRow, getAdminAccess } from '@/lib/admin'
import { BOOKING_STATUS, PAYMENT_STAGE, formatDate, formatDateTime, formatSAR, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { BankAccountForm, ManagedBookingActions, PaymentReviewActions } from '@/components/admin/PaymentAdmin'
import ExportBookingsLink from '@/components/bookings/ExportBookingsLink'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'
import type { BankAccount } from '@/app/actions/payments'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

type PaymentBookingRow = BookingRow & {
  exhibitor_id: string
  exhibition_id: string
  payment_stage: string
  deposit_amount: number | null
  deposit_due_at: string | null
  balance_due_date: string | null
  amount_paid: number
}

type ReceiptRow = {
  id: string; kind: 'deposit' | 'balance' | 'full'; amount: number; created_at: string
  bookings: { booking_reference: string; contact_name: string; organization_name: string | null; total_amount: number
    exhibitions: { title: string } | { title: string }[] | null; booths: { booth_number: string } | { booth_number: string }[] | null } | null
}

const todayRiyadh = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())

export default async function AdminBookings({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const p = await readListParams(searchParams)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const view = p.status === 'payments' || p.status === 'overdue' ? p.status : 'list'

  const overdueFilter = `and(payment_stage.eq.awaiting_deposit,deposit_due_at.lt.${new Date().toISOString()}),and(payment_stage.eq.deposit_paid,balance_due_date.lt.${todayRiyadh()})`

  const [{ data: bank }, { count: receiptsCount }, { count: overdueCount }] = await Promise.all([
    supabase.from('platform_bank_account').select('bank_name, account_name, iban').maybeSingle(),
    // Only exhibitions the team runs: organizers check receipts for their own exhibitions (migration 028)
    supabase.from('booking_payments').select('id, bookings!inner(exhibitions!inner(booking_management))', { count: 'exact', head: true }).eq('status', 'submitted').eq('bookings.exhibitions.booking_management', 'platform'),
    supabase.from('bookings').select('id, exhibitions!inner(booking_management)', { count: 'exact', head: true }).in('status', ['pending', 'confirmed']).or(overdueFilter).eq('exhibitions.booking_management', 'platform'),
  ])

  let rows: PaymentBookingRow[] = []
  let receipts: ReceiptRow[] = []
  let count = 0
  if (view === 'payments') {
    const { data, count: c } = await supabase
      .from('booking_payments')
      .select('id, kind, amount, created_at, bookings!inner(booking_reference, contact_name, organization_name, total_amount, exhibitions!inner(title, booking_management), booths(booth_number))', { count: 'exact' })
      .eq('status', 'submitted')
      .eq('bookings.exhibitions.booking_management', 'platform')
      .order('created_at', { ascending: true })
      .range(p.from, p.to)
    receipts = (data || []) as unknown as ReceiptRow[]
    count = c || 0
  } else {
    let query = supabase
      .from('bookings')
      .select(`id, booking_reference, status, total_amount, created_at, organization_name, contact_name, contact_phone, exhibitor_id, exhibition_id, payment_stage, deposit_amount, deposit_due_at, balance_due_date, amount_paid, exhibitions${view === 'overdue' ? '!inner' : ''}(title, organizer_name, booking_management), booths(booth_number)`, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(p.from, p.to)
    if (view === 'overdue') query = query.in('status', ['pending', 'confirmed']).or(overdueFilter).eq('exhibitions.booking_management', 'platform')
    else if (p.status) query = query.eq('status', p.status)
    if (p.q) query = query.or(`booking_reference.ilike.${ilikeTerm(p.q)},contact_name.ilike.${ilikeTerm(p.q)},organization_name.ilike.${ilikeTerm(p.q)},contact_phone.ilike.${ilikeTerm(p.q)}`)
    const { data, count: c } = await query
    rows = (data || []) as unknown as PaymentBookingRow[]
    count = c || 0
  }

  return (
    <>
      <PageHeader title={L('الحجوزات', 'Bookings')} description={L('كل طلبات الحجز في المنصة. المعارض التي يديرها فريق بوث هب تُقبل ويُتابع دفعها من هنا، والباقي قرارها للمنظم.', 'Every booking request on the platform. Exhibitions the Booth Hub team manages are accepted and their payments tracked here; the rest are decided by the organizer.')}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {view !== 'payments' && <SearchBox placeholder={L('ابحث برقم الحجز أو اسم العارض', 'Search by booking reference or exhibitor name')} q={p.q} hidden={{ status: p.status }} />}
          <ExportBookingsLink label={L('تصدير Excel', 'Export to Excel')} />
        </div>
      </PageHeader>

      {!bank && (
        <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          {L('لم تُضف بيانات حساب التحويل بعد، فالعارض لن يعرف أين يحوّل العربون. أضفها من تبويب «إيصالات للمراجعة».', 'The transfer account isn’t set yet, so exhibitors won’t know where to send the deposit. Add it from the “Receipts to review” tab.')}
        </p>
      )}

      <FilterTabs base="/admin/bookings" current={p.status} keep={{ q: p.q }} options={[
        { value: '', label: L('الكل', 'All') },
        ...Object.entries(BOOKING_STATUS).map(([value, s]) => ({ value, label: statusLabel(s, lang) })),
        { value: 'payments', label: L('إيصالات للمراجعة', 'Receipts to review'), count: receiptsCount || 0 },
        { value: 'overdue', label: L('دفع متأخر', 'Overdue payments'), count: overdueCount || 0 },
      ]} />

      {view === 'payments' ? (
        <>
          <Panel>
            {receipts.length ? (
              <TableWrap>
                <table className="w-full min-w-[820px]">
                  <thead className="bg-slate-50">
                    <tr><th className={th}>{L('الحجز', 'Booking')}</th><th className={th}>{L('الدفعة', 'Payment')}</th><th className={th}>{L('وصل', 'Received')}</th><th className={th}></th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {receipts.map(r => {
                      const b = r.bookings
                      return (
                        <tr key={r.id}>
                          <td className={td}>
                            <p className="font-semibold text-[#102E70]">{one(b?.exhibitions ?? null)?.title || '—'}</p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono" dir="ltr">{b?.booking_reference}</span> · {L('بوث', 'Booth')} {one(b?.booths ?? null)?.booth_number || '—'} · {b?.organization_name || b?.contact_name}
                            </p>
                          </td>
                          <td className={td}>
                            <p className="font-bold">{formatSAR(r.amount, lang)}</p>
                            <p className="text-xs text-slate-500">{r.kind === 'deposit' ? L('العربون', 'Deposit') : r.kind === 'full' ? L('المبلغ كاملاً', 'Full amount') : L('باقي المبلغ', 'Remaining amount')} · {L('من', 'of')} {formatSAR(b?.total_amount, lang)}</p>
                          </td>
                          <td className={`${td} whitespace-nowrap text-xs`}>{formatDateTime(r.created_at, lang)}</td>
                          <td className={td}>{access.can.payments ? <PaymentReviewActions paymentId={r.id} reference={b?.booking_reference || ''} amount={Number(r.amount) || 0} /> : <span className="text-xs text-slate-400">{L('للاطلاع', 'View only')}</span>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </TableWrap>
            ) : <EmptyState text={L('لا توجد إيصالات بانتظار المراجعة.', 'No receipts waiting for review.')} />}
            <Pagination base="/admin/bookings" page={p.page} total={count} pageSize={p.pageSize} keep={{ status: p.status }} />
          </Panel>
          <div className="mt-6">
            <Panel title={L('حساب التحويل', 'Transfer account')}>
              <div className="p-5">
                <p className="mb-4 text-sm text-slate-600">{L('يظهر للعارض بعد قبول طلبه في معرض يديره فريق بوث هب، ويُرسل له في البريد.', 'Shown to exhibitors once their request in a team-managed exhibition is accepted, and sent in the email.')}</p>
                {access.can.payments ? <BankAccountForm current={(bank as BankAccount | null) || null} /> : bank ? <p className="text-sm text-slate-700">{bank.bank_name} · {bank.account_name} · <span dir="ltr" className="font-mono">{bank.iban}</span></p> : <p className="text-sm text-slate-500">{L('لم يُضف بعد.', 'Not set yet.')}</p>}
              </div>
            </Panel>
          </div>
        </>
      ) : (
        <Panel>
          {rows.length ? (
            <TableWrap>
              <table className="w-full min-w-[920px]">
                <thead className="bg-slate-50">
                  <tr><th className={th}>{L('الرقم', 'Reference')}</th><th className={th}>{L('المعرض والبوث', 'Exhibition and booth')}</th><th className={th}>{L('العارض', 'Exhibitor')}</th><th className={th}>{L('المبلغ', 'Amount')}</th><th className={th}>{L('التاريخ', 'Date')}</th><th className={th}>{L('الحالة', 'Status')}</th><th className={th}></th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map(b => {
                    const s = BOOKING_STATUS[b.status] || BOOKING_STATUS.pending
                    const managed = one(b.exhibitions)?.booking_management === 'platform'
                    const stage = PAYMENT_STAGE[b.payment_stage] || PAYMENT_STAGE.none
                    const active = b.status === 'pending' || b.status === 'confirmed'
                    return (
                      <tr key={b.id}>
                        <td className={`${td} font-mono text-xs`} dir="ltr">{b.booking_reference}</td>
                        <td className={td}>
                          <Link href={`/admin/exhibitions/${b.exhibition_id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{one(b.exhibitions)?.title || '—'}</Link>
                          <p className="text-xs text-slate-500">{L('بوث', 'Booth')} {one(b.booths)?.booth_number || '—'} · {one(b.exhibitions)?.organizer_name || '—'}</p>
                        </td>
                        <td className={td}>
                          <Link href={`/admin/users/${b.exhibitor_id}`} className="font-semibold text-[#102E70] hover:text-[#0868E9]">{b.organization_name || b.contact_name}</Link>
                          <p className="text-xs text-slate-500">{b.contact_name} · <span dir="ltr">{b.contact_phone}</span></p>
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          <p>{formatSAR(b.total_amount, lang)}</p>
                          {managed && b.payment_stage !== 'none' && (
                            <p className="text-xs text-slate-500">{L('المدفوع', 'Paid')} {formatSAR(b.amount_paid, lang)}</p>
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap text-xs`}>{formatDateTime(b.created_at, lang)}</td>
                        <td className={td}>
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge label={statusLabel(s, lang)} tone={s.tone} />
                            {managed && active && b.payment_stage !== 'none' && <StatusBadge label={statusLabel(stage, lang)} tone={stage.tone} />}
                            {managed && b.payment_stage === 'awaiting_deposit' && b.deposit_due_at && (
                              <span className="text-[11px] text-slate-500">{L('العربون قبل', 'Deposit by')} {formatDateTime(b.deposit_due_at, lang)}</span>
                            )}
                            {managed && b.payment_stage === 'deposit_paid' && b.balance_due_date && (
                              <span className="text-[11px] text-slate-500">{L('الباقي قبل', 'Balance by')} {formatDate(b.balance_due_date, lang)}</span>
                            )}
                          </div>
                        </td>
                        <td className={td}>
                          {managed && (
                            <div className="flex flex-col items-start gap-1.5">
                              <span className="text-[11px] font-bold text-[#0868E9]">{L('يديره فريق بوث هب', 'Managed by Booth Hub')}</span>
                              {active && (access.can.bookings || access.can.payments) && (
                                <ManagedBookingActions canDecide={access.can.bookings} canRecord={access.can.payments} id={b.id} reference={b.booking_reference} status={b.status} stage={b.payment_stage}
                                  total={Number(b.total_amount) || 0} depositAmount={b.deposit_amount == null ? null : Number(b.deposit_amount)} />
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableWrap>
          ) : <EmptyState text={p.q ? L('لا توجد نتائج لبحثك.', 'No results for your search.') : view === 'overdue' ? L('لا توجد مدفوعات متأخرة.', 'No overdue payments.') : L('لا توجد حجوزات في هذه القائمة.', 'No bookings in this list.')} />}
          <Pagination base="/admin/bookings" page={p.page} total={count} pageSize={p.pageSize} keep={{ q: p.q, status: p.status }} />
        </Panel>
      )}
    </>
  )
}
