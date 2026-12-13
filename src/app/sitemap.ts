import type { MetadataRoute } from 'next'
import { getExhibitions } from '@/app/actions/exhibitions'
import { pageAlternates } from '@/lib/seo'

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://boothhub-sa.com').replace(/\/$/, '')

export const revalidate = 3600

type Freq = 'daily' | 'monthly'

/** Each public page in Arabic and English, each listing the other as its alternate. */
function both(path: string, changeFrequency: Freq, priority: number): MetadataRoute.Sitemap {
  const { languages } = pageAlternates(path, 'ar')
  const alternates = { languages: { ar: SITE + languages.ar, en: SITE + languages.en } }
  return [
    { url: SITE + languages.ar, changeFrequency, priority, alternates },
    { url: SITE + languages.en, changeFrequency, priority: Math.max(priority - 0.1, 0.1), alternates },
  ]
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [
    ...both('/', 'daily', 1),
    ...both('/explore', 'daily', 0.9),
    ...['/how-it-works', '/about', '/contact', '/terms', '/privacy'].flatMap(p => both(p, 'monthly', 0.5)),
  ]
  const exhibitions = await getExhibitions().catch(() => [])
  return [...pages, ...exhibitions.flatMap(e => both(`/explore/${e.id}`, 'daily', 0.8))]
}
