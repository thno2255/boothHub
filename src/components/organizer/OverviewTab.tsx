'use client'

import Link from 'next/link';
import { Layers, CalendarCheck2, MapPin, Calendar, Eye, ExternalLink, Trash2, Edit3, MessageCircle } from 'lucide-react';
import { localePath} from '@/lib/i18n';
import { getExhibitionImage } from '@/lib/utils';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';
import { cityLabel } from '@/lib/saudi-regions'

export default function OverviewTab({ ctx }: { ctx: DashboardCtx }) {
  const { lang, L, setActiveTab, exhibitions, bookings, booths, setSelectedBooking, setEditingExhibition, handleDeleteRequest } = ctx;
  return (
    <>
            <div className="space-y-8">
              
              {/* Quick Summary: Recent Bookings & AI Assistant */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Recent Bookings Box */}
                <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="font-bold text-base text-[#102E70]">{L('أحدث طلبات الحجز', 'Latest booking requests')}</h3>
                      <p className="text-xs text-slate-400">{L('طلبات واردة لمعارضك تتطلب اتخاذ إجراء أو مراجعة', 'Requests for your exhibitions that need a review or action')}</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('bookings')}
                      className="text-xs font-bold text-[#0868E9] hover:underline flex items-center gap-1"
                    >
                      <span>{L('عرض جميع الحجوزات', 'View all bookings')} ({bookings.length})</span>
                      <span className="rotate-180">←</span>
                    </button>
                  </div>

                  {bookings.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                      <CalendarCheck2 size={36} className="text-slate-300 mx-auto mb-2" />
                      <p className="font-bold text-sm text-[#102E70]">{L('لا توجد طلبات حجز بعد', 'No booking requests yet')}</p>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                        {L('سيظهر هنا كل طلب حجز جديد يقدمه العارضون في معارضك مع تفاصيل التواصل لإجراء التأكيد أو الرفض.', 'New booking requests from exhibitors will show here with their contact details, so you can confirm or reject them.')}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 font-semibold pb-3">
                            <th className="pb-3 ps-2">{L('رقم الحجز', 'Booking no.')}</th>
                            <th className="pb-3">{L('العارض', 'Exhibitor')}</th>
                            <th className="pb-3">{L('المعرض', 'Exhibition')}</th>
                            <th className="pb-3">{L('البوث', 'Booth')}</th>
                            <th className="pb-3">{L('المبلغ', 'Amount')}</th>
                            <th className="pb-3">{L('الحالة', 'Status')}</th>
                            <th className="pb-3 text-center">{L('الإجراء', 'Action')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {bookings.slice(0, 5).map(b => (
                            <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3.5 ps-2 font-mono font-bold text-[#0868E9]">{b.booking_reference}</td>
                              <td className="py-3.5">
                                <span className="font-bold text-[#102E70] block">{b.contact_name}</span>
                                <span className="text-[10px] text-slate-400">{b.organization_name || L('عارض فردي', 'Individual exhibitor')}</span>
                              </td>
                              <td className="py-3.5 text-slate-600">{b.exhibition_title}</td>
                              <td className="py-3.5 font-bold text-slate-700">{L('بوث', 'Booth')} {b.booth_number}</td>
                              <td className="py-3.5 font-semibold text-slate-800">{b.total_amount.toLocaleString()} {L('ريال', 'SAR')}</td>
                              <td className="py-3.5">
                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                  b.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                                  b.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                  b.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-700'
                                }`}>
                                  {b.status === 'confirmed' ? L('مؤكد', 'Confirmed') : b.status === 'pending' ? L('قيد المراجعة', 'Under review') : b.status === 'rejected' ? L('مرفوض', 'Rejected') : b.status === 'expired' ? L('انتهى بلا رد', 'Expired') : L('ملغى', 'Cancelled')}
                                </span>
                              </td>
                              <td className="py-3.5 text-center">
                                <button
                                  onClick={() => setSelectedBooking(b)}
                                  className="px-3 py-1 bg-slate-100 text-slate-700 hover:bg-[#0868E9] hover:text-white rounded-lg text-xs font-medium transition-colors"
                                >
                                  {L('التفاصيل', 'Details')}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* AI & Quick Links Box */}
                <div className="space-y-6">
                  {/* Gemini Card */}
                  <div className="bg-gradient-to-br from-[#102E70] to-[#0868E9] text-white rounded-3xl p-6 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-32 h-32 bg-white/5 rounded-full -translate-x-10 -translate-y-10 blur-xl"></div>
                    <div className="flex items-center gap-2 mb-3">
                      <MessageCircle size={20} className="text-[#FF6D5C]" />
                      <span className="font-bold text-sm">{L('مساعد بوث هب الذكي للمنظم', 'Booth Hub AI assistant for organizers')}</span>
                    </div>
                    <p className="text-xs text-blue-100 leading-relaxed mb-5">
                      {L('مسودات لوصف معرضك وأسعار البوثات وشروط المشاركة، تراجعها قبل النشر.', 'Drafts for your exhibition description, booth prices and participation terms, for you to review before publishing.')}
                    </p>
                    <button
                      onClick={() => setActiveTab('ai')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#102E70] font-bold text-xs rounded-xl hover:bg-blue-50 transition-colors shadow-sm cursor-pointer"
                    >
                      <MessageCircle size={14} className="text-[#FF6D5C]" />
                      <span>{L('بدء استشارة الذكاء الاصطناعي', 'Ask the AI assistant')}</span>
                    </button>
                  </div>

                  {/* Floorplan Editor Direct Shortcut */}
                  <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-bold text-sm text-[#102E70]">{L('محرر المخططات الهندسية', 'Hall plan editor')}</h4>
                      <Layers size={18} className="text-[#0868E9]" />
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed mb-4">
                      {L('تحكم بمقاسات الصالات، وسحب البوثات، وضبط الأسعار بمقياس المتر الحقيقي في أي وقت.', 'Set hall sizes, drag booths and adjust prices in real metres, any time.')}
                    </p>
                    {exhibitions.length > 0 ? (
                      <Link
                        href={`/dashboard/organizer/exhibitions/${exhibitions[0].id}/floorplan`}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#EDF5FF] text-[#0868E9] hover:bg-[#0868E9] hover:text-white rounded-xl text-xs font-bold transition-all text-center"
                      >
                        <span>{L('فتح محرر المخطط لأول معرض', 'Open the plan editor for your first exhibition')}</span>
                        <ExternalLink size={14} />
                      </Link>
                    ) : (
                      <p className="text-xs text-slate-400">{L('قم بإنشاء معرض أولاً لتفعيل محرر المخطط', 'Create an exhibition first to use the plan editor')}</p>
                    )}
                  </div>
                </div>

              </div>

              {/* Exhibitions Grid Preview */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-base text-[#102E70]">{L('معارضي النشطة', 'Active exhibitions')}</h3>
                    <p className="text-xs text-slate-400">{L('نظرة عامة على الصالات ونسب الإشغال', 'Halls and occupancy at a glance')}</p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('exhibitions')}
                    className="text-xs font-bold text-[#0868E9] hover:underline"
                  >
                    {L('إدارة جميع المعارض', 'Manage all exhibitions')} ({exhibitions.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {exhibitions.map(ex => {
                    const exBooths = booths.filter(b => b.exhibition_id === ex.id);
                    const exTotal = exBooths.length || ex.total_booths || 0;
                    const exBooked = exBooths.filter(b => b.status === 'booked').length;
                    const exRate = exTotal > 0 ? Math.round((exBooked / exTotal) * 100) : 0;

                    return (
                      <div key={ex.id} className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col group">
                        <div className="relative h-32 w-full bg-slate-100 overflow-hidden">
                          <img
                            src={getExhibitionImage(ex)}
                            alt={ex.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                          <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm ${
                              ex.status === 'published' ? 'bg-emerald-500/90 text-white' : 'bg-amber-500/90 text-white'
                            }`}>
                              {ex.status === 'published' ? L('منشور', 'Published') : L('مخفي', 'Hidden')}
                            </span>
                            <span className="text-[10px] font-bold text-slate-800 bg-white/90 px-2 py-0.5 rounded-full backdrop-blur-sm">
                              {ex.category}
                            </span>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col">
                          <h4 className="font-bold text-base text-[#102E70] line-clamp-1 mb-2" title={ex.title}>{ex.title}</h4>

                          <div className="text-xs text-slate-500 space-y-1 mb-4">
                            <div className="flex items-center gap-1.5">
                              <MapPin size={13} className="text-slate-400 shrink-0" />
                              <span className="line-clamp-1">{cityLabel(ex.city, lang)} - {ex.venue}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Calendar size={13} className="text-slate-400 shrink-0" />
                              <span>{ex.start_date?.split('T')[0]} {L('إلى', 'to')} {ex.end_date?.split('T')[0]}</span>
                            </div>
                          </div>

                          {/* Occupancy bar */}
                          <div className="bg-slate-50 p-3 rounded-2xl mb-4 mt-auto">
                            <div className="flex justify-between text-xs font-bold mb-1.5">
                              <span className="text-slate-600">{L('نسبة الإشغال', 'Occupancy')}</span>
                              <span className="text-[#0868E9]">{exRate}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div className="bg-[#0868E9] h-full rounded-full transition-all" style={{ width: `${exRate}%` }}></div>
                            </div>
                            <div className="flex justify-between text-[11px] text-slate-400 mt-2">
                              <span>{L(`${exBooked} بوث محجوز`, `${exBooked} booths booked`)}</span>
                              <span>{L(`${exTotal} إجمالي البوثات`, `${exTotal} booths in total`)}</span>
                            </div>
                          </div>

                          {/* Action links */}
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/dashboard/organizer/exhibitions/${ex.id}/floorplan`}
                              className="flex-1 py-2 bg-[#0868E9] text-white text-xs font-bold rounded-xl text-center hover:bg-[#0868E9]/90 transition-colors shadow-xs flex items-center justify-center gap-1.5"
                            >
                              <Layers size={13} />
                              <span>{L('المخطط والبوثات', 'Plan & booths')}</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => setEditingExhibition(ex)}
                              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs transition-colors cursor-pointer"
                              title={L('تعديل بيانات المعرض', 'Edit exhibition')}
                            >
                              <Edit3 size={15} />
                            </button>
                            <Link
                              href={ex.status === 'published' ? localePath(lang, `/explore/${ex.id}`) : `/dashboard/organizer/exhibitions/${ex.id}/floorplan`}
                              className="p-2 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl text-xs transition-colors"
                              title={L('معاينة المعرض', 'Preview exhibition')}
                            >
                              <Eye size={15} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDeleteRequest(ex)}
                              className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs transition-colors cursor-pointer"
                              title={L('حذف المعرض', 'Delete exhibition')}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
    </>
  );
}
