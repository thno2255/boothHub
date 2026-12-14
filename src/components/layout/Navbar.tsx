"use client"
import Link from 'next/link';
import { useSitePath } from '@/lib/use-site-path';
import { Menu, X, Bell, User, LogOut, Settings, ChevronDown, ShieldCheck } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import ThemeToggle from '@/components/layout/ThemeToggle';
import LanguageSwitch from '@/components/layout/LanguageSwitch';
import { langFromPath, localePath, tr, dirOf } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { signOut } from '@/app/actions/auth';

export default function Navbar() {
  const pathname = useSitePath();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const userDropdownRef = useRef<HTMLDivElement>(null);

  const lang = langFromPath(pathname);
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const base = lang === 'en' ? pathname.replace(/^\/en/, '') || '/' : pathname;
  const navLinks = [
    { href: localePath(lang, '/'), label: L('الرئيسية', 'Home'), isActive: base === '/' },
    { href: localePath(lang, '/explore'), label: L('استكشاف المعارض', 'Exhibitions'), isActive: base === '/explore' || base.startsWith('/explore/') },
    { href: localePath(lang, '/how-it-works'), label: L('كيف تعمل المنصة؟', 'How it works'), isActive: base === '/how-it-works' },
    { href: localePath(lang, '/about'), label: L('من نحن', 'About'), isActive: base === '/about' },
  ];

  useEffect(() => {
    const supabase = createClient();
    
    // The session is read from the browser (no network), and the last known profile is shown
    // straight away from a small cache; the real profile and admin flag refresh in the background.
    async function loadUser() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const sessionUser = session?.user ?? null;
        setUser(sessionUser);
        if (!sessionUser) return;

        const cacheKey = `bh_nav_${sessionUser.id}`;
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
          if (cached) { setProfile(cached.profile); setIsAdmin(cached.isAdmin === true); }
        } catch { /* storage unavailable */ }
        setLoading(false);

        const [{ data: profile }, { data: admin }, { count }] = await Promise.all([
          supabase.from('profiles').select('full_name, account_type, email').eq('id', sessionUser.id).maybeSingle(),
          supabase.rpc('is_platform_admin'),
          supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', sessionUser.id).eq('is_read', false),
        ]);
        setUnread(count || 0);
        setProfile(profile);
        setIsAdmin(admin === true);
        try { localStorage.setItem(cacheKey, JSON.stringify({ profile, isAdmin: admin === true })); } catch { /* ignore */ }
      } catch (e) {
        console.error('Error fetching user:', e);
      } finally {
        setLoading(false);
      }
    }

    loadUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) {
        setProfile(null);
        setIsAdmin(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Close menus on route change
  useEffect(() => {
    setIsUserDropdownOpen(false);
    setIsMenuOpen(false);
  }, [pathname]);

  // Handle click outside, touch outside, and Escape key for user dropdown
  useEffect(() => {
    if (!isUserDropdownOpen) return;

    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsUserDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserDropdownOpen]);

  // Resolve dashboard URL and role label
  const isOrganizer = profile?.account_type === 'organizer' || user?.user_metadata?.account_type === 'organizer';
  const dashboardUrl = isOrganizer ? '/dashboard/organizer' : '/dashboard/exhibitor';
  const roleLabel = isAdmin
    ? L('إدارة المنصة', 'Platform admin')
    : isOrganizer 
      ? L('منظم معارض', 'Organizer')
      : L('عارض', 'Exhibitor');

  // Handle clean sign out
  const handleSignOut = async () => {
    setIsUserDropdownOpen(false);
    setIsMenuOpen(false);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Client signOut error:', err);
    }
    try {
      await signOut();
    } catch {
      // server action redirect handled
    }
    setUser(null);
    setProfile(null);
    window.location.href = '/';
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white border-b border-[#E2E8F0]/80 shadow-[0_2px_10px_rgba(8,43,120,0.03)]">
      <div className="container mx-auto px-4 md:px-8 h-20 flex items-center justify-between">
        
        {/* Right side (RTL): Booth Hub Official Logo */}
        <div className="flex items-center">
          <Link href={localePath(lang, '/')} className="flex items-center group py-1" aria-label="بوث هب | Booth Hub">
            <img 
              src="/branding/logo.png?v=3" 
              alt="بوث هب | Booth Hub" 
              className="h-10 sm:h-11 md:h-12 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </Link>
        </div>

        {/* Center: Navigation Links */}
        <nav className="hidden lg:flex items-center gap-8 text-[15px] font-medium">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.isActive ? 'page' : undefined}
              className={`relative py-2 transition-colors ${
                link.isActive
                  ? 'text-[#102E70] font-bold'
                  : 'text-[#65789A] hover:text-[#0868E9] font-medium'
              }`}
            >
              {link.label}
              {link.isActive && (
                <span className="absolute bottom-0 right-0 left-0 h-[2.5px] bg-[#FF6D5C] rounded-full"></span>
              )}
            </Link>
          ))}
        </nav>

        {/* Left side (RTL): Auth / Profile & Notifications */}
        <div className="flex items-center gap-2 sm:gap-3.5">
          {!loading && user ? (
            <>
              <LanguageSwitch className="hidden sm:inline-flex" />
              <ThemeToggle className="hidden sm:inline-flex" />
              {/* Notifications: opens the notifications section of the user's dashboard */}
              <Link
                href={isOrganizer ? '/dashboard/organizer?tab=notifications' : '/dashboard/exhibitor#notifications'}
                className="w-10 h-10 flex items-center justify-center text-[#65789A] hover:text-[#0868E9] hover:bg-[#F4F8FF] rounded-xl border border-[#E2E8F0] transition-colors relative"
                title={L('الإشعارات', 'Notifications')}
                aria-label={unread ? L(`الإشعارات: ${unread} غير مقروءة`, `Notifications: ${unread} unread`) : L('الإشعارات', 'Notifications')}
              >
                <Bell size={18} />
                {unread > 0 && <span className="absolute -top-1 -left-1 min-w-5 h-5 px-1 bg-[#FF6D5C] rounded-full ring-2 ring-white text-[10px] font-bold leading-5 text-white text-center">{unread > 9 ? '9+' : unread}</span>}
              </Link>
              
              {/* User Account Menu with interactive Click & Touch */}
              <div className="relative" ref={userDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsUserDropdownOpen((prev) => !prev)}
                  aria-expanded={isUserDropdownOpen}
                  aria-haspopup="true"
                  aria-controls="user-account-dropdown"
                  aria-label={L('قائمة حساب المستخدم', 'Account menu')}
                  className="flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 bg-[#F4F8FF] hover:bg-[#EAF2FF] active:bg-[#E2EDFF] rounded-xl border border-[#E2E8F0] transition-all duration-150 cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[#0868E9]/40"
                >
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#102E70] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                    {profile?.full_name ? profile.full_name.charAt(0) : <User size={14} />}
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-[#102E70] max-w-[85px] sm:max-w-[130px] md:max-w-[180px] truncate">
                    {profile?.full_name || L('حسابي', 'My account')}
                  </span>
                  <ChevronDown 
                    size={14} 
                    className={`text-[#65789A] transition-transform duration-200 shrink-0 ${isUserDropdownOpen ? 'rotate-180 text-[#0868E9]' : ''}`} 
                  />
                </button>
                
                {/* Dropdown Menu */}
                {isUserDropdownOpen && (
                  <div
                    id="user-account-dropdown"
                    role="menu"
                    aria-orientation="vertical"
                    className="absolute left-0 mt-2 w-56 sm:w-64 max-w-[calc(100vw-2rem)] bg-white border border-[#E2E8F0] rounded-2xl shadow-xl shadow-[#102E70]/10 py-2 z-[100] animate-in fade-in zoom-in-95 duration-150 origin-top-left"
                    dir={dirOf(lang)}
                  >
                    {/* User profile card in dropdown */}
                    <div className="px-4 py-2.5 border-b border-[#E2E8F0]/80 mb-1">
                      <p className="text-xs text-[#65789A]">{L('مرحباً بك', 'Welcome')}</p>
                      <p className="text-sm font-bold text-[#102E70] truncate mt-0.5">
                        {profile?.full_name || user?.user_metadata?.full_name || L('مستخدم بوث هب', 'Booth Hub user')}
                      </p>
                      {user?.email && (
                        <p className="text-xs text-[#65789A] truncate mt-0.5" dir="ltr">
                          {user.email}
                        </p>
                      )}
                      <span className="inline-block mt-2 px-2 py-0.5 text-[10px] font-bold rounded-md bg-[#F4F8FF] text-[#0868E9] border border-[#0868E9]/20">
                        {roleLabel}
                      </span>
                    </div>

                    <div className="p-1.5 flex flex-col gap-1">
                      {isAdmin && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-[#102E70] hover:bg-[#F4F8FF] rounded-xl text-sm font-bold transition-colors"
                        >
                          <ShieldCheck size={16} className="text-[#0868E9]" />
                          <span>{L('لوحة الإدارة', 'Admin panel')}</span>
                        </Link>
                      )}
                      <Link 
                        href={dashboardUrl} 
                        role="menuitem"
                        onClick={() => setIsUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-[#102E70] hover:bg-[#F4F8FF] rounded-xl text-sm font-medium transition-colors"
                      >
                        <Settings size={16} className="text-[#0868E9]" />
                        <span>{L('لوحة التحكم', 'Dashboard')}</span>
                      </Link>
                      <Link
                        href="/dashboard/account"
                        role="menuitem"
                        onClick={() => setIsUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-[#102E70] hover:bg-[#F4F8FF] rounded-xl text-sm font-medium transition-colors"
                      >
                        <User size={16} className="text-[#0868E9]" />
                        <span>{L('حسابي', 'My account')}</span>
                      </Link>
                      
                      <button 
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        className="flex items-center gap-2.5 px-3 py-2 text-[#FF6D5C] hover:bg-red-50 rounded-xl text-sm font-medium w-full text-right transition-colors cursor-pointer"
                      >
                        <LogOut size={16} />
                        <span>{L('تسجيل الخروج', 'Sign out')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : !loading ? (
            <>
              <LanguageSwitch className="hidden sm:inline-flex" />
              <ThemeToggle className="hidden sm:inline-flex" />

              {/* Login button: White with blue border */}
              <Link 
                href={localePath(lang, '/login')} 
                className="hidden sm:inline-flex px-3.5 sm:px-5 py-2 sm:py-2.5 bg-white text-[#102E70] border border-[#0868E9] rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#F4F8FF] hover:border-[#102E70] transition-all duration-200 shadow-sm"
              >
                {L('تسجيل الدخول', 'Sign in')}
              </Link>

              {/* Register button: Coral with white text */}
              <Link 
                href={localePath(lang, '/register')} 
                className="hidden sm:inline-flex px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#FF6D5C] text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#FF6D5C]/90 transition-all duration-200 shadow-sm shadow-[#FF6D5C]/20"
              >
                {L('إنشاء حساب', 'Sign up')}
              </Link>
            </>
          ) : null}

          {/* Mobile menu hamburger */}
          <button 
            type="button"
            className="lg:hidden inline-flex h-11 w-11 items-center justify-center text-[#102E70] hover:bg-[#F4F8FF] rounded-xl transition-colors cursor-pointer" 
            onClick={() => {
              setIsMenuOpen(!isMenuOpen);
              setIsUserDropdownOpen(false);
            }}
            aria-label={isMenuOpen ? L('إغلاق القائمة', 'Close menu') : L('فتح القائمة', 'Open menu')}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMenuOpen && (
        <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-5 py-6 flex flex-col gap-3 shadow-lg animate-in slide-in-from-top-2 duration-150">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsMenuOpen(false)}
              aria-current={link.isActive ? 'page' : undefined}
              className={`px-3 py-2 rounded-xl transition-colors ${
                link.isActive
                  ? 'text-[#102E70] font-bold bg-[#F4F8FF]'
                  : 'text-[#65789A] hover:text-[#0868E9]'
              }`}
            >
              {link.label}
            </Link>
          ))}
          
          <div className="h-px w-full bg-[#E2E8F0] my-2"></div>
          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-sm font-semibold text-[#65789A]">{L('المظهر', 'Appearance')}</span>
            <div className="flex items-center gap-1"><LanguageSwitch /><ThemeToggle /></div>
          </div>
          
          {user ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3 p-3 bg-[#F4F8FF] rounded-2xl border border-[#E2E8F0] mb-1">
                <div className="w-10 h-10 rounded-xl bg-[#102E70] text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                  {profile?.full_name ? profile.full_name.charAt(0) : <User size={18} />}
                </div>
                <div className="flex flex-col overflow-hidden text-right flex-1">
                  <span className="text-sm font-bold text-[#102E70] truncate">
                    {profile?.full_name || L('حسابي', 'My account')}
                  </span>
                  {user?.email && (
                    <span className="text-xs text-[#65789A] truncate" dir="ltr">
                      {user.email}
                    </span>
                  )}
                  <span className="inline-block mt-1 text-[10px] font-bold text-[#0868E9]">
                    {roleLabel}
                  </span>
                </div>
              </div>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setIsMenuOpen(false)}
                  className="py-2.5 px-4 bg-[#0868E9] hover:bg-[#075ad0] text-white font-bold rounded-xl text-center flex items-center justify-center gap-2 text-sm transition-colors"
                >
                  <ShieldCheck size={16} />
                  <span>{L('لوحة الإدارة', 'Admin panel')}</span>
                </Link>
              )}
              <Link 
                href={dashboardUrl} 
                onClick={() => setIsMenuOpen(false)}
                className="py-2.5 px-4 bg-[#F4F8FF] hover:bg-[#EAF2FF] text-[#102E70] font-bold rounded-xl text-center border border-[#E2E8F0] flex items-center justify-center gap-2 text-sm transition-colors"
              >
                <Settings size={16} className="text-[#0868E9]" />
                <span>{L('لوحة التحكم', 'Dashboard')}</span>
              </Link>
              <button 
                type="button"
                onClick={handleSignOut} 
                className="w-full py-2.5 px-4 text-[#FF6D5C] hover:bg-red-50 rounded-xl font-bold text-center transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <LogOut size={16} />
                <span>{L('تسجيل الخروج', 'Sign out')}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <Link 
                href={localePath(lang, '/login')} 
                onClick={() => setIsMenuOpen(false)}
                className="py-2.5 text-center bg-white text-[#102E70] border border-[#0868E9] rounded-xl font-semibold hover:bg-[#F4F8FF] transition-colors"
              >
                {L('تسجيل الدخول', 'Sign in')}
              </Link>
              <Link 
                href={localePath(lang, '/register')} 
                onClick={() => setIsMenuOpen(false)}
                className="py-2.5 text-center bg-[#FF6D5C] text-white rounded-xl font-semibold shadow-sm hover:bg-[#FF6D5C]/90 transition-colors"
              >
                {L('إنشاء حساب', 'Sign up')}
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
