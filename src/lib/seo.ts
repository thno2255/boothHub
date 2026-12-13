import type { Lang } from '@/lib/i18n'

/** Canonical URL and Arabic/English versions of a public page, for search engines. */
export function pageAlternates(path: string, lang: Lang) {
  const ar = path === '' ? '/' : path
  const en = path === '' || path === '/' ? '/en' : `/en${path}`
  return { canonical: lang === 'en' ? en : ar, languages: { ar, en, 'x-default': ar } }
}
