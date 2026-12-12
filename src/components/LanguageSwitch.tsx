'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Languages } from 'lucide-react'
import { hasEnglish, isEnPath, localePath } from '@/lib/i18n'

/** Same page in the other language (falls back to the home page when a page is Arabic-only). */
export default function LanguageSwitch({ className = '' }: { className?: string }) {
  const path = usePathname() || '/'
  const en = isEnPath(path)
  const arabicPath = en ? path.replace(/^\/en/, '') || '/' : path
  const target = en ? arabicPath : hasEnglish(arabicPath) ? localePath('en', arabicPath) : '/en'
  return (
    <Link href={target} hrefLang={en ? 'ar' : 'en'} lang={en ? 'ar' : 'en'}
      className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${className}`}
      aria-label={en ? 'العربية' : 'English'}>
      <Languages size={17} />
      <span>{en ? 'العربية' : 'EN'}</span>
    </Link>
  )
}
