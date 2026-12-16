import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react'
import Floorplan from '@/components/hall/Floorplan'
import { getExhibitionById } from '@/app/actions/exhibitions'
import { createClient } from '@/lib/supabase/server'
import { isBookingClosed } from '@/lib/exhibition-dates'
import { formatDate } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { dirOf, localePath, tr } from '@/lib/i18n'
import { cityLabel } from '@/lib/saudi-regions'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ booth?: string }> }

export default async function BookBoothPage({ params, searchParams }: Props) {
  const { id } = await params
  const { booth } = await searchParams
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(`/dashboard/exhibitor/book/${id}${booth ? `?booth=${booth}` : ''}`)}`)

  const { data: profile } = await supabase.from('profiles').select('account_type').eq('id', user.id).maybeSingle()
  if (profile?.account_type === 'organizer') redirect(localePath(lang, `/explore/${id}`))

  const exhibition = await getExhibitionById(id, { publicOnly: true })
  if (!exhibition) notFound()
  const closed = isBookingClosed(exhibition)

  return (
    <div className="min-h-screen bg-slate-50 text-start dark:bg-slate-950" dir={dirOf(lang)}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard/exhibitor/book" className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0868E9] dark:text-slate-300">
            <ArrowRight size={16} className="ltr:-scale-x-100" />{L('المعارض', 'Exhibitions')}
          </Link>
          <Link href="/dashboard/exhibitor" className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-bold text-[#0868E9] ring-1 ring-[#0868E9]/30">{L('حجوزاتي', 'My bookings')}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-xl font-extrabold text-[#102E70] dark:text-white sm:text-2xl">{lang === 'en' ? <>Book your booth at “{exhibition.title}”</> : <>احجز بوثك في «{exhibition.title}»</>}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1"><MapPin size={14} />{cityLabel(exhibition.city, lang)} · {exhibition.venue}</span>
            <span className="inline-flex items-center gap-1"><CalendarDays size={14} />{formatDate(exhibition.start_date, lang)} {L('إلى', 'to')} {formatDate(exhibition.end_date, lang)}</span>
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {closed
              ? L('انتهى وقت الحجز لأن المعرض بدأ.', 'Booking has closed because the exhibition has started.')
              : exhibition.booking_management === 'platform'
                ? L('اختر بوثاً متاحاً (أخضر)، وأرفق وثيقة نشاطك، وأرسل الطلب. يراجع فريق بوث هب وثائقك، وبعد القبول تدفع العربون أو المبلغ كاملاً ليتأكد الحجز.', 'Pick an available booth (green), attach your business document and send the request. The Booth Hub team reviews your documents; once accepted, pay the deposit or the full amount to confirm the booking.')
                : L('اختر بوثاً متاحاً (أخضر)، وأرفق وثيقة نشاطك، وأرسل الطلب، وسيصلك بريد بقرار المنظم.', 'Pick an available booth (green), attach your business document and send the request. We’ll email you the organizer’s decision.')}
          </p>
        </div>
        <Floorplan exhibitionId={exhibition.id} bookingClosed={closed} hasFloorplan={exhibition.has_floorplan !== false} mode="book" initialBoothId={booth} managed={exhibition.booking_management === 'platform'} />
      </main>
    </div>
  )
}
