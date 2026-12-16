import { afterEach, describe, expect, it, vi } from 'vitest'
import { canExhibitorCancelConfirmed, isBookingClosed, todayInRiyadh } from '@/lib/exhibition-dates'
import { isExistingAccountSignUp, normalizeCR, normalizeDigits, normalizeSaudiMobile, safeNextPath } from '@/lib/validation'
import { pageAlternates } from '@/lib/seo'
import { SAUDI_REGIONS, cityLabel } from '@/lib/saudi-regions'
import { categoryLabel } from '@/lib/categories'

/** A date N days from today in Riyadh, as YYYY-MM-DD. */
function inDays(n: number) {
  const t = new Date(todayInRiyadh() + 'T12:00:00Z')
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}

describe('cancelling a confirmed booking (matches migration 019)', () => {
  it('is allowed until 7 days before the start', () => {
    expect(canExhibitorCancelConfirmed(inDays(30))).toBe(true)
    expect(canExhibitorCancelConfirmed(inDays(7))).toBe(true)
  })
  it('closes 6 days before the start and after', () => {
    expect(canExhibitorCancelConfirmed(inDays(6))).toBe(false)
    expect(canExhibitorCancelConfirmed(inDays(0))).toBe(false)
    expect(canExhibitorCancelConfirmed(inDays(-3))).toBe(false)
  })
})

describe('booking window', () => {
  it('closes on the first day of the exhibition', () => {
    expect(isBookingClosed({ start_date: inDays(1) })).toBe(false)
    expect(isBookingClosed({ start_date: inDays(0) })).toBe(true)
  })
  it('uses the Riyadh date, not the server date', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T22:30:00Z')) // already 2 January in Riyadh
    expect(todayInRiyadh()).toBe('2027-01-02')
  })
  afterEach(() => vi.useRealTimers())
})

describe('where to go after login', () => {
  it('keeps paths on this site', () => {
    expect(safeNextPath('/dashboard/exhibitor/book?booth=1')).toBe('/dashboard/exhibitor/book?booth=1')
  })
  it('refuses other sites and tricks', () => {
    for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', 'javascript:alert(1)', '/x\n', '', null, 42]) {
      expect(safeNextPath(bad)).toBeNull()
    }
  })
  it('whatever it keeps stays on this site', () => {
    for (const p of ['/\\/evil.test', '/\t/evil.test', '/%2F%2Fevil.test', '/%5C%5Cevil.test', '/@evil.test', '/.//evil.test', '/\u3000/evil.test']) {
      const kept = safeNextPath(p)
      if (kept === null) continue
      expect(new URL(kept, 'https://boothhub-sa.com/login').host).toBe('boothhub-sa.com')
      expect(new URL('https://boothhub-sa.com' + kept).host).toBe('boothhub-sa.com')
    }
  })
  it('never loops back to login or register', () => {
    expect(safeNextPath('/login')).toBeNull()
    expect(safeNextPath('/register?next=/x')).toBeNull()
  })
})

describe('form input', () => {
  it('reads Arabic digits', () => {
    expect(normalizeDigits('٠٥٥١٢٣٤٥٦٧')).toBe('0551234567')
  })
  it('accepts every common way of writing a Saudi mobile', () => {
    for (const v of ['0551234567', '551234567', '966551234567', '00966551234567', '+966 055 123 4567', '٠٥٥١٢٣٤٥٦٧']) {
      expect(normalizeSaudiMobile(v)).toBe('+966551234567')
    }
  })
  it('rejects numbers that are not Saudi mobiles', () => {
    for (const v of ['0111234567', '05512345', '+14155551234', 'abc']) expect(normalizeSaudiMobile(v)).toBeNull()
  })
  it('needs 10 digits for a commercial registration', () => {
    expect(normalizeCR('١٠١٠١٢٣٤٥٦')).toBe('1010123456')
    expect(normalizeCR('12345')).toBeNull()
  })
})

