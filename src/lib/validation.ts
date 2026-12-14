/** Shared input rules, used by forms in the browser and again by the server. */

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits to Latin 0-9. */
export function normalizeDigits(v: string): string {
  return v.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
}

/** Saudi mobile to +9665XXXXXXXX, or null when it isn't one. Accepts 05…, 5…, 9665…, 009665…, +966 05… */
export function normalizeSaudiMobile(v: string): string | null {
  let d = normalizeDigits(v || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('966')) d = d.slice(3)
  if (d.startsWith('0')) d = d.slice(1)
  return /^5\d{8}$/.test(d) ? `+966${d}` : null
}

/** Saudi commercial registration: 10 digits. */
export function normalizeCR(v: string): string | null {
  const d = normalizeDigits(v || '').replace(/\s/g, '')
  return /^\d{10}$/.test(d) ? d : null
}

/**
 * True when Supabase's sign-up answer means the email already has an account.
 * With email confirmation on, Supabase returns no error for an existing email (so emails can't be
 * probed); it returns a stand-in user with no sign-in identities and sends nothing.
 */
export function isExistingAccountSignUp(
  user: { identities?: unknown[] | null } | null | undefined,
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (error) return error.code === 'user_already_exists' || /already registered/i.test(error.message || '')
  return !!user && Array.isArray(user.identities) && user.identities.length === 0
}

/** Browser storage key: the email typed at sign-up, filled in on the sign-in page. */
export const LOGIN_EMAIL_KEY = 'bh_login_email'

/** Cookie that remembers where a new user was heading until they confirm their email. */
export const NEXT_COOKIE = 'bh_next'

/** A relative path on this site, safe to redirect to after login. */
export function safeNextPath(v: unknown): string | null {
  const s = typeof v === 'string' ? v : ''
  if (!s.startsWith('/') || s.startsWith('//') || s.includes('\\') || /[\u0000-\u001f]/.test(s)) return null
  if (s.startsWith('/login') || s.startsWith('/register')) return null
  return s
}

/** ISO dates (YYYY-MM-DD) compare correctly as strings. */
export function todayInRiyadh(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
}
