'use server'

import { adoptSession, createAuthClient, createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { formatSaudiPhoneNumber } from '@/lib/utils'
import { isExistingAccountSignUp, normalizeDigits, normalizeSaudiMobile, safeNextPath } from '@/lib/validation'
import { after } from 'next/server'
import { emailNewOrganizer } from '@/lib/email'
import { getAuthRedirectUrl } from '@/lib/site-url'
import { NEXT_COOKIE } from '@/lib/validation'
import { ensureOrganizerOrganization } from '@/lib/organizer-provisioning'
import { getLang } from '@/lib/lang-server'
import { localePath, tr } from '@/lib/i18n'

export type AuthActionResult = {
  success: boolean
  error?: string
  redirectUrl?: string
  message?: string
  /** Password accepted; a one-time code was emailed and must be entered to finish signing in */
  needsCode?: boolean
  /** The email isn't confirmed yet: offer to resend the activation link */
  needsConfirmation?: boolean
  /** Sign-up with an email that already has an account: send the visitor to sign in */
  accountExists?: boolean
}

export async function signUp(formData: FormData): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const email = (formData.get('email') as string)?.trim()
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string
  const fullName = (formData.get('fullName') as string)?.trim()
  const phone = (formData.get('phone') as string)?.trim()
  // Only the two public account types; anything else would reach the database as-is
  const accountType = formData.get('accountType') === 'organizer' ? 'organizer' : 'exhibitor'
  const organizationName = (formData.get('organizationName') as string)?.trim()

  if (!email || !password || !fullName) {
    return { success: false, error: L('يرجى ملء جميع الحقول المطلوبة', 'Please fill in all required fields.') }
  }

  if (!normalizeSaudiMobile(phone || '')) {
    return { success: false, error: L('اكتب رقم جوال سعودي صحيح، مثل 0551234567', 'Enter a valid Saudi mobile number, e.g. 0551234567.') }
  }

  if (password.length < 6) {
    return { success: false, error: L('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل', 'Password must be at least 6 characters.') }
  }

  if (password !== confirmPassword) {
    return { success: false, error: L('كلمتا المرور غير متطابقتين', 'The passwords don’t match.') }
  }

  if (accountType === 'organizer' && !organizationName) {
    return { success: false, error: L('يرجى إدخال اسم الجهة المنظمة', 'Please enter the organizing entity’s name.') }
  }

  const formattedPhone = formatSaudiPhoneNumber(phone)
  const supabase = await createClient()
  // Where the visitor was heading (e.g. the booth they picked). Kept in the link and, for email
  // templates that drop it, in a short-lived cookie read when the confirmation link is opened.
  const next = safeNextPath(formData.get('next'))
  const emailRedirectTo = await getAuthRedirectUrl(`/auth/confirm?lang=${lang}` + (next ? `&next=${encodeURIComponent(next)}` : ''))
  if (next) {
    (await cookies()).set(NEXT_COOKIE, next, { path: '/', maxAge: 60 * 60 * 24, sameSite: 'lax', httpOnly: true, secure: process.env.NODE_ENV === 'production' })
  }

  // The sign-up itself carries the visitor's IP (createAuthClient); the reads below stay on `supabase`
  const { data, error } = await (await createAuthClient()).auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: {
        full_name: fullName,
        phone: formattedPhone,
        account_type: accountType,
        organization_name: organizationName || '',
      },
    },
  })

  if (data?.session && !(await adoptSession(supabase, data.session))) {
    return { success: false, error: L('تعذّر إكمال إنشاء الحساب، حاول مرة أخرى', 'Couldn’t finish creating your account. Please try again.') }
  }

  if (isExistingAccountSignUp(data?.user, error)) {
    return { success: false, accountExists: true, error: L('لديك حساب بهذا البريد من قبل. سجّل الدخول بدلاً من إنشاء حساب جديد.', 'You already have an account with this email. Sign in instead of creating a new one.') }
  }

  if (error) {
    console.error('Signup error:', error.message)
    if (error.message.includes('Password')) {
      return { success: false, error: L('كلمة المرور ضعيفة، يرجى اختيار كلمة مرور أقوى', 'That password is too weak. Please choose a stronger one.') }
    }
    if (error.message.includes('Invalid path') || error.message.includes('PGRST125')) {
      return { success: false, error: L('تعذر الاتصال بخدمة المصادقة، يرجى التأكد من إعدادات الربط', 'Couldn’t reach the sign-in service. Please check the connection settings.') }
    }
    return { success: false, error: error.message || L('حدث خطأ أثناء إنشاء الحساب', 'Something went wrong while creating your account.') }
  }

  if (accountType === 'organizer') after(() => emailNewOrganizer(fullName, email, organizationName))

  if (data?.user) {
    try {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName,
        phone: formattedPhone,
        email: email,
        account_type: accountType,
      })
    } catch (profErr) {
      console.error('Error saving profile in signUp:', profErr)
    }
  }

  if (data?.user && accountType === 'organizer' && organizationName) {
    try {
      const { data: org, error: orgError } = await supabase
        .from('organizations')
        .insert({
          name: organizationName,
          contact_email: email,
          phone: formattedPhone,
        })
        .select()
        .single()

      if (org && !orgError) {
        await supabase.from('organization_members').insert({
          organization_id: org.id,
          user_id: data.user.id,
          role: 'owner',
        })
      }
    } catch (orgErr) {
      console.error('Error creating organization:', orgErr)
    }
  }

  const targetPath = next || (accountType === 'organizer' ? '/dashboard/organizer' : '/dashboard/exhibitor')
  
  if (data?.user && !data.session) {
    return {
      success: true,
      message: L('تم إنشاء الحساب بنجاح! يرجى مراجعة بريدك الإلكتروني لتأكيد التسجيل.', 'Your account was created! Check your email to confirm your sign-up.'),
    }
  }

  return {
    success: true,
    redirectUrl: targetPath,
  }
}

