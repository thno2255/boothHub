'use client'

import Link from 'next/link'
import { useEffect } from 'react'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 text-center" dir="rtl">
      <div className="max-w-md">
        <h1 className="text-xl font-extrabold text-[#102E70]">صار خطأ أثناء تحميل الصفحة</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">حاول مرة أخرى، وإذا تكرر الخطأ فعُد بعد قليل.</p>
        {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">{error.digest}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={reset} className="inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0]">إعادة المحاولة</button>
          <Link href="/" className="inline-flex h-11 items-center rounded-xl px-5 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-white">الرئيسية</Link>
        </div>
      </div>
    </main>
  )
}
