'use client'

import { useEffect } from 'react'
import { dirOf, type Lang } from '@/lib/i18n'

/** Keeps <html lang/dir> in step after client-side navigation or a language switch. */
export default function HtmlLangSync({ lang }: { lang: Lang }) {
  useEffect(() => {
    const h = document.documentElement
    h.lang = lang
    h.dir = dirOf(lang)
  }, [lang])
  return null
}
