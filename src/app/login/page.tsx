"use client"
import Link from 'next/link';
import { useLang } from '@/lib/use-lang';
import { localePath, tr } from '@/lib/i18n';
import { Eye, EyeOff, ArrowRight, Loader2, AlertCircle, Mail, Lock, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, resendConfirmationEmail, verifyLoginCode, resendLoginCode } from '@/app/actions/auth';
import { normalizeDigits, LOGIN_EMAIL_KEY } from '@/lib/validation';

export default function Login() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const router = useRouter();
  // Keep where the visitor was heading (e.g. a picked booth) when they switch to sign-up
  const nextParam = useSearchParams().get('next');
  const nextQuery = nextParam ? `?next=${encodeURIComponent(nextParam)}` : '';
  
  // Password State
  const [showPassword, setShowPassword] = useState(false);
  const [emailValue, setEmailValue] = useState('');
  // Came from sign-up with an email that already has an account: fill it in once
  useEffect(() => {
    try {
      const fromSignup = sessionStorage.getItem(LOGIN_EMAIL_KEY);
      if (fromSignup) {
        sessionStorage.removeItem(LOGIN_EMAIL_KEY);
        setEmailValue(fromSignup); // eslint-disable-line react-hooks/set-state-in-effect
      }
    } catch {}
  }, []);
  
  // UI Feedback States
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Offer «resend activation link» for an unconfirmed email or a broken/expired verification link (either language)
  const [canResend, setCanResend] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Second step: the emailed code
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const goNext = (url: string) => {
    router.push(url);
    router.refresh();
  };

  const handleCodeSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    const formData = new FormData();
    formData.set('email', emailValue);
    formData.set('code', code);
    const next = new URLSearchParams(window.location.search).get('next');
    if (next) formData.set('next', next);
    try {
      const res = await verifyLoginCode(formData);
      if (res.success && res.redirectUrl) goNext(res.redirectUrl);
      else setErrorMessage(res.error || L('الرمز غير صحيح', 'The code is incorrect'));
    } catch {
      setErrorMessage(L('حدث خطأ غير متوقع', 'Something went wrong'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    setIsResending(true);
    setErrorMessage(null);
    const res = await resendLoginCode(emailValue);
    setIsResending(false);
    if (res.success) {
      setSuccessMessage(L('أرسلنا رمزاً جديداً، ولم يعد الرمز السابق صالحاً.', 'We sent a new code. The previous one no longer works.'));
      setCooldown(60);
    } else {
      setErrorMessage(res.error || L('تعذّر إرسال الرمز', 'Couldn\'t send the code'));
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const errorParam = params.get('error');
      const messageParam = params.get('message');

      if (errorParam) {
        setCanResend(true);
        if (errorParam.includes('expired') || errorParam.includes('otp_expired')) {
          setErrorMessage(L('انتهت صلاحية رابط التحقق، يرجى طلب رابط جديد أو تسجيل الدخول.', 'The verification link has expired. Request a new one or sign in.'));
        } else if (errorParam.includes('access_denied') || errorParam.includes('invalid') || errorParam.includes('failed')) {
          setErrorMessage(L('رابط التحقق غير صالح أو تم استخدامه مسبقاً.', 'The verification link is invalid or has already been used.'));
        } else {
          setErrorMessage(errorParam); // already decoded by URLSearchParams; decoding again throws on '%'
        }
      } else if (messageParam) {
        setSuccessMessage(messageParam);
      }
    }
  }, []);

  // Resend confirmation email
  const handleResend = async () => {
    if (!emailValue || !emailValue.includes('@')) {
      setErrorMessage(L('يرجى إدخال بريدك الإلكتروني في الحقل أدناه أولاً لإعادة إرسال رابط التفعيل', 'Enter your email below first, then resend the activation link'));
      return;
    }
    setIsResending(true);
    try {
      const res = await resendConfirmationEmail(emailValue);
      if (res.success) {
        setErrorMessage(null);
        setSuccessMessage(res.message || L('تم إرسال رابط تأكيد جديد إلى بريدك بنجاح.', 'We sent a new confirmation link to your email.'));
      } else {
        setErrorMessage(res.error || L('فشل إرسال رابط التفعيل', 'Couldn\'t send the activation link'));
      }
    } catch (err: any) {
      setErrorMessage(err.message || L('حدث خطأ أثناء إعادة إرسال الرابط', 'Something went wrong while resending the link'));
    } finally {
      setIsResending(false);
    }
  };

  // Email Password Login
  const handleEmailSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    const formData = new FormData(e.currentTarget);
    const next = new URLSearchParams(window.location.search).get('next');
    if (next) formData.set('next', next);

    try {
      const res = await signIn(formData);
      if (!res.success) {
        setErrorMessage(res.error || L('فشل تسجيل الدخول', 'Sign-in failed'));
        setCanResend(Boolean(res.needsConfirmation));
      } else if (res.needsCode) {
        setStep('code');
        setCode('');
        setCooldown(60);
        setSuccessMessage(null);
      } else if (res.redirectUrl) {
        goNext(res.redirectUrl);
      }
    } catch (err: any) {
      setErrorMessage(err.message || L('حدث خطأ غير متوقع', 'Something went wrong'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white">
      {/* Visual Side */}
      <div className="hidden md:flex flex-1 bg-gradient-to-br from-[#FFFFFF] via-[#F4F8FE] to-[#EAF3FF] relative overflow-hidden items-center justify-center p-12 text-center border-l border-slate-100">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-gradient-to-tr from-[#0868E9]/15 via-[#0868E9]/8 to-[#FF6D5C]/5 rounded-full blur-3xl"></div>
          <div className="absolute top-16 right-[-8%] w-72 h-72 rounded-full border border-[#0868E9]/15 border-dashed"></div>
          <div className="absolute bottom-16 left-[-8%] w-80 h-80 rounded-full border border-[#0868E9]/10"></div>
          <div className="absolute top-36 right-[12%] w-2.5 h-2.5 rounded-full bg-[#0868E9]/30"></div>
          <div className="absolute bottom-28 left-[10%] w-3 h-3 rounded-full bg-[#FF6D5C]/30"></div>
        </div>
        <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-md p-8 md:p-10 rounded-3xl shadow-xl border border-slate-100 text-center">
          <Link href={localePath(lang, '/')} className="inline-block mb-6 group" aria-label="بوث هب | Booth Hub">
            <img 
              src="/branding/logo.png?v=3" 
              alt="بوث هب | Booth Hub" 
              className="h-16 w-auto object-contain mx-auto transition-transform duration-300 group-hover:scale-105 drop-shadow-sm"
            />
          </Link>
          <h2 className="text-3xl font-extrabold text-[#102E70] mb-4 tracking-tight">{L('مرحباً بك في بوث هب', 'Welcome to Booth Hub')}</h2>
          <p className="text-[#65789A] text-base leading-relaxed mb-6 font-normal">
            {L('سجّل دخولك لمتابعة معارضك وحجوزاتك.', 'Sign in to follow your exhibitions and bookings.')}
          </p>
          <div className="inline-flex items-center gap-2 bg-[#F8FAFC] px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#102E70] border border-[#0868E9]/15 shadow-sm">
            <ShieldCheck size={16} className="text-[#0868E9]" />
            <span>{L('منصة موثوقة لحجز وإدارة المعارض والبوثات', 'A trusted platform for exhibition booths')}</span>
          </div>
        </div>
      </div>

      {/* Form Side */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 md:px-16 lg:px-24">
        <div className="w-full max-w-sm mx-auto">
          <Link href={localePath(lang, '/')} className="inline-flex items-center gap-2 text-sm text-[#65789A] hover:text-[#0868E9] transition-colors mb-6">
            <ArrowRight size={16} className="ltr:-scale-x-100" />
            <span>{L('العودة للرئيسية', 'Back to home')}</span>
          </Link>

          {/* Official Booth Hub Logo above form title (visible on all screen sizes) */}
          <div className="mb-6">
            <Link href={localePath(lang, '/')} className="inline-block group" aria-label="بوث هب | Booth Hub">
              <img 
                src="/branding/logo.png?v=3" 
                alt="بوث هب | Booth Hub" 
                className="h-11 sm:h-12 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
              />
            </Link>
          </div>

          <h1 className="text-2xl font-bold text-[#102E70] mb-2">{step === 'code' ? L('رمز التحقق', 'Verification code') : L('تسجيل الدخول', 'Sign in')}</h1>
          <p className="text-[#65789A] text-sm mb-6">
            {step === 'code'
              ? (lang === 'en'
                ? <>We sent a 6-digit code to <span className="font-bold text-[#102E70]">{emailValue}</span>. If you can&apos;t find it, check your spam folder.</>
                : <>أرسلنا رمزاً من 6 أرقام إلى <span dir="ltr" className="font-bold text-[#102E70]">{emailValue}</span>. إن لم تجده، فتحقق من مجلد الرسائل غير المرغوب فيها.</>)
              : L('أدخل بريدك الإلكتروني وكلمة المرور للدخول إلى حسابك', 'Enter your email and password to sign in')}
          </p>

          {/* Feedback Messages */}
          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex flex-col gap-2.5 text-xs leading-relaxed">
              <div className="flex items-start gap-3">
                <AlertCircle size={18} className="shrink-0 text-red-500 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              {step === 'password' && canResend && (
                <div className="pt-2 border-t border-red-200/60 flex items-center justify-between">
                  <span className="text-[11px] text-red-600">{L('لم تصلك الرسالة أو انتهت صلاحيتها؟', 'Didn\'t get the email, or did it expire?')}</span>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={isResending}
                    className="text-xs font-bold text-[#0868E9] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {isResending && <Loader2 size={13} className="animate-spin" />}
                    <span>{L('إعادة إرسال رابط التفعيل', 'Resend activation link')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {successMessage && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-start gap-3 text-xs leading-relaxed">
              <CheckCircle2 size={18} className="shrink-0 text-emerald-500 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {step === 'code' && (
            <form className="flex flex-col gap-4" onSubmit={handleCodeSubmit}>
              <input
                name="code"
                value={code}
                onChange={(e) => setCode(normalizeDigits(e.target.value).replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                aria-label={L('رمز التحقق', 'Verification code')}
                placeholder="••••••"
                dir="ltr"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-4 text-center font-mono text-2xl tracking-[0.5em] text-[#102E70] focus:border-[#0868E9] focus:outline-none focus:ring-1 focus:ring-[#0868E9]"
              />
              <button
                type="submit"
                disabled={isLoading || code.length < 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0868E9] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0868E9]/20 transition-colors hover:bg-[#0868E9]/90 disabled:opacity-60"
              >
                {isLoading && <Loader2 size={18} className="animate-spin" />}
                <span>{isLoading ? L('جاري التحقق...', 'Checking…') : L('تأكيد الدخول', 'Confirm')}</span>
              </button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={() => { setStep('password'); setErrorMessage(null); setSuccessMessage(null); }}
                  className="h-11 font-semibold text-[#65789A] hover:text-[#102E70]">
                  {L('رجوع', 'Back')}
                </button>
                <button type="button" onClick={handleResendCode} disabled={isResending || cooldown > 0}
                  className="inline-flex h-11 items-center gap-1.5 font-bold text-[#0868E9] disabled:text-slate-400">
                  {isResending && <Loader2 size={14} className="animate-spin" />}
                  {cooldown > 0 ? (lang === 'en' ? `Resend in ${cooldown}s` : `إعادة الإرسال بعد ${cooldown} ث`) : L('أرسل رمزاً جديداً', 'Send a new code')}
                </button>
              </div>
            </form>
          )}

          {/* EMAIL & PASSWORD LOGIN FORM */}
          <form className={`flex flex-col gap-5 ${step === 'code' ? 'hidden' : ''}`} onSubmit={handleEmailSubmit}>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#102E70]">{L('البريد الإلكتروني', 'Email')}</label>
              <div className="relative">
                <input 
                  type="email" 
                  name="email"
                  value={emailValue}
                  onChange={(e) => setEmailValue(e.target.value)}
                  required
                  placeholder="name@example.com"
                  className="w-full pl-4 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all text-left"
                  dir="ltr"
                />
                <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#102E70]">{L('كلمة المرور', 'Password')}</label>
                <Link href={localePath(lang, '/forgot-password')} className="text-xs text-[#0868E9] hover:underline">
                  {L('نسيت كلمة المرور؟', 'Forgot password?')}
                </Link>
              </div>
              <div className="relative">
                <input 
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all text-left"
                  dir="ltr"
                />
                <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <button 
                  type="button"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#102E70]"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? L('إخفاء كلمة المرور', 'Hide password') : L('إظهار كلمة المرور', 'Show password')}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isLoading}
              className={`w-full bg-[#0868E9] text-white py-3.5 rounded-xl font-bold hover:bg-[#0868E9]/90 transition-colors shadow-lg shadow-[#0868E9]/20 mt-2 flex items-center justify-center gap-2 text-sm ${
                isLoading ? 'opacity-70 cursor-not-allowed' : ''
              }`}
            >
              {isLoading && <Loader2 size={18} className="animate-spin" />}
              <span>{isLoading ? L('جاري التحقق...', 'Checking…') : L('متابعة', 'Continue')}</span>
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-[#65789A]">
            {L('ليس لديك حساب بعد؟', 'Don\'t have an account?')}{' '}
            <Link href={localePath(lang, '/register') + nextQuery} className="text-[#0868E9] font-bold hover:underline">
              {L('إنشاء حساب جديد', 'Create an account')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
