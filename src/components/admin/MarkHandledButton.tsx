'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { markContactHandled } from '@/app/actions/contact'

export function MarkHandledButton({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button type="button" disabled={pending}
      onClick={() => start(async () => { await markContactHandled(id, !handled); router.refresh() })}
      className="h-10 rounded-xl px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
      {handled ? 'إرجاعها لبانتظار الرد' : 'تم الرد عليها'}
    </button>
  )
}
