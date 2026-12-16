/**
 * Two languages: Arabic on the existing paths, English under /en (same page names).
 * Strings stay next to the markup as pairs: tr(lang, 'عربي', 'English').
 */
export type Lang = 'ar' | 'en'

/** Dashboards and admin keep their Arabic paths; their language comes from this cookie (set on /en pages or by the switch). */
export const LANG_COOKIE = 'bh_lang'
export const isAppPath = (path: string) => /^\/(dashboard|admin)(\/|$)/.test(path)

export const isEnPath = (path: string) => path === '/en' || path.startsWith('/en/')
export const langFromPath = (path: string | null | undefined): Lang => (path && isEnPath(path) ? 'en' : 'ar')

export function tr<T>(lang: Lang, ar: T, en: T): T {
  return lang === 'en' ? en : ar
}

/** A site path in the given language: localePath('en', '/explore') → '/en/explore' */
export function localePath(lang: Lang, path: string): string {
  const clean = isEnPath(path) ? path.replace(/^\/en/, '') || '/' : path
  if (lang === 'ar') return clean
  return clean === '/' ? '/en' : `/en${clean}`
}

/** Pages that exist in English; everything else (dashboards, admin) is Arabic for now. */
const EN_READY = [/^\/$/, /^\/explore(\/[^/]+)?$/, /^\/about$/, /^\/how-it-works$/, /^\/contact$/, /^\/terms$/, /^\/privacy$/, /^\/login$/, /^\/register$/, /^\/forgot-password$/, /^\/reset-password$/]
export const hasEnglish = (arabicPath: string) => EN_READY.some(r => r.test(arabicPath))

export const dirOf = (lang: Lang) => (lang === 'en' ? 'ltr' : 'rtl')

/** Numbers and dates: Latin digits in both languages, Riyadh time. */
export function fmtDate(lang: Lang, value?: string | null) {
  if (!value) return '—'
  const d = new Date(value.length === 10 ? `${value}T12:00:00+03:00` : value)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(d)
}
export const fmtSAR = (lang: Lang, n?: number | null) => `${Number(n || 0).toLocaleString('en-US')} ${lang === 'en' ? 'SAR' : 'ريال'}`
