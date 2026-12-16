import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ExternalLink, FileText } from 'lucide-react'
import { one, requirePlatformAdmin, getAdminAccess } from '@/lib/admin'
import { EXHIBITION_STATUS, REVIEW_STATUS, formatDate, formatDateTime, statusLabel } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { localePath, tr } from '@/lib/i18n'
import { PageHeader, Panel, StatusBadge } from '@/components/admin/AdminUI'
import ExportBookingsLink from '@/components/bookings/ExportBookingsLink'
import { ExhibitionActions, ExhibitionReviewActions } from '@/components/admin/AdminActions'
import HallPreviewButton from '@/components/hall/HallPreviewButton'
import { PaymentTermsForm } from '@/components/admin/PaymentAdmin'
import { AdminBookingList, loadAdminBookings } from '@/components/admin/AdminBookingList'
import { cityLabel } from '@/lib/saudi-regions'

type Props = { params: Promise<{ id: string }> }

type Docs = {
  cr_number: string; cr_file: string; license_number: string; license_file: string; license_expiry: string
  venue_proof_file: string; municipal_permit_file: string; updated_at: string
}

export default async function AdminExhibitionDetail({ params }: Props) {
  const { id } = await params
  const { supabase } = await requirePlatformAdmin()
  const access = await getAdminAccess(supabase)
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  const [{ data: ex }, { data: docsRow }, bookings] = await Promise.all([
    supabase.from('exhibitions')
      .select('id, organization_id, title, category, city, venue, start_date, end_date, status, review_status, review_note, reviewed_at, admin_hidden, booking_management, deposit_percent, deposit_due_days, balance_due_days, organizations(name, approval_status, contact_email, phone), booths(count)')
      .eq('id', id).maybeSingle(),
    supabase.from('exhibition_documents').select('*').eq('exhibition_id', id).maybeSingle(),
    loadAdminBookings(supabase, { exhibitionId: id }),
  ])
  if (!ex) notFound()
  const docs = docsRow as Docs | null

  // Short-lived links: the bucket is private and the admin reads through their own session
  const files = docs ? [
    { label: L('السجل التجاري', 'Commercial registration'), path: docs.cr_file },
    { label: L('شهادة الترخيص', 'License certificate'), path: docs.license_file },
    { label: L('إثبات حجز الموقع', 'Venue booking proof'), path: docs.venue_proof_file },
    { label: L('التصريح البلدي', 'Municipal permit'), path: docs.municipal_permit_file },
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
        <ArrowRight size={16} className="ltr:-scale-x-100" />{L('المعارض', 'Exhibitions')}
      </Link>
      <PageHeader title={ex.title as string} description={`${cityLabel(ex.city as string, lang)} · ${ex.venue} · ${formatDate(ex.start_date as string, lang)} ${L('إلى', 'to')} ${formatDate(ex.end_date as string, lang)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={statusLabel(review, lang)} tone={review.tone} />
          <StatusBadge label={statusLabel(status, lang)} tone={status.tone} />
          {ex.admin_hidden && <StatusBadge label={L('مخفي من الإدارة', 'Hidden by admin')} tone="red" />}
          <ExportBookingsLink exhibitionId={ex.id as string} label={L('تصدير الحاجزين Excel', 'Export bookers to Excel')} />
        </div>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title={L('الوثائق', 'Documents')}>
            {docs ? (
              <>
                <div className={row}><span className="text-sm text-slate-500">{L('رقم السجل التجاري', 'Commercial registration no.')}</span><span dir="ltr" className="font-mono text-sm font-bold text-[#102E70]">{docs.cr_number}</span></div>
                <div className={row}><span className="text-sm text-slate-500">{L('رقم الترخيص', 'License no.')}</span><span dir="ltr" className="font-mono text-sm font-bold text-[#102E70]">{docs.license_number}</span></div>
                <div className={row}>
                  <span className="text-sm text-slate-500">{L('انتهاء الترخيص', 'License expiry')}</span>
                  <span className={`text-sm font-bold ${licenseShort ? 'text-red-600' : 'text-[#102E70]'}`}>
                    {formatDate(docs.license_expiry, lang)}{licenseShort && L(' · قبل نهاية المعرض', ' · before the exhibition ends')}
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
                      <span key={f.label} className="flex h-12 items-center gap-2 rounded-xl px-3 text-sm text-red-600 ring-1 ring-red-200">{f.label}: {L('الملف غير متاح', 'file not available')}</span>
                    )
                  })}
                </div>
                <p className="px-5 pb-4 text-xs text-slate-400">{L('آخر تحديث للوثائق:', 'Documents last updated:')} {formatDateTime(docs.updated_at, lang)} · {L('الروابط صالحة 10 دقائق.', 'Links are valid for 10 minutes.')}</p>
              </>
            ) : (
              <p className="px-5 py-10 text-center text-sm text-slate-500">{L('المنظم ما رفع وثائق لهذا المعرض.', "The organizer hasn't uploaded documents for this exhibition.")}</p>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title={L('القرار', 'Decision')}>
            <div className="space-y-3 p-5">
              {ex.review_note && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{L('آخر سبب رفض:', 'Last rejection reason:')} {ex.review_note as string}</p>}
              {!access.can.exhibitions ? <p className="text-sm text-slate-500">{L('القرار لمن عنده صلاحية المعارض.', 'Decisions need the exhibitions permission.')}</p> : docs ? <ExhibitionReviewActions id={ex.id as string} title={ex.title as string} status={ex.review_status as string} />
                : <p className="text-sm text-slate-500">{L('ينتظر رفع الوثائق.', 'Waiting for documents.')}</p>}
              <div className="border-t border-slate-100 pt-3">
                {access.can.exhibitions && <ExhibitionActions id={ex.id as string} title={ex.title as string} adminHidden={!!ex.admin_hidden} />}
              </div>
            </div>
          </Panel>
          {ex.booking_management === 'platform' && (
            <Panel title={L('شروط الدفع (يديره فريق بوث هب)', 'Payment terms (managed by Booth Hub)')}>
              <div className="p-5">
                <p className="mb-4 text-sm text-slate-600">{L('العارض يحوّل العربون بعد قبول طلبه ليتأكد الحجز، والباقي قبل بداية المعرض. التغيير ينطبق على الطلبات التي تُقبل بعده.', 'The exhibitor transfers the deposit after acceptance to confirm the booking, and the rest before the start. Changes apply to requests accepted afterwards.')}</p>
                {access.can.payments ? <PaymentTermsForm exhibitionId={ex.id as string} depositPercent={Number(ex.deposit_percent) || 30} depositDueDays={Number(ex.deposit_due_days) || 3} balanceDueDays={Number(ex.balance_due_days ?? 7)} />
                  : <p className="text-sm text-slate-700">{L(`العربون ${ex.deposit_percent}% خلال ${ex.deposit_due_days} أيام، والباقي قبل المعرض بـ ${ex.balance_due_days} أيام.`, `Deposit ${ex.deposit_percent}% within ${ex.deposit_due_days} days; the rest ${ex.balance_due_days} days before the start.`)}</p>}
              </div>
            </Panel>
          )}
          <Panel title={L('المنظم', 'Organizer')}>
            <div className="space-y-1 p-5 text-sm">
              <Link href={`/admin/organizations/${ex.organization_id}`} className="font-bold text-[#102E70] hover:text-[#0868E9]">{org?.name || '—'}</Link>
              {org?.contact_email && <p className="text-slate-500">{org.contact_email}</p>}
              {/\d/.test(org?.phone || '') && <p dir="ltr" className={`${lang === 'en' ? 'text-left' : 'text-right'} text-slate-500`}>{org?.phone}</p>}
              <p className="pt-2 text-slate-500">{L('البوثات المضافة:', 'Booths added:')} {booths}</p>
              <p className="text-slate-500">
                {L('مؤكد:', 'Confirmed:')} {bookings.rows.filter(b => b.status === 'confirmed').length}
                {' · '}{L('قيد المراجعة:', 'Under review:')} {bookings.rows.filter(b => b.status === 'pending').length}
              </p>
              {booths > 0 && <div className="pt-2"><HallPreviewButton exhibitionId={ex.id as string} title={ex.title as string} /></div>}
              {ex.status === 'published' && (
                <Link href={localePath(lang, `/explore/${ex.id}`)} target="_blank" className="inline-flex h-10 items-center gap-1.5 font-semibold text-[#0868E9]">{L('صفحة المعرض', 'Exhibition page')}<ExternalLink size={14} /></Link>
              )}
            </div>
          </Panel>
        </div>
      </div>

      <div className="mt-5">
        <Panel title={L(`الحاجزون (${bookings.rows.length})`, `Bookings (${bookings.rows.length})`)}>
          <AdminBookingList rows={bookings.rows} urls={bookings.urls} lang={lang} show="exhibitor" />
        </Panel>
      </div>
    </>
  )
}
