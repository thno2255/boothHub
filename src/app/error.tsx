'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useLang } from '@/lib/use-lang'
import { dirOf, localePath, tr } from '@/lib/i18n'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  useEffect(() => { console.error(error) }, [error])
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 text-center" dir={dirOf(lang)} lang={lang}>
      <div className="max-w-md">
        <h1 className="text-xl font-extrabold text-[#102E70]">{L('صار خطأ أثناء تحميل الصفحة', 'Something went wrong loading this page')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{L('حاول مرة أخرى، وإذا تكرر الخطأ فعُد بعد قليل.', 'Try again. If it keeps happening, come back in a little while.')}</p>
        {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">{error.digest}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={reset} className="inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0]">{L('إعادة المحاولة', 'Try again')}</button>
          <Link href={localePath(lang, '/')} className="inline-flex h-11 items-center rounded-xl px-5 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-white">{L('الرئيسية', 'Home')}</Link>
        </div>
      </div>
    </main>
  )
}
