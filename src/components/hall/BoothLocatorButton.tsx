'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { Loader2, MapPin, X } from 'lucide-react'
import { getHallScene, type HallScene } from '@/app/actions/floorplan'
import { dirOf, tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

const Hall3D = dynamic(() => import('@/components/hall/Hall3D'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center"><Loader2 size={28} className="animate-spin text-[#0868E9]" /></div>,
})

/** Opens the exhibition hall in 3D with the exhibitor's booth marked and walking directions. */
export default function BoothLocatorButton({ exhibitionId, boothId, title }: { exhibitionId: string; boothId: string; title: string }) {
  const lang = useLang()
  const [open, setOpen] = useState(false)
  const [scene, setScene] = useState<HallScene | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const show = async () => {
    setOpen(true)
    if (scene !== undefined) return
    try {
      setScene(await getHallScene(exhibitionId))
    } catch {
      setError(tr(lang, 'تعذّر تحميل مخطط القاعة', 'Couldn’t load the hall plan'))
    }
  }

  const mine = scene?.booths.find(b => b.id === boothId)

  return (
    <>
      <button type="button" onClick={show}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#EDF5FF] px-3 text-sm font-bold text-[#0868E9] hover:bg-[#dcebff]">
        <MapPin size={15} />{tr(lang, 'موقعي في المعرض', 'My spot in the exhibition')}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={tr(lang, `موقعك في ${title}`, `Your spot in ${title}`)}>
          <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white sm:h-[80vh] sm:rounded-3xl" dir={dirOf(lang)}>
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-[#102E70]">{title}</h3>
                {mine && <p className="mt-1 text-sm text-[#B4382B]">{tr(lang, `بوثك ${mine.number}. اضغط «دُلّني على بوثي» لترى الطريق من المدخل.`, `Your booth is ${mine.number}. Tap “Guide me to my booth” to see the way from the entrance.`)}</p>}
                {scene && !mine && <p className="mt-1 text-sm text-slate-500">{tr(lang, 'لم نجد البوث في مخطط القاعة الحالي.', 'We couldn’t find the booth on the current hall plan.')}</p>}
              </div>
              <button type="button" onClick={() => setOpen(false)} className="-m-2 rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label={tr(lang, 'إغلاق', 'Close')}><X size={20} /></button>
            </div>
            {error ? (
              <p className="flex flex-1 items-center justify-center text-sm text-red-600">{error}</p>
            ) : scene === undefined ? (
              <div className="flex flex-1 items-center justify-center"><Loader2 size={28} className="animate-spin text-[#0868E9]" /></div>
            ) : !scene || !scene.hasFloorplan ? (
              <p className="flex flex-1 items-center justify-center px-6 text-center text-sm text-slate-500">
                {tr(lang, 'لم يرسم المنظم مخطط القاعة لهذا المعرض، لذلك لا يمكن عرض الموقع.', 'The organizer hasn’t drawn the hall plan for this exhibition, so we can’t show the location.')}
                {mine ? tr(lang, ` رقم بوثك ${mine.number}.`, ` Your booth number is ${mine.number}.`) : ''}
              </p>
            ) : (
              <Hall3D className="min-h-0 flex-1" scene={scene} highlightBoothIds={[boothId]} selectedBoothId={boothId} />
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
