'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { markContactHandled } from '@/app/actions/contact'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

export function MarkHandledButton({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter()
  const lang = useLang()
  const [pending, start] = useTransition()
  return (
    <button type="button" disabled={pending}
      onClick={() => start(async () => { await markContactHandled(id, !handled); router.refresh() })}
      className="h-10 rounded-xl px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
      {handled ? tr(lang, 'إرجاعها لبانتظار الرد', 'Mark as awaiting reply') : tr(lang, 'تم الرد عليها', 'Mark as replied')}
    </button>
  )
}
