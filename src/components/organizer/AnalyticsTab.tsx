'use client'

import Link from 'next/link';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';
import { cityLabel } from '@/lib/saudi-regions'

export default function AnalyticsTab({ ctx }: { ctx: DashboardCtx }) {
  const { lang, L, exhibitions, booths, totalBoothsCount, pendingBookingsCount, confirmedBookingsCount, confirmedRevenue, pendingRevenue} = ctx;
  return (
    <>
            <div className="space-y-8">
              <div>
                <h2 className="text-xl font-bold text-[#102E70]">{L('التقارير والإحصائيات التفاعلية', 'Reports')}</h2>
                <p className="text-xs text-slate-400">{L('تحليل فوري لمعدلات إشغال الصالات وقيمة الحجوزات', 'Live hall occupancy and booking value')}</p>
              </div>

              {/* Analytics Breakdown Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* 1. Booth Status Distribution */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
                  <h3 className="font-bold text-base text-[#102E70] mb-1">{L('توزيع حالات البوثات', 'Booth status breakdown')}</h3>
                  <p className="text-xs text-slate-400 mb-6">{L('نسبة توفر البوثات عبر جميع صالات معارضك', 'Booth availability across all your halls')}</p>

                  <div className="space-y-4">
                    {[
                      { 
                        label: L('متاحة للحجز', 'Available'), 
                        count: booths.filter(b => b.status === 'available').length, 
                        color: 'bg-emerald-500', 
                        textColor: 'text-emerald-700',
                        bgSoft: 'bg-emerald-50' 
                      },
                      { 
                        label: L('محجوزة مؤكدة', 'Booked'), 
                        count: booths.filter(b => b.status === 'booked').length, 
                        color: 'bg-[#0868E9]', 
                        textColor: 'text-[#0868E9]',
                        bgSoft: 'bg-blue-50' 
                      },
                      { 
                        label: L('قيد المراجعة (معلقة)', 'Under review (pending)'), 
                        count: booths.filter(b => b.status === 'pending').length, 
                        color: 'bg-amber-500', 
                        textColor: 'text-amber-700',
                        bgSoft: 'bg-amber-50' 
                      },
                      { 
                        label: L('تحت الصيانة / غير متاحة', 'Under maintenance / unavailable'), 
                        count: booths.filter(b => b.status === 'unavailable').length, 
                        color: 'bg-slate-400', 
                        textColor: 'text-slate-600',
                        bgSoft: 'bg-slate-100' 
                      },
                    ].map((item, i) => {
                      const pct = totalBoothsCount > 0 ? Math.round((item.count / totalBoothsCount) * 100) : 0;
                      return (
                        <div key={i} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-slate-700 flex items-center gap-2">
                              <span className={`w-3 h-3 rounded-full ${item.color}`}></span>
                              <span>{item.label}</span>
                            </span>
                            <span className={item.textColor}>{L(`${item.count} بوث (${pct}%)`, `${item.count} booths (${pct}%)`)}</span>
                          </div>
                          <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                            <div className={`${item.color} h-full rounded-full transition-all duration-500`} style={{ width: `${pct}%` }}></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Financial Summary */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-base text-[#102E70] mb-1">{L('المؤشرات المالية للحجوزات', 'Booking value')}</h3>
                    <p className="text-xs text-slate-400 mb-6">{L('قيمة الحجوزات المؤكدة وقيد المراجعة، ولا تعني مبالغ محصّلة', 'Value of confirmed and pending bookings; not money collected')}</p>

                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                        <span className="text-xs text-emerald-800 font-bold block mb-1">{L('قيمة الحجوزات المؤكدة', 'Confirmed bookings value')}</span>
                        <p className="text-2xl font-extrabold text-emerald-700">
                          {confirmedRevenue.toLocaleString()} <span className="text-xs font-normal">{L('ريال', 'SAR')}</span>
                        </p>
                        <p className="text-[10px] text-emerald-600 mt-1">{L(`من ${confirmedBookingsCount} حجز مؤكد`, `From ${confirmedBookingsCount} confirmed bookings`)}</p>
                      </div>

                      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
                        <span className="text-xs text-amber-800 font-bold block mb-1">{L('قيمة الطلبات المعلقة', 'Pending requests value')}</span>
                        <p className="text-2xl font-extrabold text-amber-700">
                          {pendingRevenue.toLocaleString()} <span className="text-xs font-normal">{L('ريال', 'SAR')}</span>
                        </p>
                        <p className="text-[10px] text-amber-600 mt-1">{L(`من ${pendingBookingsCount} طلب قيد المراجعة`, `From ${pendingBookingsCount} requests under review`)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-500 leading-relaxed">
                    <span className="font-bold text-[#102E70] block mb-1">{L('ملاحظة الشفافية المالية:', 'Note:')}</span>
                    {L('لا يتم احتساب مبالغ طلبات الحجز المعلقة كإيراد محصل إلا بعد تأكيد وقبول الطلب رسمياً من قبلك كمنظم.', 'Pending requests are not counted as revenue until you accept and confirm them.')}
                  </div>
                </div>

              </div>

              {/* Occupancy per Exhibition */}
              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
                <h3 className="font-bold text-base text-[#102E70] mb-4">{L('معدل الإشغال حسب كل معرض', 'Occupancy by exhibition')}</h3>
                <div className="space-y-4">
                  {exhibitions.map(ex => {
                    const exBooths = booths.filter(b => b.exhibition_id === ex.id);
                    const total = exBooths.length || ex.total_booths || 0;
                    const booked = exBooths.filter(b => b.status === 'booked').length;
                    const rate = total > 0 ? Math.round((booked / total) * 100) : 0;

                    return (
                      <div key={ex.id} className="p-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="min-w-[200px]">
                          <h4 className="font-bold text-sm text-[#102E70]">{ex.title}</h4>
                          <span className="text-xs text-slate-400">{cityLabel(ex.city, lang)} - {ex.venue}</span>
                        </div>
                        <div className="flex-1 max-w-md">
                          <div className="flex justify-between text-xs font-bold mb-1">
                            <span className="text-slate-500">{L(`${booked} من ${total} بوث`, `${booked} of ${total} booths`)}</span>
                            <span className="text-[#0868E9]">{rate}%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div className="bg-[#0868E9] h-full rounded-full" style={{ width: `${rate}%` }}></div>
                          </div>
                        </div>
                        <Link
                          href={`/dashboard/organizer/exhibitions/${ex.id}/floorplan`}
                          className="px-3.5 py-1.5 bg-white border border-slate-200 text-[#0868E9] hover:bg-[#0868E9] hover:text-white rounded-xl text-xs font-bold transition-all text-center shrink-0"
                        >
                          {L('المخطط', 'Plan')}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
    </>
  );
}