export async function signIn(formData: FormData): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const email = (formData.get('email') as string)?.trim()
  const password = formData.get('password') as string

  if (!email || !password) {
    return { success: false, error: L('يرجى إدخال البريد الإلكتروني وكلمة المرور', 'Please enter your email and password.') }
  }

  const supabase = await createClient()

  const { data, error } = await (await createAuthClient()).auth.signInWithPassword({
    email,
    password,
  })
  if (data?.session && !(await adoptSession(supabase, data.session))) {
    await supabase.auth.signOut({ scope: 'local' })
    return { success: false, error: L('فشل تسجيل الدخول، حاول مرة أخرى', 'Sign-in failed. Please try again.') }
  }

  if (error) {
    console.error('SignIn error:', error.message)
    if (error.message.includes('Invalid login credentials')) {
      return { success: false, error: L('البريد الإلكتروني أو كلمة المرور غير صحيحة', 'Incorrect email or password.') }
    }
    if (error.message.includes('Email not confirmed')) {
      return { success: false, needsConfirmation: true, error: L('يرجى تأكيد بريدك الإلكتروني أولاً قبل تسجيل الدخول', 'Please confirm your email before signing in.') }
    }
    if (error.message.includes('Invalid path') || error.message.includes('PGRST125')) {
      return { success: false, error: L('تعذر الاتصال بخدمة المصادقة، يرجى التأكد من إعدادات الربط', 'Couldn’t reach the sign-in service. Please check the connection settings.') }
    }
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      return { success: false, error: L('فشل الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت وإعادة المحاولة', 'Couldn’t reach the server. Check your internet connection and try again.') }
    }
    return { success: false, error: error.message || L('فشل تسجيل الدخول', 'Sign-in failed.') }
  }

  // Step 1 only checks the password. Drop that session on this device and email a code;
  // the account opens after the code is verified (verifyLoginCode).
  if (data?.user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('suspended_at, suspended_reason')
      .eq('id', data.user.id)
      .maybeSingle()
    await supabase.auth.signOut({ scope: 'local' })
    if (profile?.suspended_at) {
      return {
        success: false,
        error: lang === 'en'
          ? `Your account has been suspended by the platform team${profile.suspended_reason ? `: ${profile.suspended_reason}` : '.'}`
          : `حسابك موقوف من إدارة المنصة${profile.suspended_reason ? `: ${profile.suspended_reason}` : '.'}`,
      }
    }
  }

  return sendLoginCode(email)
}

