import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bell, LogOut, Store, MessageCircle } from 'lucide-react';
import { getUserBookings } from '@/app/actions/bookings';
import { markAllNotificationsRead } from '@/app/actions/notifications';
import { signOut } from '@/app/actions/auth';
import { createClient } from '@/lib/supabase/server';
import { BOOKING_STATUS, formatDate, formatDateTime, formatSAR, statusLabel } from '@/lib/format';
import { getLang } from '@/lib/lang-server';
import { dirOf, localePath, tr } from '@/lib/i18n';
import { StatusBadge } from '@/components/admin/AdminUI';
import CancelBookingButton from '@/components/bookings/ExhibitorBookingActions';
import { canExhibitorCancelConfirmed } from '@/lib/exhibition-dates';
import ThemeToggle from '@/components/layout/ThemeToggle';
import LanguageSwitch from '@/components/layout/LanguageSwitch';
import { notificationText } from '@/lib/notification-text';
import BoothLocatorButton from '@/components/hall/BoothLocatorButton';
import ManagedBookingPayment from '@/components/bookings/ManagedBookingPayment';
import { getMyPaymentInfo } from '@/app/actions/payments';

export const dynamic = 'force-dynamic';

const NOTE_DOT: Record<string, string> = {
  success: 'bg-emerald-500', error: 'bg-red-500', warning: 'bg-amber-500', info: 'bg-[#0868E9]',
};

