'use client'

import Link from 'next/link';
import { Store, Layers, CalendarCheck2, MapPin, Calendar, Eye, MoreVertical, Trash2, EyeOff, Edit3} from 'lucide-react';
import { dirOf, localePath } from '@/lib/i18n';
import { getExhibitionImage } from '@/lib/utils';
import CreateExhibitionModal from '@/components/exhibitions/CreateExhibitionModal';
import ResubmitDocumentsButton from '@/components/exhibitions/ResubmitDocumentsButton';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';
import { cityLabel } from '@/lib/saudi-regions'

export default function ExhibitionsTab({ ctx }: { ctx: DashboardCtx }) {
  const { lang, L, setActiveTab, exhibitions, bookings, booths, setBookingExhFilter, setBoothExhFilter, openMenuExhId, setOpenMenuExhId, setEditingExhibition, setHidingExhibition, exhibitionFilterTab, setExhibitionFilterTab, activeExhibitionsCount, hiddenExhibitionsCount, handleToggleHide, handleDeleteRequest, displayedExhibitions } = ctx;
  return (
    <>
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">{L('قائمة معارضي الرسمية', 'My exhibitions')}</h2>
                  <p className="text-xs text-slate-400">{L('إدارة معارضك المنشورة وتفاصيل البوثات والمخططات الهندسية', 'Manage your exhibitions, booths and hall plans')}</p>
                </div>
                <CreateExhibitionModal onBlocked={ctx.profileComplete ? undefined : () => ctx.setActiveTab('settings')} />
              </div>

              {/* Status Filter Pills */}
              <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 overflow-x-auto">
                <button
                  onClick={() => setExhibitionFilterTab('all')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    exhibitionFilterTab === 'all'
                      ? 'bg-[#0868E9] text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {L('الكل', 'All')} ({exhibitions.length})
                </button>
                <button
                  onClick={() => setExhibitionFilterTab('published')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    exhibitionFilterTab === 'published'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {L('المنشورة', 'Published')} ({activeExhibitionsCount})
                </button>
                <button
                  onClick={() => setExhibitionFilterTab('hidden')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    exhibitionFilterTab === 'hidden'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {L('المخفية', 'Hidden')} ({hiddenExhibitionsCount})
                </button>
              </div>

              {/* Backdrop to close 3-dots dropdown */}
              {openMenuExhId && (
                <div 
                  className="fixed inset-0 z-20" 
                  onClick={() => setOpenMenuExhId(null)} 
                />
              )}

              {displayedExhibitions.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                  <Store size={48} className="text-slate-300 mx-auto mb-3" />
                  <h3 className="font-bold text-base text-[#102E70] mb-1">
                    {exhibitionFilterTab === 'published' 
                      ? L('لا توجد معارض منشورة حالياً', 'No published exhibitions') 
                      : exhibitionFilterTab === 'hidden'
                      ? L('لا توجد معارض مخفية حالياً', 'No hidden exhibitions')
                      : L('لم تقم بإضافة أي معارض بعد', 'You haven’t added any exhibitions yet')}
                  </h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto mb-6">
                    {exhibitionFilterTab === 'all' 
                      ? L('ابدأ بإنشاء معرض جديد لإضافة الصالات وتوليد البوثات واستقبال الحجوزات.', 'Create a new exhibition to add halls, generate booths and receive bookings.')
                      : L('يمكنك إدارة ظهور معارضك في أي وقت عبر قائمة الإجراءات.', 'You can change an exhibition’s visibility any time from the actions menu.')}
                  </p>
                  {exhibitionFilterTab === 'all' && <CreateExhibitionModal onBlocked={ctx.profileComplete ? undefined : () => ctx.setActiveTab('settings')} />}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayedExhibitions.map(ex => {
                    const exBooths = booths.filter(b => b.exhibition_id === ex.id);
                    const exTotal = exBooths.length || ex.total_booths || 0;
                    const exBooked = exBooths.filter(b => b.status === 'booked').length;
                    const exPending = bookings.filter(b => b.exhibition_id === ex.id && b.status === 'pending').length;
                    const exRate = exTotal > 0 ? Math.round((exBooked / exTotal) * 100) : 0;

                    return (
                      <div key={ex.id} className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col group">
                        
                        {/* Exhibition Cover Image */}
                        <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                          <img
                            src={getExhibitionImage(ex)}
                            alt={ex.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
                          {ex.admin_hidden && ex.admin_hidden_reason && (
                            <p className="absolute bottom-3 right-3 left-3 rounded-xl bg-red-600/95 px-3 py-2 text-xs leading-relaxed text-white">
                              {L('سبب الإخفاء:', 'Hidden because:')} {ex.admin_hidden_reason}
                            </p>
                          )}
                          
                          {/* Top Badges */}
                          <div className="absolute top-3 right-3 left-3 flex items-center justify-between pointer-events-none">
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur-md shadow-xs ${
                              ex.admin_hidden || ex.review_status === 'rejected'
                                ? 'bg-red-600/95 text-white'
                                : ex.review_status === 'pending'
                                ? 'bg-sky-600/95 text-white'
                                : ex.status === 'published'
                                ? 'bg-emerald-500/95 text-white'
                                : 'bg-amber-500/95 text-white'
                            }`}>
                              {ex.admin_hidden ? L('أخفته الإدارة', 'Hidden by admin') : ex.review_status === 'rejected' ? L('لم يُعتمد', 'Not approved') : ex.review_status === 'pending' ? L('بانتظار المراجعة', 'Awaiting review') : ex.status === 'published' ? L('منشور', 'Published') : ex.status === 'draft' ? L('مسودة', 'Draft') : L('مخفي', 'Hidden')}
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/90 text-slate-800 backdrop-blur-md shadow-xs">
                              {ex.category}
                            </span>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-5 flex-1 flex flex-col">
                          {ex.review_status && ex.review_status !== 'approved' && (
                            <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs leading-relaxed ${ex.review_status === 'rejected' ? 'bg-red-50 text-red-800' : 'bg-sky-50 text-sky-800'}`}>
                              <span className="min-w-0 flex-1">
                                {ex.review_status === 'rejected'
                                  ? L(`سبب عدم الاعتماد: ${ex.review_note || '—'}`, `Not approved: ${ex.review_note || '—'}`)
                                  : L('الإدارة تراجع وثائقه، ويُنشر بعد الاعتماد.', 'Booth Hub is reviewing its documents; it will be published once approved.')}
                              </span>
                              <ResubmitDocumentsButton exhibitionId={ex.id} title={ex.title} />
                            </div>
                          )}
                          
                          {/* Title & 3-dots Menu */}
                          <div className="flex items-start justify-between gap-2 mb-3 relative">
                            <h3 className="font-extrabold text-base text-[#102E70] line-clamp-1 flex-1" title={ex.title}>
                              {ex.title}
                            </h3>

                            {/* 3-dots Trigger Button */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setOpenMenuExhId(openMenuExhId === ex.id ? null : ex.id)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                                aria-label={L('خيارات المعرض', 'Exhibition options')}
                              >
                                <MoreVertical size={18} />
                              </button>

                              {/* 3-dots Dropdown Menu */}
                              {openMenuExhId === ex.id && (
                                <div 
                                  className="absolute end-0 top-8 z-30 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 text-start animate-in fade-in zoom-in-95 duration-150"
                                  dir={dirOf(lang)}
                                >
                                  {/* 1. View Exhibition */}
                                  <Link
                                    href={ex.status === 'published' ? localePath(lang, `/explore/${ex.id}`) : `/dashboard/organizer/exhibitions/${ex.id}/floorplan`}
                                    onClick={() => setOpenMenuExhId(null)}
                                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0868E9] transition-colors"
                                  >
                                    <Eye size={14} className="text-slate-400" />
                                    <span>{L('عرض المعرض', 'View exhibition')}</span>
                                  </Link>

                                  {/* 2. Edit Exhibition */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingExhibition(ex);
                                      setOpenMenuExhId(null);
                                    }}
                                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0868E9] transition-colors w-full text-start cursor-pointer"
                                  >
                                    <Edit3 size={14} className="text-slate-400" />
                                    <span>{L('تعديل بيانات المعرض', 'Edit exhibition')}</span>
                                  </button>

                                  {/* 3. Manage Booths */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBoothExhFilter(ex.id);
                                      setActiveTab('booths');
                                      setOpenMenuExhId(null);
                                    }}
                                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0868E9] transition-colors w-full text-start cursor-pointer"
                                  >
                                    <Store size={14} className="text-slate-400" />
                                    <span>{L('إدارة البوثات', 'Booths')}</span>
                                  </button>

                                  {/* 4. Manage Bookings */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBookingExhFilter(ex.id);
                                      setActiveTab('bookings');
                                      setOpenMenuExhId(null);
                                    }}
                                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0868E9] transition-colors w-full text-start cursor-pointer"
                                  >
                                    <CalendarCheck2 size={14} className="text-slate-400" />
                                    <span>{L('إدارة الحجوزات', 'Bookings')}</span>
                                  </button>

                                  {/* 5. Hide / Show Toggle */}
                                  {ex.status === 'published' ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setHidingExhibition(ex);
                                        setOpenMenuExhId(null);
                                      }}
                                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition-colors w-full text-start cursor-pointer"
                                    >
                                      <EyeOff size={14} className="text-amber-500" />
                                      <span>{L('إخفاء المعرض', 'Hide exhibition')}</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleHide(ex)}
                                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors w-full text-start cursor-pointer"
                                    >
                                      <Eye size={14} className="text-emerald-500" />
                                      <span>{L('إظهار المعرض', 'Show exhibition')}</span>
                                    </button>
                                  )}

                                  <div className="border-t border-slate-100 my-1" />

                                  {/* 6. Delete Exhibition */}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRequest(ex)}
                                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors w-full text-start cursor-pointer"
                                  >
                                    <Trash2 size={14} className="text-red-500" />
                                    <span>{L('حذف المعرض', 'Delete exhibition')}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {/* Location & Dates */}
                          <div className="text-xs text-slate-500 space-y-1.5 mb-5">
                            <div className="flex items-center gap-2">
                              <MapPin size={14} className="text-slate-400 shrink-0" />
                              <span className="line-clamp-1">{cityLabel(ex.city, lang)} - {ex.venue}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Calendar size={14} className="text-slate-400 shrink-0" />
                              <span>{ex.start_date?.split('T')[0]} {L('إلى', 'to')} {ex.end_date?.split('T')[0]}</span>
                            </div>
                          </div>

                          {/* Occupancy card */}
                          <div className="bg-slate-50 p-4 rounded-2xl mb-5 mt-auto">
                            <div className="flex justify-between items-center text-xs font-bold mb-2">
                              <span className="text-slate-600">{L('نسبة الإشغال', 'Occupancy')}</span>
                              <span className="text-[#0868E9] font-extrabold text-sm">{exRate}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mb-3">
                              <div className="bg-[#0868E9] h-full rounded-full transition-all duration-500" style={{ width: `${exRate}%` }}></div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center text-xs">
                              <div className="bg-white p-2 rounded-xl border border-slate-100">
                                <span className="text-slate-400 block text-[10px]">{L('الإجمالي', 'Total')}</span>
                                <span className="font-bold text-slate-700">{exTotal}</span>
                              </div>
                              <div className="bg-white p-2 rounded-xl border border-slate-100">
                                <span className="text-slate-400 block text-[10px]">{L('المحجوز', 'Booked')}</span>
                                <span className="font-bold text-emerald-600">{exBooked}</span>
                              </div>
                              <div className="bg-white p-2 rounded-xl border border-slate-100">
                                <span className="text-slate-400 block text-[10px]">{L('معلقة', 'Pending')}</span>
                                <span className="font-bold text-amber-600">{exPending}</span>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <Link
                                href={`/dashboard/organizer/exhibitions/${ex.id}/floorplan`}
                                className="py-2.5 bg-[#0868E9] text-white text-xs font-bold rounded-xl text-center hover:bg-[#0868E9]/90 transition-colors shadow-xs flex items-center justify-center gap-1.5"
                              >
                                <Layers size={14} />
                                <span>{L('المخطط والبوثات', 'Plan & booths')}</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => setEditingExhibition(ex)}
                                className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Edit3 size={14} />
                                <span>{L('تعديل البيانات', 'Edit details')}</span>
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-4 gap-1.5">
                              <button
                                onClick={() => {
                                  setBoothExhFilter(ex.id);
                                  setActiveTab('booths');
                                }}
                                className="py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-xl text-center transition-colors cursor-pointer"
                              >
                                {L('البوثات', 'Booths')}
                              </button>
                              <button
                                onClick={() => {
                                  setBookingExhFilter(ex.id);
                                  setActiveTab('bookings');
                                }}
                                className="py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-xl text-center transition-colors cursor-pointer"
                              >
                                {L('الحجوزات', 'Bookings')}
                              </button>
                              <Link
                                href={ex.status === 'published' ? localePath(lang, `/explore/${ex.id}`) : `/dashboard/organizer/exhibitions/${ex.id}/floorplan`}
                                className="py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-xl text-center transition-colors flex items-center justify-center"
                              >
                                {L('معاينة', 'Preview')}
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDeleteRequest(ex)}
                                className="py-2 bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold rounded-xl text-center transition-colors flex items-center justify-center gap-1 cursor-pointer"
                                title={L('حذف المعرض', 'Delete exhibition')}
                              >
                                <Trash2 size={12} />
                                <span>{L('حذف', 'Delete')}</span>
                              </button>
                            </div>
                          </div>

                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>
    </>
  );
}
