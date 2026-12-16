import { Download } from 'lucide-react'
import { ilikeTerm, readListParams, requirePlatformAdmin } from '@/lib/admin'
import { formatDate } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { EmptyState, PageHeader, Pagination, Panel, SearchBox, StatusBadge, TableWrap, td, th } from '@/components/admin/AdminUI'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AdminNewsletter({ searchParams }: Props) {
  const { supabase } = await requirePlatformAdmin()
  const p = await readListParams(searchParams, 50)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  let query = supabase
    .from('newsletter_subscribers')
    .select('id, email, status, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(p.from, p.to)
  if (p.q) query = query.ilike('email', ilikeTerm(p.q))
  const { data: rows, count } = await query

  return (
    <>
      <PageHeader title={L('النشرة البريدية', 'Newsletter')} description={L('المشتركون من نموذج أسفل الموقع.', 'Subscribers from the form at the bottom of the site.')}>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <SearchBox placeholder={L('ابحث بالبريد', 'Search by email')} q={p.q} />
          <a href="/admin/newsletter/export" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0868E9] px-4 text-sm font-bold text-white hover:bg-[#075ad0]">
            <Download size={16} />
            {L('تصدير CSV', 'Export CSV')}
          </a>
        </div>
      </PageHeader>
      <Panel>
        {rows?.length ? (
          <TableWrap>
            <table className="w-full min-w-[480px]">
              <thead className="bg-slate-50"><tr><th className={th}>{L('البريد', 'Email')}</th><th className={th}>{L('تاريخ الاشتراك', 'Subscribed on')}</th><th className={th}>{L('الحالة', 'Status')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(r => (
                  <tr key={r.id}>
                    <td className={`${td} ${lang === 'en' ? 'text-left' : 'text-right'}`} dir="ltr">{r.email}</td>
                    <td className={`${td} text-xs`}>{formatDate(r.created_at, lang)}</td>
                    <td className={td}>{r.status === 'active' ? <StatusBadge label={L('مشترك', 'Subscribed')} tone="green" /> : <StatusBadge label={L('ألغى الاشتراك', 'Unsubscribed')} tone="slate" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <EmptyState text={p.q ? L('لا توجد نتائج لبحثك.', 'No results for your search.') : L('لا يوجد مشتركون بعد.', 'No subscribers yet.')} />}
        <Pagination base="/admin/newsletter" page={p.page} total={count || 0} pageSize={p.pageSize} keep={{ q: p.q }} />
      </Panel>
    </>
  )
}
