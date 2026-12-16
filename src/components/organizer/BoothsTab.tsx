'use client'

import Link from 'next/link';
import { Layers, Search } from 'lucide-react';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';

export default function BoothsTab({ ctx }: { ctx: DashboardCtx }) {
  const { L, exhibitions, bookings, booths, setSelectedBooking, boothStatusFilter, setBoothStatusFilter, boothExhFilter, setBoothExhFilter, boothSearch, setBoothSearch, filteredBooths } = ctx;
  return (
    <>
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">{L('إدارة بوثات المعارض', 'Booths')}</h2>
                  <p className="text-xs text-slate-400">{L('متابعة جاهزية وتوافر وحجوزات البوثات عبر جميع صالاتك', 'Track booth availability and bookings across all your halls')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-bold">
                    {booths.filter(b => b.status === 'available').length} {L('متاح', 'available')}
                  </span>
                  <span className="text-xs bg-amber-100 text-amber-800 px-3 py-1 rounded-full font-bold">
                    {booths.filter(b => b.status === 'pending').length} {L('قيد المراجعة', 'under review')}
                  </span>
                  <span className="text-xs bg-red-100 text-red-800 px-3 py-1 rounded-full font-bold">
                    {booths.filter(b => b.status === 'booked').length} {L('محجوز', 'booked')}
                  </span>
                </div>
              </div>

              {/* Filters Bar */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap gap-3 items-center justify-between">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
                  {/* Search */}
                  <div className="relative flex-1 min-w-[180px]">
                    <Search size={16} className="absolute start-3.5 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder={L('ابحث برقم البوث أو اسم العارض...', 'Search by booth number or exhibitor...')}
                      value={boothSearch}
                      onChange={e => setBoothSearch(e.target.value)}
                      className="w-full pe-3 ps-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>

                  {/* Exhibition Dropdown */}
                  <select
                    value={boothExhFilter}
                    onChange={e => setBoothExhFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:border-[#0868E9]"
                  >
                    <option value="all">{L('جميع المعارض', 'All exhibitions')}</option>
                    {exhibitions.map(e => (
                      <option key={e.id} value={e.id}>{e.title}</option>
                    ))}
                  </select>
                </div>

                {/* Status Pills */}
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    { id: 'all', label: L('الكل', 'All') },
                    { id: 'available', label: L('متاح', 'Available') },
                    { id: 'pending', label: L('قيد المراجعة', 'Under review') },
                    { id: 'booked', label: L('محجوز', 'Booked') },
                    { id: 'unavailable', label: L('غير متاح', 'Unavailable') }
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setBoothStatusFilter(p.id as any)}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                        boothStatusFilter === p.id 
                          ? 'bg-[#102E70] text-white shadow-xs' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Booths Table */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
                {filteredBooths.length === 0 ? (
                  <div className="text-center py-12">
                    <Layers size={36} className="text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-sm text-[#102E70]">{L('لا توجد بوثات مطابقة للبحث', 'No booths match your search')}</p>
                    <p className="text-xs text-slate-400 mt-1">{L('جرّب تغيير فلاتر البحث أو المعرض المحدد.', 'Try changing the filters or the selected exhibition.')}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-xs">
                      <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-500 font-bold">
                        <tr>
                          <th className="p-4">{L('رقم البوث', 'Booth no.')}</th>
                          <th className="p-4">{L('المعرض', 'Exhibition')}</th>
                          <th className="p-4">{L('المساحة', 'Size')}</th>
                          <th className="p-4">{L('السعر', 'Price')}</th>
                          <th className="p-4">{L('حالة البوث', 'Booth status')}</th>
                          <th className="p-4">{L('العارض المرتبط', 'Exhibitor')}</th>
                          <th className="p-4 text-center">{L('الإجراءات', 'Actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredBooths.map(b => (
                          <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="p-4 font-bold text-[#102E70] text-sm">
                              {L('بوث', 'Booth')} {b.booth_number}
                            </td>
                            <td className="p-4 text-slate-600 font-medium">
                              {b.exhibition_title}
                            </td>
                            <td className="p-4 font-semibold text-slate-700">
                              {b.size_sqm} {L('م²', 'm²')}
                            </td>
                            <td className="p-4 font-bold text-[#0868E9]">
                              {b.price.toLocaleString()} {L('ريال', 'SAR')}
                            </td>
                            <td className="p-4">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                b.status === 'available' ? 'bg-emerald-100 text-emerald-700' :
                                b.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                b.status === 'booked' ? 'bg-red-100 text-red-700' :
                                'bg-slate-200 text-slate-600'
                              }`}>
                                {b.status === 'available' ? L('متاح للحجز', 'Available') :
                                 b.status === 'pending' ? L('قيد المراجعة', 'Under review') :
                                 b.status === 'booked' ? L('محجوز مؤكد', 'Booked') : L('غير متاح', 'Unavailable')}
                              </span>
                            </td>
                            <td className="p-4">
                              {b.booking ? (
                                <div>
                                  <span className="font-bold text-[#102E70] block">{b.booking.contact_name}</span>
                                  <span className="text-[10px] text-slate-400 font-mono">{b.booking.booking_reference}</span>
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">—</span>
                              )}
                            </td>
                            <td className="p-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <Link
                                  href={`/dashboard/organizer/exhibitions/${b.exhibition_id}/floorplan`}
                                  className="px-2.5 py-1 bg-blue-50 text-[#0868E9] hover:bg-[#0868E9] hover:text-white rounded-lg text-[11px] font-medium transition-colors"
                                >
                                  {L('المخطط والبوثات', 'Plan & booths')}
                                </Link>
                                {b.booking && (
                                  <button
                                    onClick={() => {
                                      const found = bookings.find(item => item.id === b.booking?.id);
                                      if (found) setSelectedBooking(found);
                                    }}
                                    className="px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-[11px] font-medium transition-colors"
                                  >
                                    {L('الحجز', 'Booking')}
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
