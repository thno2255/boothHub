'use client'

import Link from 'next/link'
import { useLang } from '@/lib/use-lang'
import { localePath, tr } from '@/lib/i18n'

export default function NotFound() {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 text-center" dir={lang === 'en' ? 'ltr' : 'rtl'}>
      <div className="max-w-md">
        <p className="text-6xl font-extrabold text-[#0868E9]">404</p>
        <h1 className="mt-4 text-xl font-extrabold text-[#102E70]">{L('الصفحة غير موجودة', 'Page not found')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{L('ربما يحتوي الرابط على خطأ، أو حُذف المعرض أو أُخفي.', 'The link may be wrong, or the exhibition was removed or hidden.')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href={localePath(lang, '/explore')} className="inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0]">{L('تصفّح المعارض', 'Browse exhibitions')}</Link>
          <Link href={localePath(lang, '/')} className="inline-flex h-11 items-center rounded-xl px-5 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-white">{L('الرئيسية', 'Home')}</Link>
        </div>
      </div>
    </main>
  )
}
