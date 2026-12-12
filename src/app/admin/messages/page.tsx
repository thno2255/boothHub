import { requirePlatformAdmin, readListParams } from '@/lib/admin'
import { formatDateTime } from '@/lib/format'
import { EmptyState, FilterTabs, PageHeader, Pagination, Panel, StatusBadge } from '@/components/admin/AdminUI'
import { MarkHandledButton } from '@/components/admin/MarkHandledButton'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const TOPICS: Record<string, string> = { general: 'استفسار عام', exhibitor: 'حجز بوث', organizer: 'تنظيم معرض', managed_service: 'خدمة إدارة الحجوزات', technical: 'مشكلة تقنية', other: 'أخرى' }

export default async function AdminMessages({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams)
  let q = supabase.from('contact_messages').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(p.from, p.to)
  if (p.status === 'open') q = q.is('handled_at', null)
  else if (p.status === 'handled') q = q.not('handled_at', 'is', null)
  const { data: rows, count } = await q
  type Msg = { id: string; name: string; email: string; phone: string | null; topic: string; message: string; handled_at: string | null; created_at: string }

  return (
    <>
      <PageHeader title="رسائل التواصل" description="الرسائل من صفحة «تواصل معنا». الرد يكون من بريدك على عنوان المرسل." />
      <FilterTabs base="/admin/messages" current={p.status} options={[{ value: '', label: 'الكل' }, { value: 'open', label: 'بانتظار الرد' }, { value: 'handled', label: 'تم الرد' }]} />
      <Panel>
        {rows?.length ? (
          <ul className="divide-y divide-slate-100">
            {(rows as Msg[]).map(m => (
              <li key={m.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-[#102E70]">{m.name}</b>
                    <StatusBadge label={TOPICS[m.topic] || m.topic} tone="blue" />
                    {m.handled_at ? <StatusBadge label="تم الرد" tone="green" /> : <StatusBadge label="بانتظار الرد" tone="amber" />}
                  </div>
                  <span className="text-xs text-slate-400">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{m.message}</p>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent('رد من بوث هب')}`} className="font-semibold text-[#0868E9]" dir="ltr">{m.email}</a>
                  {m.phone && <a href={`tel:${m.phone}`} className="text-slate-500" dir="ltr">{m.phone}</a>}
                  <MarkHandledButton id={m.id} handled={!!m.handled_at} />
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState text="لا توجد رسائل في هذه القائمة." />}
        <Pagination base="/admin/messages" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ status: p.status }} />
      </Panel>
    </>
  )
}
