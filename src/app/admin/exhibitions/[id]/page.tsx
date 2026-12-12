import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ExternalLink, FileText } from 'lucide-react'
import { one, requirePlatformAdmin } from '@/lib/admin'
import { EXHIBITION_STATUS, REVIEW_STATUS, formatDate, formatDateTime } from '@/lib/format'
import { PageHeader, Panel, StatusBadge } from '@/components/admin/AdminUI'
import { ExhibitionActions, ExhibitionReviewActions } from '@/components/admin/AdminActions'
import HallPreviewButton from '@/components/HallPreviewButton'

type Props = { params: Promise<{ id: string }> }

type Docs = {
  cr_number: string; cr_file: string; license_number: string; license_file: string; license_expiry: string
  venue_proof_file: string; municipal_permit_file: string; updated_at: string
}

export default async function AdminExhibitionDetail({ params }: Props) {
  const { id } = await params
  const { supabase } = await requirePlatformAdmin()

  const [{ data: ex }, { data: docsRow }] = await Promise.all([
    supabase.from('exhibitions')
      .select('id, title, category, city, venue, start_date, end_date, status, review_status, review_note, reviewed_at, admin_hidden, organizations(name, approval_status, contact_email, phone), booths(count)')
      .eq('id', id).maybeSingle(),
    supabase.from('exhibition_documents').select('*').eq('exhibition_id', id).maybeSingle(),
  ])
  if (!ex) notFound()
  const docs = docsRow as Docs | null

  // Short-lived links: the bucket is private and the admin reads through their own session
  const files = docs ? [
    { label: 'السجل التجاري', path: docs.cr_file },
    { label: 'شهادة الترخيص', path: docs.license_file },
    { label: 'إثبات حجز الموقع', path: docs.venue_proof_file },
    { label: 'التصريح البلدي', path: docs.municipal_permit_file },
  ] : []
  const { data: signed } = files.length
    ? await supabase.storage.from('documents').createSignedUrls(files.map(f => f.path), 600)
    : { data: [] }

  const org = one(ex.organizations as unknown as { name: string; approval_status: string; contact_email: string | null; phone: string | null } | null)
  const booths = (ex.booths as unknown as { count: number }[] | null)?.[0]?.count ?? 0
  const review = REVIEW_STATUS[ex.review_status as string] || REVIEW_STATUS.pending
  const status = EXHIBITION_STATUS[ex.status as string] || EXHIBITION_STATUS.draft
  const licenseShort = docs && docs.license_expiry < (ex.end_date as string)

  const row = 'flex flex-col gap-0.5 border-b border-slate-100 px-5 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between'

  return (
    <>
      <Link href="/admin/exhibitions?status=review" className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#0868E9]">
        <ArrowRight size={16} />المعارض
      </Link>
      <PageHeader title={ex.title as string} description={`${ex.city} · ${ex.venue} · ${formatDate(ex.start_date as string)} إلى ${formatDate(ex.end_date as string)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge {...review} />
          <StatusBadge {...status} />
          {ex.admin_hidden && <StatusBadge label="مخفي من الإدارة" tone="red" />}
        </div>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title="الوثائق">
            {docs ? (
              <>
                <div className={row}><span className="text-sm text-slate-500">رقم السجل التجاري</span><span dir="ltr" className="font-mono text-sm font-bold text-[#102E70]">{docs.cr_number}</span></div>
                <div className={row}><span className="text-sm text-slate-500">رقم الترخيص</span><span dir="ltr" className="font-mono text-sm font-bold text-[#102E70]">{docs.license_number}</span></div>
                <div className={row}>
                  <span className="text-sm text-slate-500">انتهاء الترخيص</span>
                  <span className={`text-sm font-bold ${licenseShort ? 'text-red-600' : 'text-[#102E70]'}`}>
                    {formatDate(docs.license_expiry)}{licenseShort && ' · قبل نهاية المعرض'}
                  </span>
                </div>
                <div className="grid gap-2 p-5 sm:grid-cols-2">
                  {files.map((f, i) => {
                    const url = signed?.[i]?.signedUrl
                    return url ? (
                      <a key={f.label} href={url} target="_blank" rel="noreferrer"
                        className="flex h-12 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#102E70] ring-1 ring-slate-200 hover:bg-[#EDF5FF]">
                        <FileText size={18} className="text-[#0868E9]" /><span className="flex-1">{f.label}</span><ExternalLink size={14} className="text-slate-400" />
                      </a>
                    ) : (
                      <span key={f.label} className="flex h-12 items-center gap-2 rounded-xl px-3 text-sm text-red-600 ring-1 ring-red-200">{f.label}: الملف غير متاح</span>
                    )
                  })}
                </div>
                <p className="px-5 pb-4 text-xs text-slate-400">آخر تحديث للوثائق: {formatDateTime(docs.updated_at)} · الروابط صالحة 10 دقائق.</p>
              </>
            ) : (
              <p className="px-5 py-10 text-center text-sm text-slate-500">المنظم ما رفع وثائق لهذا المعرض.</p>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="القرار">
            <div className="space-y-3 p-5">
              {ex.review_note && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">آخر سبب رفض: {ex.review_note as string}</p>}
              {docs ? <ExhibitionReviewActions id={ex.id as string} title={ex.title as string} status={ex.review_status as string} />
                : <p className="text-sm text-slate-500">ينتظر رفع الوثائق.</p>}
              <div className="border-t border-slate-100 pt-3">
                <ExhibitionActions id={ex.id as string} title={ex.title as string} adminHidden={!!ex.admin_hidden} />
              </div>
            </div>
          </Panel>
          <Panel title="المنظم">
            <div className="space-y-1 p-5 text-sm">
              <p className="font-bold text-[#102E70]">{org?.name || '—'}</p>
              {org?.contact_email && <p className="text-slate-500">{org.contact_email}</p>}
              {/\d/.test(org?.phone || '') && <p dir="ltr" className="text-right text-slate-500">{org?.phone}</p>}
              <p className="pt-2 text-slate-500">البوثات المضافة: {booths}</p>
              {booths > 0 && <div className="pt-2"><HallPreviewButton exhibitionId={ex.id as string} title={ex.title as string} /></div>}
              {ex.status === 'published' && (
                <Link href={`/explore/${ex.id}`} target="_blank" className="inline-flex h-10 items-center gap-1.5 font-semibold text-[#0868E9]">صفحة المعرض<ExternalLink size={14} /></Link>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
