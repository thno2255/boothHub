'use client'

import { Store, Users, Search, Phone, Mail } from 'lucide-react';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';

export default function ExhibitorsTab({ ctx }: { ctx: DashboardCtx }) {
  const { L, exhibitorSearch, setExhibitorSearch, exhibitorsList} = ctx;
  return (
    <>
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">{L('دليل العارضين', 'Exhibitors')}</h2>
                  <p className="text-xs text-slate-400">{L('قائمة الشركاء والعارضين المشاركين في معارضك وتاريخ حجوزاتهم', 'Exhibitors taking part in your exhibitions and their booking history')}</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search size={16} className="absolute start-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder={L('ابحث باسم العارض أو الهاتف...', 'Search by exhibitor name or phone...')}
                    value={exhibitorSearch}
                    onChange={e => setExhibitorSearch(e.target.value)}
                    className="w-full pe-3 ps-10 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#0868E9]"
                  />
                </div>
              </div>

              {exhibitorsList.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                  <Users size={40} className="text-slate-300 mx-auto mb-2" />
                  <p className="font-bold text-sm text-[#102E70]">{L('لا توجد بيانات عارضين مسجلة بعد', 'No exhibitors yet')}</p>
                  <p className="text-xs text-slate-400 mt-1">{L('ستظهر هنا تفاصيل كل عارض يقدم طلب حجز في معارضك.', 'Every exhibitor who requests a booth in your exhibitions will show here.')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {exhibitorsList.map((ex, idx) => (
                    <div key={idx} className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs hover:shadow-md transition-all">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#102E70] to-[#0868E9] text-white flex items-center justify-center font-bold text-base shadow-sm">
                          {ex.name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-[#102E70]">{ex.name}</h4>
                          <span className="text-xs text-slate-400 block">{ex.orgName}</span>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs text-slate-600 mb-4 bg-slate-50 p-3.5 rounded-2xl">
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="text-slate-400" />
                          <span dir="ltr">{ex.phone}</span>
                        </div>
                        {ex.email && (
                          <div className="flex items-center gap-2">
                            <Mail size={14} className="text-slate-400" />
                            <span>{ex.email}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Store size={14} className="text-slate-400" />
                          <span className="line-clamp-1">{L('المعارض:', 'Exhibitions:')} {Array.from(ex.exhibitions).join(L('، ', ', '))}</span>
                        </div>
                      </div>

                      <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-100">
                        <div>
                          <span className="text-[10px] text-slate-400 block">{L('إجمالي الحجوزات', 'Total bookings')}</span>
                          <span className="font-bold text-[#102E70]">{L(`${ex.bookingsCount} طلب (${ex.confirmedCount} مؤكد)`, `${ex.bookingsCount} requests (${ex.confirmedCount} confirmed)`)}</span>
                        </div>
                        <div className="text-end">
                          <span className="text-[10px] text-slate-400 block">{L('إجمالي المستحق', 'Total due')}</span>
                          <span className="font-bold text-[#0868E9]">{ex.totalSpent.toLocaleString()} {L('ريال', 'SAR')}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
    </>
  );
}
