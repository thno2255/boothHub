import { requirePlatformAdmin, readListParams, getAdminAccess } from '@/lib/admin'
import { formatDateTime } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, StatusBadge } from '@/components/admin/AdminUI'
import { MarkHandledButton } from '@/components/admin/MarkHandledButton'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const TOPICS: Record<string, string> = { general: 'استفسار عام', exhibitor: 'حجز بوث', organizer: 'تنظيم معرض', managed_service: 'خدمة إدارة الحجوزات', technical: 'مشكلة تقنية', other: 'أخرى' }
const TOPICS_EN: Record<string, string> = { general: 'General question', exhibitor: 'Booking a booth', organizer: 'Running an exhibition', managed_service: 'Managed bookings service', technical: 'Technical issue', other: 'Other' }

export default async function AdminMessages({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const p = await readListParams(searchParams)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  let q = supabase.from('contact_messages').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(p.from, p.to)
  if (p.status === 'open') q = q.is('handled_at', null)
  else if (p.status === 'handled') q = q.not('handled_at', 'is', null)
  const { data: rows, count } = await q
  type Msg = { id: string; name: string; email: string; phone: string | null; topic: string; message: string; handled_at: string | null; created_at: string }

  return (
    <>
      <PageHeader title={L('رسائل التواصل', 'Messages')} description={L('الرسائل من صفحة «تواصل معنا». الرد يكون من بريدك على عنوان المرسل.', 'Messages from the Contact us page. Reply from your own email to the sender’s address.')} />
      <FilterTabs base="/admin/messages" current={p.status} options={[{ value: '', label: L('الكل', 'All') }, { value: 'open', label: L('بانتظار الرد', 'Awaiting reply') }, { value: 'handled', label: L('تم الرد', 'Replied') }]} />
      <Panel>
        {rows?.length ? (
          <ul className="divide-y divide-slate-100">
            {(rows as Msg[]).map(m => (
              <li key={m.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-[#102E70]">{m.name}</b>
                    <StatusBadge label={(lang === 'en' ? TOPICS_EN : TOPICS)[m.topic] || m.topic} tone="blue" />
                    {m.handled_at ? <StatusBadge label={L('تم الرد', 'Replied')} tone="green" /> : <StatusBadge label={L('بانتظار الرد', 'Awaiting reply')} tone="amber" />}
                  </div>
                  <span className="text-xs text-slate-400">{formatDateTime(m.created_at, lang)}</span>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{m.message}</p>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent(L('رد من بوث هب', 'Reply from Booth Hub'))}`} className="font-semibold text-[#0868E9]" dir="ltr">{m.email}</a>
                  {m.phone && <a href={`tel:${m.phone}`} className="text-slate-500" dir="ltr">{m.phone}</a>}
                  {access.can.messages && <MarkHandledButton id={m.id} handled={!!m.handled_at} />}
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState text={L('لا توجد رسائل في هذه القائمة.', 'No messages in this list.')} />}
        <Pagination base="/admin/messages" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ status: p.status }} />
      </Panel>
    </>
  )
}
