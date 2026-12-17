import { adoptSession, createAuthClient, createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { NEXT_COOKIE, safeNextPath } from '@/lib/validation'
import type { EmailOtpType } from '@supabase/supabase-js'
import { ensureOrganizerOrganization } from '@/lib/organizer-provisioning'
import { getLang } from '@/lib/lang-server'
import { localePath, tr, type Lang } from '@/lib/i18n'

/**
 * Universal handler for Supabase Auth confirmation & callback routes:
 * 1. Token Hash verification (verifyOtp): Cross-device compatible! Eliminates PKCE code_verifier errors
 *    when registration occurs on one device (e.g. laptop) and email link is opened on another (e.g. mobile/iPad).
 * 2. PKCE code exchange (exchangeCodeForSession): Fallback for same-browser flows, OAuth, and legacy links.
 * 3. Role-based redirect to /dashboard/organizer or /dashboard/exhibitor.
 */
export async function handleAuthConfirmation(request: Request) {
  const requestUrl = new URL(request.url)
  const token_hash = requestUrl.searchParams.get('token_hash')
  const type = requestUrl.searchParams.get('type') as EmailOtpType | null
  const code = requestUrl.searchParams.get('code')
  const error = requestUrl.searchParams.get('error')
  const errorDescription = requestUrl.searchParams.get('error_description')
  // The link's next, or the one remembered at sign-up when the email template dropped it
  const cookieNext = (await cookies()).get(NEXT_COOKIE)?.value || null
  const next = requestUrl.searchParams.get('next') || cookieNext
  const origin = requestUrl.origin
  // The language the email link carries (?lang=, applied to the cookie by the middleware) or the visitor's cookie
  const lang: Lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const P = (path: string) => localePath(lang, path)

  // 1. Handle error parameters returned by Supabase Auth (e.g. expired link)
  if (error || errorDescription) {
    let msg = errorDescription || error || L('فشل التحقق من البريد الإلكتروني', 'Email verification failed')
    if (msg.includes('expired') || msg.includes('otp_expired')) {
      msg = L('انتهت صلاحية رابط التحقق، يرجى طلب رابط جديد أو تسجيل الدخول.', 'This link has expired. Request a new one or sign in.')
    } else if (msg.includes('invalid') || msg.includes('access_denied')) {
      msg = L('رابط التحقق غير صالح أو تم استخدامه مسبقاً.', 'This link is invalid or was already used.')
    }
    const errorRedirect = (isResetNext(next) || type === 'recovery')
      ? `${origin}${P('/forgot-password')}?error=${encodeURIComponent(msg)}`
      : `${origin}${P('/login')}?error=${encodeURIComponent(msg)}`
    return NextResponse.redirect(errorRedirect)
  }

  const supabase = await createClient()

  // 2. Token Hash flow: Cross-device verification without PKCE code_verifier dependency
  if (token_hash) {
    const otpType: EmailOtpType = type || 'email'
    const isRecovery = otpType === 'recovery' || isResetNext(next)
    // Carries the visitor's IP so Supabase's verification limit counts each visitor, not our server
    const { data, error: verifyError } = await (await createAuthClient()).auth.verifyOtp({
      type: otpType,
      token_hash,
    })
    if (data?.session && !(await adoptSession(supabase, data.session))) {
      await supabase.auth.signOut({ scope: 'local' })
      return NextResponse.redirect(`${origin}${P(isRecovery ? '/forgot-password' : '/login')}?error=${encodeURIComponent(L('تعذّر التحقق من الرابط، حاول مرة أخرى.', 'Couldn’t verify the link. Please try again.'))}`)
    }

    if (verifyError) {
      console.error('verifyOtp error:', verifyError.message)
      let msg = verifyError.message
      if (msg.includes('expired') || msg.includes('Token has expired')) {
        msg = isRecovery
          ? L('انتهت صلاحية رابط استعادة كلمة المرور، يرجى طلب رابط جديد.', 'This password reset link has expired. Please request a new one.')
          : L('انتهت صلاحية رابط التحقق، يرجى طلب رابط تفعيل جديد.', 'This verification link has expired. Please request a new one.')
      } else if (msg.includes('invalid') || msg.includes('Token is invalid')) {
        msg = isRecovery
          ? L('رابط استعادة كلمة المرور غير صالح أو تم استخدامه مسبقاً. يرجى طلب رابط جديد.', 'This password reset link is invalid or was already used. Please request a new one.')
          : L('رابط التحقق غير صالح أو تم استخدامه مسبقاً. يمكنك تسجيل الدخول إذا كان حسابك مفعلاً.', 'This verification link is invalid or was already used. If your account is active, just sign in.')
      }
      const errorRedirect = isRecovery
        ? `${origin}${P('/forgot-password')}?error=${encodeURIComponent(msg)}`
        : `${origin}${P('/login')}?error=${encodeURIComponent(msg)}`
      return NextResponse.redirect(errorRedirect)
    }

    if (data?.user) {
      const destination = await resolveUserDestination(supabase, data.user, next, isRecovery, lang)
      return NextResponse.redirect(`${origin}${destination}`)
    }
  }

  // 3. PKCE Code flow: Fallback for OAuth and same-device code verifier links
  if (code) {
    const isRecovery = isResetNext(next)
    const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)

    if (exchangeError) {
      console.error('exchangeCodeForSession error:', exchangeError.message)
      let msg = exchangeError.message
      if (msg.includes('code verifier') || msg.includes('storage') || msg.includes('PKCE')) {
        msg = isRecovery
          ? L('تم فتح الرابط من جهاز مختلف عن جهاز الطلب. يرجى طلب رابط استعادة جديد من جهازك الحالي.', 'The link was opened on a different device. Please request a new reset link from this device.')
          : L('تم فتح الرابط من جهاز مختلف عن جهاز التسجيل. يرجى تسجيل الدخول مباشرة ببريدك وكلمة المرور، أو طلب رابط تفعيل جديد.', 'The link was opened on a different device. Sign in with your email and password, or request a new verification link.')
      } else if (msg.includes('expired')) {
        msg = isRecovery
          ? L('انتهت صلاحية رابط استعادة كلمة المرور، يرجى طلب رابط جديد.', 'This password reset link has expired. Please request a new one.')
          : L('انتهت صلاحية رمز التحقق، يرجى طلب رابط تفعيل جديد.', 'This verification code has expired. Please request a new link.')
      }
      const errorRedirect = isRecovery
        ? `${origin}${P('/forgot-password')}?error=${encodeURIComponent(msg)}`
        : `${origin}${P('/login')}?error=${encodeURIComponent(msg)}`
      return NextResponse.redirect(errorRedirect)
    }

    if (data?.user) {
      const destination = await resolveUserDestination(supabase, data.user, next, isRecovery, lang)
      return NextResponse.redirect(`${origin}${destination}`)
    }
  }

  // 4. Fallback: check if session already exists
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const isRecovery = isResetNext(next)
      const destination = await resolveUserDestination(supabase, user, next, isRecovery, lang)
      return NextResponse.redirect(`${origin}${destination}`)
    }
  } catch {
    // Non-blocking
  }

  return NextResponse.redirect(`${origin}${P('/login')}`)
}

export const handleAuthCallback = handleAuthConfirmation

const isResetNext = (next: string | null) => next === '/reset-password' || next === '/en/reset-password'

async function resolveUserDestination(
  supabase: any, 
  user: any, 
  nextParam?: string | null, 
  isRecovery?: boolean,
  lang: Lang = 'ar'
): Promise<string> {
  if (isRecovery) {
    return localePath(lang, '/reset-password')
  }

  const next = safeNextPath(nextParam)
  try { (await cookies()).delete(NEXT_COOKIE) } catch { /* read-only context */ }

  if (user.user_metadata?.account_type === 'organizer') {
    try {
      await ensureOrganizerOrganization(supabase, user)
    } catch (e) {
      console.warn('Notice ensuring organizer organization on confirmation:', e)
    }
    return next || '/dashboard/organizer'
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_type')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.account_type === 'organizer') {
    try {
      await ensureOrganizerOrganization(supabase, user)
    } catch (e) {
      console.warn('Notice ensuring organizer organization on confirmation:', e)
    }
    return next || '/dashboard/organizer'
  }

  return next || '/dashboard/exhibitor'
}
