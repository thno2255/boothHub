import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react'
import { getExhibitions } from '@/app/actions/exhibitions'
import { getExhibitionImage } from '@/lib/utils'
import { isBookingClosed } from '@/lib/exhibition-dates'
import { formatDate } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { dirOf, tr } from '@/lib/i18n'
import { cityLabel } from '@/lib/saudi-regions'

export const dynamic = 'force-dynamic'

export default async function ChooseExhibitionPage() {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const exhibitions = (await getExhibitions()).filter(e => !isBookingClosed(e))
  return (
    <div className="min-h-screen bg-slate-50 text-start dark:bg-slate-950" dir={dirOf(lang)}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-3 sm:px-6">
          <Link href="/dashboard/exhibitor" className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0868E9] dark:text-slate-300">
            <ArrowRight size={16} className="ltr:-scale-x-100" />{L('لوحتي', 'My dashboard')}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h1 className="text-xl font-extrabold text-[#102E70] dark:text-white sm:text-2xl">{L('اختر المعرض', 'Choose an exhibition')}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{L('المعارض المفتوحة للحجز الآن.', 'Exhibitions open for booking now.')}</p>
        {exhibitions.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">{L('لا توجد معارض مفتوحة للحجز الآن. اشترك في النشرة البريدية ليصلك جديد المعارض.', 'No exhibitions are open for booking right now. Subscribe to the newsletter to hear about new ones.')}</p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {exhibitions.map(e => (
              <Link key={e.id} href={`/dashboard/exhibitor/book/${e.id}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                <div className="relative h-36 bg-slate-100">
                  <Image src={getExhibitionImage(e)} alt="" fill className="object-cover" sizes="(max-width: 640px) 100vw, 33vw" />
                </div>
                <div className="space-y-1.5 p-4">
                  <h2 className="font-bold text-[#102E70] group-hover:text-[#0868E9] dark:text-white">{e.title}</h2>
                  <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{cityLabel(e.city, lang)} · {e.venue}</p>
                  <p className="flex items-center gap-1 text-sm text-slate-500"><CalendarDays size={14} />{formatDate(e.start_date, lang)}</p>
                  <p className="text-sm font-semibold text-emerald-600">{e.available_booths ?? 0} {L('بوث متاح', (e.available_booths ?? 0) === 1 ? 'booth available' : 'booths available')}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
