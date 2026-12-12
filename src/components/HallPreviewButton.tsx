'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { Box, Loader2, X } from 'lucide-react'
import { getHallScene, type HallScene } from '@/app/actions/floorplan'

const Hall3D = dynamic(() => import('@/components/Hall3D'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center"><Loader2 size={28} className="animate-spin text-[#0868E9]" /></div>,
})

/** Read-only 3D view of an exhibition's hall, also for drafts (used on the admin review page). */
export default function HallPreviewButton({ exhibitionId, title }: { exhibitionId: string; title: string }) {
  const [open, setOpen] = useState(false)
  const [scene, setScene] = useState<HallScene | null | undefined>(undefined)

  const show = async () => {
    setOpen(true)
    if (scene === undefined) setScene(await getHallScene(exhibitionId).catch(() => null))
  }

  return (
    <>
      <button type="button" onClick={show} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#EDF5FF] px-3 text-sm font-bold text-[#0868E9] hover:bg-[#dcebff]">
        <Box size={15} />معاينة القاعة
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`قاعة ${title}`}>
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-white sm:h-[82vh] sm:rounded-3xl" dir="rtl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
              <h3 className="truncate text-base font-extrabold text-[#102E70]">قاعة «{title}»</h3>
              <button type="button" onClick={() => setOpen(false)} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="إغلاق"><X size={20} /></button>
            </div>
            {scene === undefined ? (
              <div className="flex flex-1 items-center justify-center"><Loader2 size={28} className="animate-spin text-[#0868E9]" /></div>
            ) : !scene || !scene.hasFloorplan ? (
              <p className="flex flex-1 items-center justify-center px-6 text-center text-sm text-slate-500">المنظم ما رسم مخطط القاعة لهذا المعرض للحين.</p>
            ) : (
              <Hall3D className="min-h-0 flex-1" scene={scene} />
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
