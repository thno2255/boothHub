import { afterEach, describe, expect, it, vi } from 'vitest'

// A request whose Host header was forged
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ host: 'evil.test', 'x-forwarded-host': 'evil.test' }),
}))

import { getAuthRedirectUrl, SITE_URL } from '@/lib/site-url'

describe('links in auth emails', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('on the live site, always point to the live domain', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
    vi.stubEnv('VERCEL_ENV', 'production')
    expect(await getAuthRedirectUrl('/auth/confirm')).toBe(`${SITE_URL}/auth/confirm`)
  })

  it('use NEXT_PUBLIC_SITE_URL when it is set', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.sa/')
    expect(await getAuthRedirectUrl('/auth/callback')).toBe('https://example.sa/auth/callback')
  })
})
