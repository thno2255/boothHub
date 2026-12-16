"use client"
import Link from 'next/link';
import { useLang } from '@/lib/use-lang';
import { localePath, tr } from '@/lib/i18n';
import { LOGIN_EMAIL_KEY } from '@/lib/validation';
import { ArrowRight, Store, LayoutDashboard, Loader2, CheckCircle2, AlertCircle, Mail, Lock, Phone, User, Building2, Eye, EyeOff } from 'lucide-react';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signUp } from '@/app/actions/auth';

export default function Register() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const router = useRouter();
  
  // «أنشئ معرضك كمنظم» links here with ?type=organizer
  const searchParams = useSearchParams();
  const [accountType, setAccountType] = useState<'exhibitor' | 'organizer'>(searchParams.get('type') === 'organizer' ? 'organizer' : 'exhibitor');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // UI States
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [accountExists, setAccountExists] = useState(false);
  const nextForLogin = searchParams.get('next');
  const loginHref = localePath(lang, '/login') + (nextForLogin ? `?next=${encodeURIComponent(nextForLogin)}` : '');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const formData = new FormData(e.currentTarget);
    formData.set('accountType', accountType);
    const next = searchParams.get('next');
    if (next) formData.set('next', next);

    try {
      const res = await signUp(formData);
      if (!res.success && res.accountExists) {
        // Hand the email to the sign-in page inside the browser (not in the link), then go there
        try { sessionStorage.setItem(LOGIN_EMAIL_KEY, String(formData.get('email') || '')); } catch {}
        setAccountExists(true);
        setErrorMessage(res.error || null);
        setTimeout(() => router.push(loginHref), 2500);
      } else if (!res.success) {
        setErrorMessage(res.error || L('حدث خطأ أثناء إنشاء الحساب', 'Something went wrong while creating the account'));
      } else if (res.message) {
        setSuccessMessage(res.message);
      } else if (res.redirectUrl) {
        router.push(res.redirectUrl);
        router.refresh();
      }
    } catch (err: any) {
      setErrorMessage(err.message || L('حدث خطأ غير متوقع', 'Something went wrong'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white">
      {/* Form Side */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 md:px-16 lg:px-20 overflow-y-auto">
        <div className="w-full max-w-lg mx-auto">
          <Link href={localePath(lang, '/')} className="inline-flex items-center gap-2 text-sm text-[#65789A] hover:text-[#0868E9] transition-colors mb-6">
            <ArrowRight size={16} className="ltr:-scale-x-100" />
            <span>{L('العودة للرئيسية', 'Back to home')}</span>
          </Link>

          <div className="mb-6">
            <Link href={localePath(lang, '/')} className="inline-block group" aria-label="بوث هب | Booth Hub">
              <img 
                src="/branding/logo.png?v=3" 
                alt="بوث هب | Booth Hub" 
                className="h-11 sm:h-12 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
              />
            </Link>
          </div>

          <h1 className="text-2xl font-bold text-[#102E70] mb-2">{L('انضم إلى بوث هب', 'Join Booth Hub')}</h1>
          <p className="text-[#65789A] text-sm mb-6">
            {L('أنشئ حسابك الجديد بالبريد الإلكتروني ورقم الجوال للبدء فوراً.', 'Create your account with your email and mobile number.')}
          </p>

          {/* Account Type Selector */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <button 
              type="button"
              onClick={() => setAccountType('exhibitor')}
              className={`p-4 rounded-2xl border-2 text-start transition-all flex flex-col gap-2 ${
                accountType === 'exhibitor' 
                  ? 'border-[#0868E9] bg-[#0868E9]/5 shadow-md shadow-[#0868E9]/10' 
                  : 'border-[#E2E8F0] bg-white hover:border-[#0868E9]/30'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accountType === 'exhibitor' ? 'bg-[#0868E9] text-white' : 'bg-[#F8FAFC] text-[#65789A]'}`}>
                <Store size={20} />
              </div>
              <h3 className={`font-bold ${accountType === 'exhibitor' ? 'text-[#102E70]' : 'text-[#65789A]'}`}>{L('عارض', 'Exhibitor')}</h3>
              <p className="text-xs text-[#65789A]">{L('استكشاف وحجز البوثات في المعارض', 'Find and book exhibition booths')}</p>
            </button>

            <button 
              type="button"
              onClick={() => setAccountType('organizer')}
              className={`p-4 rounded-2xl border-2 text-start transition-all flex flex-col gap-2 ${
                accountType === 'organizer' 
                  ? 'border-[#FF6D5C] bg-[#FF6D5C]/5 shadow-md shadow-[#FF6D5C]/10' 
                  : 'border-[#E2E8F0] bg-white hover:border-[#FF6D5C]/30'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accountType === 'organizer' ? 'bg-[#FF6D5C] text-white' : 'bg-[#F8FAFC] text-[#65789A]'}`}>
                <LayoutDashboard size={20} />
              </div>
              <h3 className={`font-bold ${accountType === 'organizer' ? 'text-[#102E70]' : 'text-[#65789A]'}`}>{L('منظم معرض', 'Organizer')}</h3>
              <p className="text-xs text-[#65789A]">{L('إدارة المعارض والمخططات والبوثات', 'Run exhibitions, plans and booths')}</p>
            </button>
          </div>

          {/* Feedback Alerts */}
          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-3 text-xs leading-relaxed">
              <AlertCircle size={18} className="shrink-0 text-red-500 mt-0.5" />
              <div className="flex flex-col gap-2">
                <span>{errorMessage}</span>
                {accountExists && (
                  <>
                    <span className="text-red-600/80">{L('نحوّلك إلى صفحة تسجيل الدخول…', 'Taking you to the sign-in page…')}</span>
                    <Link href={loginHref} className="self-start rounded-lg bg-[#0868E9] px-4 py-2 text-xs font-bold text-white hover:bg-[#0757c4]">
                      {L('تسجيل الدخول الآن', 'Sign in now')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}

          {successMessage && (
            <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 text-green-700 flex items-start gap-3 text-xs leading-relaxed">
              <CheckCircle2 size={18} className="shrink-0 text-green-500 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Registration Form */}
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            {/* Full Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#102E70]">{L('الاسم الكامل *', 'Full name *')}</label>
              <div className="relative">
                <input 
                  type="text" 
                  name="fullName"
                  required
                  placeholder={L('محمد أحمد', 'Your full name')}
                  className="w-full pl-4 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all"
                />
                <User size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#102E70]">{L('البريد الإلكتروني *', 'Email *')}</label>
              <div className="relative">
                <input 
                  type="email" 
                  name="email"
                  required
                  placeholder="name@example.com"
                  className="w-full pl-4 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all text-left"
                  dir="ltr"
                />
                <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
              <span className="text-[11px] text-[#65789A]">{L('يُستخدم هذا البريد لتسجيل الدخول إلى حسابك.', 'You\'ll use this email to sign in.')}</span>
            </div>

            {/* Phone Number */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-[#102E70]">{L('رقم الجوال *', 'Mobile number *')}</label>
              <div className="relative">
                <input 
                  type="tel" 
                  name="phone"
                  required
                  placeholder="05XXXXXXXX"
                  className="w-full pl-20 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all text-left"
                  dir="ltr"
                />
                <Phone size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500">
                  🇸🇦 +966
                </span>
              </div>
              <span className="text-[11px] text-[#65789A]">{L('يُسجّل رقم الجوال للتواصل الرسمي وإشعارات الحجوزات.', 'Used for official contact and booking updates.')}</span>
            </div>

            {/* Organization Name (If organizer) */}
            {accountType === 'organizer' && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#102E70]">{L('اسم الجهة أو الشركة المنظمة *', 'Organizing company *')}</label>
                <div className="relative">
                  <input 
                    type="text" 
                    name="organizationName"
                    required
                    placeholder={L('شركة المعارض الوطنية', 'Company name')}
                    className="w-full pl-4 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all"
                  />
                  <Building2 size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                </div>
              </div>
            )}

            {/* Passwords */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#102E70]">{L('كلمة المرور *', 'Password *')}</label>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    name="password"
                    required
                    minLength={6}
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

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#102E70]">{L('تأكيد كلمة المرور *', 'Confirm password *')}</label>
                <div className="relative">
                  <input 
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    required
                    minLength={6}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] focus:ring-1 focus:ring-[#0868E9] transition-all text-left"
                    dir="ltr"
                  />
                  <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <button 
                    type="button"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#102E70]"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? L('إخفاء كلمة المرور', 'Hide password') : L('إظهار كلمة المرور', 'Show password')}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Terms */}
            <div className="flex items-start gap-2 mt-2">
              <input 
                type="checkbox" 
                id="terms" 
                required 
                className="mt-1 w-4 h-4 rounded border-gray-300 text-[#0868E9] focus:ring-[#0868E9]" 
              />
              <label htmlFor="terms" className="text-xs text-[#65789A]">
                {L('أوافق على', 'I agree to the')} <Link href={localePath(lang, '/terms')} className="text-[#0868E9] hover:underline font-semibold">{L('الشروط والأحكام', 'Terms')}</Link> {L('و', 'and')} <Link href={localePath(lang, '/privacy')} className="text-[#0868E9] hover:underline font-semibold">{L('سياسة الخصوصية', 'Privacy Policy')}</Link>.
              </label>
            </div>

            {/* Submit Button */}
            <button 
              type="submit" 
              disabled={isLoading}
              className={`w-full text-white py-3.5 rounded-xl font-bold transition-all shadow-lg mt-2 flex items-center justify-center gap-2 text-sm ${
                accountType === 'organizer' 
                  ? 'bg-[#FF6D5C] hover:bg-[#FF6D5C]/90 shadow-[#FF6D5C]/20' 
                  : 'bg-[#0868E9] hover:bg-[#0868E9]/90 shadow-[#0868E9]/20'
              } ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {isLoading && <Loader2 size={18} className="animate-spin" />}
              <span>{isLoading ? L('جاري إنشاء الحساب...', 'Creating your account…') : L('إنشاء الحساب', 'Create account')}</span>
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-[#65789A]">
            {L('لديك حساب بالفعل؟', 'Already have an account?')}{' '}
            <Link href={localePath(lang, '/login') + (searchParams.get('next') ? `?next=${encodeURIComponent(searchParams.get('next')!)}` : '')} className="text-[#0868E9] font-bold hover:underline">
              {L('تسجيل الدخول', 'Sign in')}
            </Link>
          </div>
        </div>
      </div>

      {/* Visual Side */}
      <div className="hidden md:flex flex-1 bg-gradient-to-tl from-[#FFFFFF] via-[#F4F8FE] to-[#EAF3FF] relative overflow-hidden items-center justify-center p-12 text-center border-r border-[#E2E8F0]">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-gradient-to-tr from-[#0868E9]/15 via-[#0868E9]/8 to-[#FF6D5C]/5 rounded-full blur-3xl"></div>
          <div className="absolute bottom-16 right-[-8%] w-72 h-72 rounded-full border border-[#0868E9]/15 border-dashed"></div>
        </div>
        <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-md p-8 rounded-3xl shadow-2xl border border-[#E2E8F0]">
          <Link href={localePath(lang, '/')} className="inline-block mb-6 group" aria-label="بوث هب | Booth Hub">
            <img 
              src="/branding/logo.png?v=3" 
              alt="بوث هب | Booth Hub" 
              className="h-14 w-auto object-contain mx-auto transition-transform duration-300 group-hover:scale-105 drop-shadow-sm"
            />
          </Link>
          <h2 className="text-2xl font-bold text-[#102E70] mb-4">{L('انضم إلى مجتمع بوث هب', 'Join Booth Hub')}</h2>
          <p className="text-[#65789A] text-sm leading-relaxed mb-6">
            {L('سواء كنت عارضاً تبحث عن أفضل موقع في المعارض أو منظماً يسعى لأتمتة حجوزات البوثات، بوث هب هي المنصة الأمثل لك.', 'Whether you want a good spot at an exhibition or you run one and want booking requests in one place, Booth Hub is built for you.')}
          </p>
          <div className="grid grid-cols-2 gap-4 text-xs font-medium text-[#65789A]">
            <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
              <p className="font-bold text-[#102E70] mb-1">{L('تسجيل موحد', 'One account')}</p>
              <p className="text-gray-500">{L('بالبريد الإلكتروني والجوال', 'Email and mobile')}</p>
            </div>
            <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
              <p className="font-bold text-[#102E70] mb-1">{L('مخطط تفاعلي', 'Interactive plan')}</p>
              <p className="text-gray-500">{L('رؤية كاملة لمواقع البوثات', 'See every booth on the hall plan')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