describe('search engine links', () => {
  it('points each page at its Arabic and English versions', () => {
    expect(pageAlternates('/about', 'ar')).toEqual({ canonical: '/about', languages: { ar: '/about', en: '/en/about', 'x-default': '/about' } })
    expect(pageAlternates('/about', 'en').canonical).toBe('/en/about')
  })
  it('maps the home page to / and /en', () => {
    expect(pageAlternates('/', 'en')).toEqual({ canonical: '/en', languages: { ar: '/', en: '/en', 'x-default': '/' } })
  })
})

describe('English names on public pages', () => {
  it('translates known cities, regions and categories', () => {
    expect(cityLabel('بريدة', 'en')).toBe('Buraydah')
    expect(cityLabel('القصيم', 'en')).toBe('Qassim')
    expect(categoryLabel('تقنية', 'en')).toBe('Technology')
  })
  it('has an English name for every city and region in the filter', () => {
    const names = SAUDI_REGIONS.flatMap(r => [r.shortName, ...r.cities])
    expect(names.filter(c => /[\u0600-\u06FF]/.test(cityLabel(c, 'en')))).toEqual([])
  })
  it('keeps the stored name in Arabic, or when no translation exists', () => {
    expect(cityLabel('بريدة', 'ar')).toBe('بريدة')
    expect(cityLabel('قرية صغيرة', 'en')).toBe('قرية صغيرة')
  })
})

describe('sign-up with an email that already has an account', () => {
  it('is recognised from the stand-in user Supabase returns', () => {
    expect(isExistingAccountSignUp({ identities: [] }, null)).toBe(true)
  })
  it('is recognised from the error when confirmation is off', () => {
    expect(isExistingAccountSignUp(null, { code: 'user_already_exists', message: 'User already registered' })).toBe(true)
    expect(isExistingAccountSignUp(null, { message: 'User already registered' })).toBe(true)
  })
  it('a real new account is not mistaken for one', () => {
    expect(isExistingAccountSignUp({ identities: [{ provider: 'email' }] }, null)).toBe(false)
    expect(isExistingAccountSignUp(null, { message: 'Password should be at least 6 characters' })).toBe(false)
  })
})

import { compareBoothNumbers } from '@/lib/format'
describe('booth number order', () => {
  it('sorts numbers inside labels as numbers', () => {
    const list = ['A11', 'B1', 'A2', 'A1', 'A10', 'B10', 'B2', '105', '12', ' A3']
    expect([...list].sort(compareBoothNumbers)).toEqual(['12', '105', 'A1', 'A2', ' A3', 'A10', 'A11', 'B1', 'B2', 'B10'])
  })
  it('ignores letter case', () => {
    expect(compareBoothNumbers('a2', 'A10')).toBeLessThan(0)
  })
})

describe('explore search', () => {
  it('finds the Arabic city and category for an English word', async () => {
    const { searchTerms } = await import('@/lib/search')
    expect(searchTerms('Riyadh')).toContain('الرياض')
    expect(searchTerms('coffee')).toContain('قهوة ومشروبات')
    expect(searchTerms('qassim')).toContain('القصيم')
  })
  it('drops characters that would change the filter', async () => {
    const { searchTerms } = await import('@/lib/search')
    expect(searchTerms('a,b(c)%')).toEqual(['a b c'])
    expect(searchTerms('   ')).toEqual([])
  })
})

describe('audit log names', () => {
  it('has an Arabic and English name for every action the database records', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { AUDIT_ACTION, AUDIT_ACTION_EN } = await import('@/lib/format')
    const dir = join(process.cwd(), 'supabase/migrations')
    const sql = readdirSync(dir).filter(f => f.endsWith('.sql')).map(f => readFileSync(join(dir, f), 'utf8')).join('\n')
    // write_audit_log('<entity>.<what>', …), sometimes inside a CASE, so take every quoted name of that shape
    const actions = new Set([...sql.matchAll(/'((?:organization|exhibition|booking|payment|platform|team|user)\.[a-z_]+)'/g)].map(m => m[1]))
    expect(actions.size).toBeGreaterThan(10)
    expect([...actions].filter(a => !AUDIT_ACTION[a] || !AUDIT_ACTION_EN[a])).toEqual([])
  })
})