export default async function ExhibitorDashboard() {
  const lang = await getLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=/dashboard/exhibitor`);

  const [{ data: profile }, bookings, { data: notes }, { data: contactRows }] = await Promise.all([
    supabase.from('profiles').select('full_name, account_type').eq('id', user.id).maybeSingle(),
    getUserBookings(),
    supabase.from('notifications').select('id, title, message, type, is_read, created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
    // Organizer contact for confirmed bookings only (migration 020)
    supabase.rpc('my_booking_contacts'),
  ]);
  type Contact = { booking_id: string; organization_name: string | null; phone: string | null; email: string | null; managed_by_platform: boolean };
  const contacts = new Map(((contactRows || []) as Contact[]).map(c => [c.booking_id, c]));

  if (profile?.account_type === 'organizer') redirect('/dashboard/organizer');

  // Bank details and receipts: bookings the Booth Hub team manages, and organizer bookings with a deposit (migration 028)
  const active = (b: (typeof bookings)[number]) => b.status === 'pending' || b.status === 'confirmed';
  const paysHere = (b: (typeof bookings)[number]) => active(b) && (b.managed_by_platform || (b.payment_stage || 'none') !== 'none');
  const paying = bookings.filter(paysHere);
  const paymentInfo = paying.length
    ? await getMyPaymentInfo(paying.map(b => b.id), paying.filter(b => !b.managed_by_platform).map(b => b.exhibition_id))
    : { bank: null, organizerBanks: {} as Record<string, null>, payments: [] };

  const notifications = notes || [];
  const unread = notifications.filter(n => !n.is_read).length;
  const confirmed = bookings.filter(b => b.status === 'confirmed').length;
  const pending = bookings.filter(b => b.status === 'pending').length;
  const name = profile?.full_name || user.email || '';

  const navItem = 'inline-flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold transition';

  return (
    <div className="min-h-screen bg-slate-50 text-start" dir={dirOf(lang)}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={localePath(lang, '/')} aria-label={L('بوث هب', 'Booth Hub')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/branding/logo.png?v=3" alt={L('بوث هب', 'Booth Hub')} className="h-8 w-auto sm:h-9" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-end">
              <p className="line-clamp-1 text-sm font-bold text-[#102E70]">{name}</p>
              <p className="text-xs text-slate-500">{L('حساب عارض', 'Exhibitor account')}</p>
            </div>
            <Link href="/dashboard/account" className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">{L('حسابي', 'My account')}</Link>
            <LanguageSwitch />
            <ThemeToggle />
            <form action={signOut}>
              <button type="submit" aria-label={L('تسجيل الخروج', 'Sign out')} className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-600 hover:bg-red-50">
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6" aria-label={L('أقسام لوحة العارض', 'Exhibitor dashboard sections')}>
          <a href="#bookings" className={`${navItem} shrink-0 bg-[#EDF5FF] text-[#0868E9]`}>{L('حجوزاتي', 'My bookings')}</a>
          <a href="#notifications" className={`${navItem} shrink-0 bg-white text-slate-600 ring-1 ring-slate-200`}>
            <Bell size={16} />{L('الإشعارات', 'Notifications')}
            {unread > 0 && <span className="rounded-full bg-[#FF6D5C] px-1.5 text-xs font-bold text-white">{unread}</span>}
          </a>
          <Link href={localePath(lang, '/explore')} className={`${navItem} shrink-0 bg-white text-slate-600 ring-1 ring-slate-200`}><Store size={16} />{L('المعارض', 'Exhibitions')}</Link>
          {lang !== 'en' && <Link href="/ai-assistant" className={`${navItem} shrink-0 bg-white text-slate-600 ring-1 ring-slate-200`}><MessageCircle size={16} />{L('المساعد', 'Assistant')}</Link>}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-[#102E70] sm:text-2xl">{L('أهلاً', 'Hi')} {profile?.full_name || ''}</h1>
            <p className="mt-1 text-sm text-slate-500">{L('هنا طلبات حجزك وردود المنظمين عليها.', 'Your booking requests and organizers’ replies.')}</p>
          </div>
          <Link href="/dashboard/exhibitor/book" className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0] sm:self-auto">
            <Store size={16} />{L('احجز بوث', 'Book a booth')}
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {[
            { label: L('كل الطلبات', 'All requests'), value: bookings.length, color: 'text-[#102E70]' },
            { label: L('مؤكدة', 'Confirmed'), value: confirmed, color: 'text-emerald-600' },
            { label: L('قيد المراجعة', 'Under review'), value: pending, color: 'text-amber-600' },
          ].map(c => (
            <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs text-slate-500 sm:text-sm">{c.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <section id="bookings" className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-bold text-[#102E70]">{L('حجوزاتي', 'My bookings')}</h2>
          {bookings.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-slate-500">{L('ليس لديك طلبات حجز بعد.', 'You have no booking requests yet.')}</p>
              <Link href="/dashboard/exhibitor/book" className="mt-4 inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white">{L('احجز بوثك الأول', 'Book your first booth')}</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {bookings.map(b => {
                const st = BOOKING_STATUS[b.status];
                const s = { label: statusLabel(st, lang, b.status), tone: st?.tone || ('slate' as const) };
                return (
                  <li key={b.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {b.exhibition_visible !== false ? (
                          <Link href={localePath(lang, `/explore/${b.exhibition_id}`)} className="font-bold text-[#102E70] hover:text-[#0868E9]">{b.exhibition_title}</Link>
                        ) : (
                          <span className="font-bold text-slate-500">{b.exhibition_title}</span>
                        )}
                        <StatusBadge label={s.label} tone={s.tone} />
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        {L('بوث', 'Booth')} {b.booth_number || '—'} · {formatSAR(b.total_amount, lang)} · <span className="font-mono">{b.booking_reference}</span> · {formatDate(b.created_at, lang)}
                      </p>
                      {paysHere(b) && (
                        <ManagedBookingPayment
                          payee={b.managed_by_platform ? 'platform' : 'organizer'}
                          bookingId={b.id}
                          reference={b.booking_reference}
                          status={b.status}
                          stage={b.payment_stage || 'none'}
                          total={b.total_amount}
                          depositAmount={b.deposit_amount ?? null}
                          depositDueAt={b.deposit_due_at ?? null}
                          balanceDueDate={b.balance_due_date ?? null}
                          amountPaid={b.amount_paid || 0}
                          bank={b.managed_by_platform ? paymentInfo.bank : paymentInfo.organizerBanks[b.exhibition_id] ?? null}
                          payments={paymentInfo.payments.filter(x => x.booking_id === b.id)}
                        />
                      )}
                      {b.status === 'confirmed' && !b.managed_by_platform && (() => {
                        const c = contacts.get(b.id);
                        return (
                          <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-sm">
                            <p className="font-bold text-emerald-800">{L('الخطوة التالية: الدفع والتجهيز', 'Next step: payment and setup')}</p>
                            {c?.managed_by_platform ? (
                              <p className="mt-1 text-slate-600">
                                {L('يتواصل معك فريق بوث هب لترتيب الدفع وتجهيز البوث. لأي سؤال ', 'The Booth Hub team will contact you to arrange payment and booth setup. For any question, ')}
                                <Link href={localePath(lang, '/contact')} className="font-bold text-[#0868E9] hover:underline">{L('تواصل معنا', 'contact us')}</Link>.
                              </p>
                            ) : (
                              <>
                                <p className="mt-1 text-slate-600">{(b.payment_stage || 'none') !== 'none'
                                  ? L('لتجهيز البوث أو لأي سؤال تواصل مع المنظم، واذكر رقم الحجز.', 'For booth setup or any question, contact the organizer and quote your booking number.')
                                  : L('الدفع لا يتم عبر المنصة. تواصل مع المنظم لترتيب الدفع وتجهيز البوث، واذكر رقم الحجز.', 'Payment isn’t made on the platform. Contact the organizer to arrange payment and booth setup, and quote your booking number.')}</p>
                                {c && (c.phone || c.email) ? (
                                  <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-slate-700">
                                    {c.organization_name && <span className="font-bold">{c.organization_name}</span>}
                                    {c.phone && <a href={`tel:${c.phone}`} dir="ltr" className="font-mono text-[#0868E9] hover:underline">{c.phone}</a>}
                                    {c.email && <a href={`mailto:${c.email}`} dir="ltr" className="text-[#0868E9] hover:underline">{c.email}</a>}
                                  </p>
                                ) : (
                                  <p className="mt-1.5 text-slate-600">
                                    {L('لم تضف الجهة وسيلة تواصل بعد. ', 'The organizer hasn’t added contact details yet. ')}
                                    <Link href={localePath(lang, '/contact')} className="font-bold text-[#0868E9] hover:underline">{L('تواصل معنا ونوصلك بها', 'Contact us and we’ll connect you')}</Link>.
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    {(b.status === 'pending' || b.status === 'confirmed') && (
                      <div className="flex flex-wrap gap-2">
                        {b.exhibition_visible !== false && (
                          <BoothLocatorButton exhibitionId={b.exhibition_id} boothId={b.booth_id} title={b.exhibition_title || L('المعرض', 'Exhibition')} />
                        )}
                        {b.status === 'confirmed' && b.exhibition_visible === false ? (
                          <p className="self-center text-xs text-slate-500">{L('المعرض لم يعد معروضاً في المنصة. للإلغاء أو أي استفسار تواصل معنا.', 'The exhibition is no longer listed. To cancel or ask anything, contact us.')}</p>
                        ) : b.status === 'pending' || canExhibitorCancelConfirmed(b.exhibition_start_date) ? (
                          <CancelBookingButton bookingId={b.id} reference={b.booking_reference} />
                        ) : (
                          <p className="self-center text-xs text-slate-500">{L('الإلغاء متاح حتى 7 أيام قبل بداية المعرض. للإلغاء الآن تواصل مع المنظم.', 'Cancelling closes 7 days before the start. To cancel now, contact the organizer.')}</p>
                        )}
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
            <h2 className="text-sm font-bold text-[#102E70]">{L('الإشعارات', 'Notifications')}</h2>
            {unread > 0 && (
              <form action={markAllNotificationsRead}>
                <button type="submit" className="h-10 rounded-xl px-3 text-sm font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">{L('تعليم الكل كمقروء', 'Mark all as read')}</button>
              </form>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">{L('لا توجد إشعارات. ستظهر هنا ردود المنظمين على طلباتك.', 'No notifications yet. Organizers’ replies to your requests will show up here.')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.map(n => (
                <li key={n.id} className={`flex gap-3 px-5 py-4 ${n.is_read ? '' : 'bg-[#EDF5FF]/50'}`}>
                  <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${NOTE_DOT[n.type] || NOTE_DOT.info}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102E70]">{notificationText(lang, n.title, n.message).title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{notificationText(lang, n.title, n.message).message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.created_at, lang)}</p>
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