async function sendLoginCode(email: string): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
  // No account with this email: answer as if a code was sent, so the form can't be used to
  // find out which emails are registered
  if (error && (error.code === 'otp_disabled' || /signups not allowed/i.test(error.message))) {
    return { success: true, needsCode: true, message: lang === 'en' ? `We sent a verification code to ${email}` : `أرسلنا رمز التحقق إلى ${email}` }
  }
  if (error) {
    console.error('Login code error:', error.message)
    if (/rate limit|security purposes|seconds/i.test(error.message)) {
      return { success: false, error: L('انتظر دقيقة قبل طلب رمز جديد.', 'Wait a minute before requesting a new code.') }
    }
    return { success: false, error: L('تعذّر إرسال رمز التحقق. حاول مرة ثانية.', 'Couldn’t send the verification code. Please try again.') }
  }
  return { success: true, needsCode: true, message: lang === 'en' ? `We sent a verification code to ${email}` : `أرسلنا رمز التحقق إلى ${email}` }
}

/** Sends a fresh code. Only useful after the password step; Supabase limits it to one per minute. */
export async function resendLoginCode(email: string): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  if (!email?.includes('@')) return { success: false, error: L('البريد غير صحيح', 'Invalid email.') }
  return sendLoginCode(email.trim())
}

export async function verifyLoginCode(formData: FormData): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const email = String(formData.get('email') || '').trim()
  const code = normalizeDigits(String(formData.get('code') || '')).replace(/\D/g, '')
  if (!email || code.length < 6) {
    return { success: false, error: L('اكتب الرمز المكوّن من 6 أرقام كما وصلك.', 'Enter the 6-digit code you received.') }
  }

  const supabase = await createClient()
  const { data, error } = await (await createAuthClient()).auth.verifyOtp({ email, token: code, type: 'email' })
  if (data?.session && !(await adoptSession(supabase, data.session))) {
    await supabase.auth.signOut({ scope: 'local' })
    return { success: false, error: L('تعذّر فتح حسابك، حاول مرة أخرى', 'Couldn’t open your account. Please try again.') }
  }
  if (error || !data?.user) {
    if (error && /expired/i.test(error.message)) {
      return { success: false, error: L('انتهت صلاحية الرمز. اطلب رمزاً جديداً.', 'The code has expired. Request a new one.') }
    }
    return { success: false, error: L('الرمز غير صحيح. تأكد منه أو اطلب رمزاً جديداً.', 'The code is incorrect. Check it or request a new one.') }
  }

  let redirectUrl = '/dashboard/exhibitor'
  const { data: profile } = await supabase
    .from('profiles')
    .select('account_type, suspended_at, suspended_reason')
    .eq('id', data.user.id)
    .single()

  if (profile?.suspended_at) {
    await supabase.auth.signOut({ scope: 'local' })
    return {
      success: false,
      error: lang === 'en'
          ? `Your account has been suspended by the platform team${profile.suspended_reason ? `: ${profile.suspended_reason}` : '.'}`
          : `حسابك موقوف من إدارة المنصة${profile.suspended_reason ? `: ${profile.suspended_reason}` : '.'}`,
    }
  }

  const { data: isAdmin } = await supabase.rpc('is_platform_admin')
  if (isAdmin === true) redirectUrl = '/admin'

  if (profile?.account_type === 'organizer' || data.user.user_metadata?.account_type === 'organizer') {
    if (redirectUrl !== '/admin') redirectUrl = '/dashboard/organizer'
    try {
      await ensureOrganizerOrganization(supabase, data.user)
    } catch (orgErr) {
      console.warn('Notice ensuring organization during signIn:', orgErr)
    }
  }

  // Return to the page that asked for login, if it is a page on this site
  const next = safeNextPath(formData.get('next'))
  if (next) redirectUrl = next

  return { success: true, redirectUrl }
}

export async function signOut(): Promise<void> {
  const lang = await getLang()
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect(localePath(lang, '/'))
}

