'use client'

import { PAYMENT_STAGE, statusLabel } from '@/lib/format';
import { CalendarCheck2, Search, Check, X, Loader2 } from 'lucide-react';
import ExportBookingsLink from '@/components/bookings/ExportBookingsLink';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';

export default function BookingsTab({ ctx }: { ctx: DashboardCtx }) {
  const { lang, L, exhibitions, setSelectedBooking, actionLoading, bookingStatusFilter, setBookingStatusFilter, bookingExhFilter, setBookingExhFilter, bookingSearch, setBookingSearch, bookingSort, setBookingSort, pendingBookingsCount, confirmedBookingsCount, handleUpdateStatus, filteredBookings} = ctx;
  return (
    <>
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">{L('إدارة طلبات الحجز', 'Booking requests')}</h2>
                  <p className="text-xs text-slate-400">{L('مراجعة طلبات العارضين، وقبول أو رفض الحجوزات مع منع التعارض الذري', 'Review exhibitor requests and accept or reject them; double bookings are prevented')}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-500">
                    {L(`إجمالي ${filteredBookings.length} طلب`, `${filteredBookings.length} requests in total`)}
                  </span>
                  <ExportBookingsLink
                    exhibitionId={bookingExhFilter !== 'all' ? bookingExhFilter : null}
                    label={bookingExhFilter !== 'all' ? L('تصدير هذا المعرض Excel', 'Export this exhibition to Excel') : L('تصدير الحاجزين Excel', 'Export bookers to Excel')}
                  />
                </div>
              </div>

              {/* Filters Bar */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
                
                {/* Search & Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="relative sm:col-span-1">
                    <Search size={16} className="absolute start-3.5 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder={L('ابحث بالاسم، المعرض، رقم البوث، أو المرجع...', 'Search by name, exhibition, booth number or reference...')}
                      value={bookingSearch}
                      onChange={e => setBookingSearch(e.target.value)}
                      className="w-full pe-3 ps-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>

                  <div>
                    <select
                      value={bookingExhFilter}
                      onChange={e => setBookingExhFilter(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:border-[#0868E9]"
                    >
                      <option value="all">{L('جميع المعارض', 'All exhibitions')}</option>
                      {exhibitions.map(e => (
                        <option key={e.id} value={e.id}>{e.title}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <select
                      value={bookingSort}
                      onChange={e => setBookingSort(e.target.value as any)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:border-[#0868E9]"
                    >
                      <option value="newest">{L('الترتيب: الأحدث أولاً', 'Sort: newest first')}</option>
                      <option value="oldest">{L('الترتيب: الأقدم أولاً', 'Sort: oldest first')}</option>
                      <option value="price_high">{L('الترتيب: الأعلى سعراً', 'Sort: highest price')}</option>
                      <option value="price_low">{L('الترتيب: الأقل سعراً', 'Sort: lowest price')}</option>
                    </select>
                  </div>
                </div>

                {/* Status Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-400 font-bold me-2">{L('الحالة:', 'Status:')}</span>
                  {[
                    { id: 'all', label: L('جميع الحجوزات', 'All bookings') },
                    { id: 'pending', label: L('قيد المراجعة', 'Under review'), count: pendingBookingsCount },
                    { id: 'confirmed', label: L('مؤكدة', 'Confirmed'), count: confirmedBookingsCount },
                    { id: 'rejected', label: L('مرفوضة', 'Rejected') },
                    { id: 'cancelled', label: L('ملغاة', 'Cancelled') },
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setBookingStatusFilter(p.id as any)}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-colors flex items-center gap-1.5 ${
                        bookingStatusFilter === p.id 
                          ? 'bg-[#0868E9] text-white shadow-xs' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <span>{p.label}</span>
                      {p.count !== undefined && (
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                          bookingStatusFilter === p.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}>
                          {p.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bookings Table */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
                {filteredBookings.length === 0 ? (
                  <div className="text-center py-16">
                    <CalendarCheck2 size={40} className="text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-sm text-[#102E70]">{L('لا توجد طلبات حجز مطابقة', 'No matching booking requests')}</p>
                    <p className="text-xs text-slate-400 mt-1">{L('جرّب إلغاء أو تغيير فلاتر البحث الحالية.', 'Try clearing or changing the current filters.')}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-xs">
                      <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-500 font-bold">
                        <tr>
                          <th className="p-4">{L('رقم الحجز', 'Booking no.')}</th>
                          <th className="p-4">{L('العارض والمنشأة', 'Exhibitor & business')}</th>
                          <th className="p-4">{L('المعرض', 'Exhibition')}</th>
                          <th className="p-4">{L('البوث والمساحة', 'Booth & size')}</th>
                          <th className="p-4">{L('سعر الحجز', 'Price')}</th>
                          <th className="p-4">{L('تاريخ الطلب', 'Requested on')}</th>
                          <th className="p-4">{L('حالة الحجز', 'Booking status')}</th>
                          <th className="p-4">{L('حالة الدفع', 'Payment')}</th>
                          <th className="p-4 text-center">{L('الإجراءات', 'Actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredBookings.map(b => (
                          <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="p-4 font-mono font-bold text-[#0868E9]">
                              {b.booking_reference}
                            </td>
                            <td className="p-4">
                              <span className="font-bold text-[#102E70] block">{b.contact_name}</span>
                              <span className="text-[10px] text-slate-400">{b.organization_name || L('عارض فردي', 'Individual exhibitor')}</span>
                            </td>
                            <td className="p-4 text-slate-600 font-medium">
                              {b.exhibition_title}
                            </td>
                            <td className="p-4">
                              <span className="font-bold text-slate-800 block">{L('بوث', 'Booth')} {b.booth_number}</span>
                              {b.booth_size_sqm && (
                                <span className="text-[10px] text-slate-400">{b.booth_size_sqm} {L('م²', 'm²')}</span>
                              )}
                            </td>
                            <td className="p-4 font-bold text-[#102E70]">
                              {b.total_amount.toLocaleString()} {b.currency}
                            </td>
                            <td className="p-4 text-slate-500">
                              {new Date(b.created_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-SA', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </td>
                            <td className="p-4">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                b.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                                b.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                b.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-700'
                              }`}>
                                {b.status === 'confirmed' ? L('مؤكد', 'Confirmed') :
                                 b.status === 'pending' ? L('قيد المراجعة', 'Under review') :
                                 b.status === 'rejected' ? L('مرفوض', 'Rejected') :
                                 b.status === 'expired' ? L('انتهى بلا رد', 'Expired') : L('ملغى', 'Cancelled')}
                              </span>
                            </td>
                            <td className="p-4">
                              {b.managed_by_platform || (b.payment_stage || 'none') !== 'none' ? (
                                <span className={`text-[11px] font-medium ${b.payment_stage === 'paid_in_full' ? 'text-green-600' : b.payment_stage === 'none' ? 'text-slate-400' : 'text-amber-600'}`}>
                                  {statusLabel(PAYMENT_STAGE[b.payment_stage || 'none'], lang)}
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-slate-400">{L('تتابعه أنت', 'You track it')}</span>
                              )}
                            </td>
                            <td className="p-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => setSelectedBooking(b)}
                                  className="px-3 py-1.5 bg-slate-100 hover:bg-[#0868E9] hover:text-white rounded-lg font-bold text-[11px] transition-colors"
                                >
                                  {L('التفاصيل', 'Details')}
                                </button>
                                {b.managed_by_platform && (b.status === 'pending' || b.status === 'confirmed') && (
                                  <span className="text-[11px] font-bold text-[#0868E9]" title={L('القبول والدفع عند فريق بوث هب', 'The Booth Hub team handles acceptance and payment')}>{L('يديره فريق بوث هب', 'Managed by Booth Hub')}</span>
                                )}
                                {b.status === 'pending' && !b.managed_by_platform && (
                                  <>
                                    <button
                                      disabled={actionLoading === b.id}
                                      onClick={() => handleUpdateStatus(b.id, 'confirmed')}
                                      className="p-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors"
                                      title={b.payment_stage === 'awaiting_deposit' ? L('قبول بعد التأكد من وصول العربون لحسابك', 'Accept once the deposit reached your account') : L('قبول وتأكيد الحجز', 'Accept and confirm booking')}
                                    >
                                      {actionLoading === b.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                    </button>
                                    <button
                                      disabled={actionLoading === b.id}
                                      onClick={() => handleUpdateStatus(b.id, 'rejected')}
                                      className="p-1.5 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-lg transition-colors"
                                      title={L('رفض الحجز', 'Reject booking')}
                                    >
                                      <X size={14} />
                                    </button>
                                  </>
                                )}
                                {b.status === 'confirmed' && !b.managed_by_platform && (
                                  <button
                                    disabled={actionLoading === b.id}
                                    onClick={() => handleUpdateStatus(b.id, 'cancelled')}
                                    className="px-2.5 py-1.5 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-lg font-bold text-[11px] transition-colors"
                                    title={L('إلغاء الحجز المؤكد مع ذكر السبب', 'Cancel this confirmed booking with a reason')}
                                  >
                                    {L('إلغاء', 'Cancel')}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
    </>
  );
}
