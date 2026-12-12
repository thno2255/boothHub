import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bell, LogOut, Store, MessageCircle } from 'lucide-react';
import { getUserBookings } from '@/app/actions/bookings';
import { markAllNotificationsRead } from '@/app/actions/notifications';
import { signOut } from '@/app/actions/auth';
import { createClient } from '@/lib/supabase/server';
import { BOOKING_STATUS, formatDate, formatDateTime, formatSAR } from '@/lib/format';
import { StatusBadge } from '@/components/admin/AdminUI';
import CancelBookingButton from '@/components/ExhibitorBookingActions';
import ThemeToggle from '@/components/ThemeToggle';
import BoothLocatorButton from '@/components/BoothLocatorButton';

export const dynamic = 'force-dynamic';

const NOTE_DOT: Record<string, string> = {
  success: 'bg-emerald-500', error: 'bg-red-500', warning: 'bg-amber-500', info: 'bg-[#0868E9]',
};

export default async function ExhibitorDashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/dashboard/exhibitor');

  const [{ data: profile }, bookings, { data: notes }] = await Promise.all([
    supabase.from('profiles').select('full_name, account_type').eq('id', user.id).maybeSingle(),
    getUserBookings(),
    supabase.from('notifications').select('id, title, message, type, is_read, created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
  ]);

  if (profile?.account_type === 'organizer') redirect('/dashboard/organizer');

  const notifications = notes || [];
  const unread = notifications.filter(n => !n.is_read).length;
  const confirmed = bookings.filter(b => b.status === 'confirmed').length;
  const pending = bookings.filter(b => b.status === 'pending').length;
  const name = profile?.full_name || user.email || '';

  const navItem = 'inline-flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold transition';

  return (
    <div className="min-h-screen bg-slate-50 text-right" dir="rtl">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="بوث هب">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/branding/logo.png?v=3" alt="بوث هب" className="h-8 w-auto sm:h-9" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-left">
              <p className="line-clamp-1 text-sm font-bold text-[#102E70]">{name}</p>
              <p className="text-xs text-slate-500">حساب عارض</p>
            </div>
            <Link href="/dashboard/account" className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">حسابي</Link>
            <ThemeToggle />
            <form action={signOut}>
              <button type="submit" aria-label="تسجيل الخروج" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-600 hover:bg-red-50">
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6" aria-label="أقسام لوحة العارض">
          <a href="#bookings" className={`${navItem} shrink-0 bg-[#EDF5FF] text-[#0868E9]`}>حجوزاتي</a>
          <a href="#notifications" className={`${navItem} shrink-0 bg-white text-slate-600 ring-1 ring-slate-200`}>
            <Bell size={16} />الإشعارات
            {unread > 0 && <span className="rounded-full bg-[#FF6D5C] px-1.5 text-xs font-bold text-white">{unread}</span>}
          </a>
          <Link href="/explore" className={`${navItem} shrink-0 bg-white text-slate-600 ring-1 ring-slate-200`}><Store size={16} />المعارض</Link>
          <Link href="/ai-assistant" className={`${navItem} shrink-0 bg-white text-slate-600 ring-1 ring-slate-200`}><MessageCircle size={16} />المساعد</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-[#102E70] sm:text-2xl">أهلاً {profile?.full_name || ''}</h1>
            <p className="mt-1 text-sm text-slate-500">هنا طلبات حجزك وردود المنظمين عليها.</p>
          </div>
          <Link href="/dashboard/exhibitor/book" className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0] sm:self-auto">
            <Store size={16} />احجز بوث
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {[
            { label: 'كل الطلبات', value: bookings.length, color: 'text-[#102E70]' },
            { label: 'مؤكدة', value: confirmed, color: 'text-emerald-600' },
            { label: 'قيد المراجعة', value: pending, color: 'text-amber-600' },
          ].map(c => (
            <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs text-slate-500 sm:text-sm">{c.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <section id="bookings" className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-bold text-[#102E70]">حجوزاتي</h2>
          {bookings.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-slate-500">ليس لديك طلبات حجز بعد.</p>
              <Link href="/dashboard/exhibitor/book" className="mt-4 inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white">احجز بوثك الأول</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {bookings.map(b => {
                const s = BOOKING_STATUS[b.status] || { label: b.status, tone: 'slate' as const };
                return (
                  <li key={b.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/explore/${b.exhibition_id}`} className="font-bold text-[#102E70] hover:text-[#0868E9]">{b.exhibition_title}</Link>
                        <StatusBadge label={s.label} tone={s.tone} />
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        بوث {b.booth_number || '—'} · {formatSAR(b.total_amount)} · <span className="font-mono">{b.booking_reference}</span> · {formatDate(b.created_at)}
                      </p>
                    </div>
                    {(b.status === 'pending' || b.status === 'confirmed') && (
                      <div className="flex flex-wrap gap-2">
                        <BoothLocatorButton exhibitionId={b.exhibition_id} boothId={b.booth_id} title={b.exhibition_title || 'المعرض'} />
                        <CancelBookingButton bookingId={b.id} reference={b.booking_reference} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section id="notifications" className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-[#102E70]">الإشعارات</h2>
            {unread > 0 && (
              <form action={markAllNotificationsRead}>
                <button type="submit" className="h-10 rounded-xl px-3 text-sm font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">تعليم الكل كمقروء</button>
              </form>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">لا توجد إشعارات. ستظهر هنا ردود المنظمين على طلباتك.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.map(n => (
                <li key={n.id} className={`flex gap-3 px-5 py-4 ${n.is_read ? '' : 'bg-[#EDF5FF]/50'}`}>
                  <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${NOTE_DOT[n.type] || NOTE_DOT.info}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102E70]">{n.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