export async function resetPasswordForEmail(email: string): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  if (!email || !email.includes('@')) {
    return { success: false, error: L('يرجى إدخال بريد إلكتروني صحيح', 'Please enter a valid email.') }
  }

  const supabase = await createClient()
  const resetRedirectTo = await getAuthRedirectUrl(`/auth/callback?next=/reset-password&lang=${lang}`)
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: resetRedirectTo,
  })

  if (error) {
    console.error('Reset password error:', error.message)
    if (error.message.includes('rate limit') || error.message.includes('security purposes') || error.message.includes('seconds')) {
      return { success: false, error: L('يرجى الانتظار دقيقة واحدة قبل محاولة طلب رابط جديد', 'Please wait a minute before requesting a new link.') }
    }
    return { success: false, error: error.message || L('فشل إرسال رابط استعادة كلمة المرور', 'Couldn’t send the password reset link.') }
  }

  return {
    success: true,
    message: L('إذا كان البريد مسجلاً في المنصة، فستصلك رسالة تحتوي على رابط لإعادة تعيين كلمة المرور.', 'If this email is registered, you’ll get a message with a link to reset your password.'),
  }
}

export async function checkResetSession(): Promise<{ valid: boolean; email?: string }> {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) {
      return { valid: false }
    }
    return { valid: true, email: user.email }
  } catch {
    return { valid: false }
  }
}

export async function exchangeRecoveryCode(code: string): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  if (!code) return { success: false, error: L('رمز التحقق مفقود', 'The verification code is missing.') }
  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) {
    return { 
      success: false, 
      error: L('انتهت صلاحية رمز الاستعادة أو تم استخدامه مسبقاً، يرجى طلب رابط جديد.', 'This reset code has expired or was already used. Please request a new link.') 
    }
  }
  return { success: true }
}

export async function updatePassword(formData: FormData): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string

  if (!password || !confirmPassword) {
    return { success: false, error: L('يرجى إدخال كلمة المرور وتأكيدها', 'Please enter and confirm your password.') }
  }

  if (password.length < 6) {
    return { success: false, error: L('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل', 'Password must be at least 6 characters.') }
  }

  if (password !== confirmPassword) {
    return { success: false, error: L('كلمتا المرور غير متطابقتين', 'The passwords don’t match.') }
  }

  const supabase = await createClient()

  // Verify that the user currently has an active recovery session
  const { data: { user }, error: userError } = await supabase.auth.getUser()

  if (userError || !user) {
    return { 
      success: false, 
      error: L('انتهت صلاحية جلسة الاستعادة أو الرابط غير صالح. يرجى طلب رابط جديد لإعادة تعيين كلمة المرور.', 'Your reset session has expired or the link isn’t valid. Please request a new password reset link.') 
    }
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: password,
  })

  if (updateError) {
    console.error('Update password error:', updateError.message)
    if (updateError.message.includes('same password') || updateError.message.includes('different from the old')) {
      return { success: false, error: L('يرجى اختيار كلمة مرور جديدة تختلف عن السابقة', 'Please choose a new password that’s different from your old one.') }
    }
    return { success: false, error: updateError.message || L('حدث خطأ أثناء تحديث كلمة المرور', 'Something went wrong while updating your password.') }
  }

  // Sign out the temporary recovery session so user explicitly logs in with the new credentials
  await supabase.auth.signOut()

  return {
    success: true,
    redirectUrl: localePath(lang, '/login') + '?message=' + encodeURIComponent(L('تم تغيير كلمة المرور بنجاح، يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة', 'Your password was changed. You can now sign in with your new password.')),
  }
}

export async function resendConfirmationEmail(email: string): Promise<AuthActionResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  if (!email || !email.includes('@')) {
    return { success: false, error: L('يرجى إدخال بريد إلكتروني صحيح', 'Please enter a valid email.') }
  }

  const supabase = await createClient()
  const emailRedirectTo = await getAuthRedirectUrl(`/auth/confirm?lang=${lang}`)

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo,
    },
  })

  if (error) {
    console.error('Resend verification email error:', error.message)
    if (error.message.includes('rate limit') || error.message.includes('security purposes') || error.message.includes('seconds')) {
      return { success: false, error: L('يرجى الانتظار دقيقة واحدة قبل محاولة إعادة الإرسال مرة أخرى', 'Please wait a minute before resending.') }
    }
    return { success: false, error: error.message || L('فشل إرسال رابط التفعيل', 'Couldn’t send the confirmation link.') }
  }

  return {
    success: true,
    message: L('تم إرسال رابط تأكيد جديد إلى بريدك الإلكتروني بنجاح. يرجى مراجعة بريدك.', 'We sent a new confirmation link to your email. Please check your inbox.'),
  }
}

