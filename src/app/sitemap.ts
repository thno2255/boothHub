import type { MetadataRoute } from 'next'
import { getExhibitions } from '@/app/actions/exhibitions'

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://boothhub-sa.com').replace(/\/$/, '')

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['', '/explore', '/how-it-works', '/about', '/contact', '/terms', '/privacy'].map(p => ({
    url: `${SITE}${p}`,
    changeFrequency: (p === '' || p === '/explore' ? 'daily' : 'monthly') as 'daily' | 'monthly',
    priority: p === '' ? 1 : p === '/explore' ? 0.9 : 0.5,
  }))
  const exhibitions = await getExhibitions().catch(() => [])
  return [
    ...pages,
    ...exhibitions.map(e => ({ url: `${SITE}/explore/${e.id}`, changeFrequency: 'daily' as const, priority: 0.8 })),
  ]
}
