'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSitePath } from '@/lib/use-site-path'
import { Languages } from 'lucide-react'
import { LANG_COOKIE, dirOf, hasEnglish, isAppPath, isEnPath, localePath } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

const cls = 'inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'

/**
 * Public pages: a link to the same page in the other language (home when a page is Arabic-only).
 * Dashboards/admin keep their address; the switch flips the language cookie and re-renders.
 */
export default function LanguageSwitch({ className = '' }: { className?: string }) {
  const path = useSitePath()
  const lang = useLang()
  const router = useRouter()
  const en = lang === 'en'
  const label = (
    <>
      <Languages size={17} />
      <span>{en ? 'العربية' : 'EN'}</span>
    </>
  )

  if (isAppPath(path)) {
    const toggle = () => {
      const next = en ? 'ar' : 'en'
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      document.documentElement.lang = next
      document.documentElement.dir = dirOf(next)
      router.refresh()
    }
    return (
      <button type="button" onClick={toggle} lang={en ? 'ar' : 'en'} className={`${cls} ${className}`} aria-label={en ? 'العربية' : 'English'}>
        {label}
      </button>
    )
  }

  const onEn = isEnPath(path)
  const arabicPath = onEn ? path.replace(/^\/en/, '') || '/' : path
  const target = onEn ? arabicPath : hasEnglish(arabicPath) ? localePath('en', arabicPath) : '/en'
  return (
    <Link href={target} prefetch={false} hrefLang={onEn ? 'ar' : 'en'} lang={onEn ? 'ar' : 'en'} className={`${cls} ${className}`} aria-label={onEn ? 'العربية' : 'English'}>
      {label}
    </Link>
  )
}
