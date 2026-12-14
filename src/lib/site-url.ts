import { headers } from 'next/headers'

/** The live site's address, for links in emails, the sitemap and metadata */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://boothhub-sa.com').replace(/\/+$/, '')

/**
 * The address the current request came in on, so auth links return to the same site (the live
 * domain, a preview, or localhost). Order: NEXT_PUBLIC_SITE_URL, the live domain on Vercel
 * production, the request's host, the live domain in production, localhost in development.
 */
export async function getSiteUrl(): Promise<string> {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (envUrl) return envUrl.replace(/\/+$/, '')
  // The live site always links to its own domain, never to whatever Host a request carried
  if (process.env.VERCEL_ENV === 'production') return SITE_URL

  try {
    const headerList = await headers()
    const host = headerList.get('x-forwarded-host') || headerList.get('host')
    const proto = headerList.get('x-forwarded-proto') || 'https'
    if (host) {
      const isLocal = host.includes('localhost') || host.includes('127.0.0.1')
      return `${isLocal ? 'http' : proto}://${host}`
    }
  } catch {
    // headers() is not available outside a request (cron, build)
  }

  return process.env.NODE_ENV === 'production' ? SITE_URL : 'http://localhost:3000'
}

/**
 * Returns the full absolute URL for auth callbacks or redirects.
 */
export async function getAuthRedirectUrl(subpath: string = '/auth/callback'): Promise<string> {
  const baseUrl = await getSiteUrl()
  const cleanSubpath = subpath.startsWith('/') ? subpath : `/${subpath}`
  return `${baseUrl}${cleanSubpath}`
}
