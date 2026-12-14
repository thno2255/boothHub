'use client'

import { Bell } from 'lucide-react';
import { markAllNotificationsRead } from '@/app/actions/notifications';
import { formatDateTime } from '@/lib/format';
import { notificationText } from '@/lib/notification-text';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';

export default function NotificationsTab({ ctx }: { ctx: DashboardCtx }) {
  const { notifications, lang, L, unreadCount } = ctx;
  return (
    <>
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs max-w-3xl mx-auto">
              <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <Bell size={20} className="text-[#0868E9]" />
                  <h2 className="text-lg font-bold text-[#102E70]">{L('الإشعارات', 'Notifications')}</h2>
                </div>
                {unreadCount > 0 && (
                  <form action={markAllNotificationsRead}>
                    <button type="submit" className="h-10 rounded-xl px-3 text-sm font-semibold text-[#0868E9] hover:bg-[#EDF5FF]">{L('تعليم الكل كمقروء', 'Mark all as read')}</button>
                  </form>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="px-6 py-12 text-center text-sm text-slate-500">{L('لا توجد إشعارات. ستظهر هنا طلبات الحجز الجديدة وقرارات إدارة المنصة.', 'No notifications. New booking requests and Booth Hub decisions will show here.')}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {notifications.map(n => (
                    <li key={n.id} className={`flex gap-3 px-6 py-4 ${n.is_read ? '' : 'bg-[#EDF5FF]/50'}`}>
                      <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.type === 'success' ? 'bg-emerald-500' : n.type === 'error' ? 'bg-red-500' : n.type === 'warning' ? 'bg-amber-500' : 'bg-[#0868E9]'}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#102E70]">{notificationText(lang, n.title, n.message).title}</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{notificationText(lang, n.title, n.message).message}</p>
                        <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.created_at, lang)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
    </>
  );
}
