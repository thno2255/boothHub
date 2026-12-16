import { CITY_EN, REGION_EN, SAUDI_REGIONS } from '@/lib/saudi-regions'
import { CATEGORY_EN } from '@/lib/categories'

/** Exhibition columns the explore search looks in */
export const SEARCH_COLUMNS = ['title', 'description', 'venue', 'city', 'category', 'organizer_name']

/**
 * What to look for: the typed text, plus the Arabic city, region or category for an English word
 * («riyadh» → الرياض, «coffee» → قهوة ومشروبات). Exhibition names are entered in Arabic, so this is
 * how an English search finds them. Characters with meaning in a PostgREST filter are dropped.
 */
export function searchTerms(search: string | undefined): string[] {
  const clean = (s: string) => s.replace(/[,()"'\\*%:.]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  const typed = clean(search || '')
  if (!typed) return []
  const q = typed.toLowerCase()
  const terms = new Set([typed])
  if (q.length >= 3 && /[a-z]/.test(q)) {
    for (const [ar, en] of Object.entries(CITY_EN)) if (en.toLowerCase().includes(q)) terms.add(ar)
    for (const r of SAUDI_REGIONS) if ((REGION_EN[r.id] || '').toLowerCase().includes(q)) terms.add(r.shortName)
    for (const [ar, en] of Object.entries(CATEGORY_EN)) if (en.toLowerCase().includes(q)) terms.add(ar)
  }
  return [...terms].slice(0, 8)
}
