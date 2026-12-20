"use client"

import { PAYMENT_STAGE, statusLabel } from '@/lib/format';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { LayoutDashboard, Store, Layers, CalendarCheck2, Users, BarChart3, Bell, Settings, LogOut, CheckCircle2, Clock, AlertCircle, Check, X, Loader2, Menu, TrendingUp, DollarSign, PackageCheck, AlertTriangle, Trash2, EyeOff, MessageCircle} from 'lucide-react';
import { signOut } from '@/app/actions/auth';
import { dirOf, localePath} from '@/lib/i18n';
import ThemeToggle from '@/components/layout/ThemeToggle';
import LanguageSwitch from '@/components/layout/LanguageSwitch';
import BookingDocumentLinks from '@/components/bookings/BookingDocumentLinks';
import dynamic from 'next/dynamic';
import OrganizerBookingPayments from '@/components/organizer/OrganizerBookingPayments';
import OverviewTab from '@/components/organizer/OverviewTab';
import ExhibitionsTab from '@/components/organizer/ExhibitionsTab';
import BoothsTab from '@/components/organizer/BoothsTab';
import BookingsTab from '@/components/organizer/BookingsTab';
import ExhibitorsTab from '@/components/organizer/ExhibitorsTab';
import AnalyticsTab from '@/components/organizer/AnalyticsTab';
import NotificationsTab from '@/components/organizer/NotificationsTab';
import SettingsTab from '@/components/organizer/SettingsTab';
import { useOrganizerDashboard, type OrganizerDashboardClientProps, type TabType } from '@/components/organizer/useOrganizerDashboard';
import { cityLabel } from '@/lib/saudi-regions'

// Rarely opened, so they load only when shown
const CreateExhibitionModal = dynamic(() => import('@/components/exhibitions/CreateExhibitionModal'));
const EditExhibitionModal = dynamic(() => import('@/components/exhibitions/EditExhibitionModal'));
const OrganizerAIAssistant = dynamic(() => import('@/components/organizer/OrganizerAIAssistant'));

export default function OrganizerDashboardClient(props: OrganizerDashboardClientProps) {
  const ctx = useOrganizerDashboard(props);
  const { profile, organizationReview, lang, L, unreadCount, mounted, activeTab, setActiveTab, mobileMenuOpen, setMobileMenuOpen, exhibitions, bookings, booths, selectedBooking, setSelectedBooking, actionLoading, actionMessage, setActionMessage, setBookingStatusFilter, setBoothStatusFilter, editingExhibition, setEditingExhibition, hidingExhibition, setHidingExhibition, deleteExhibitionModal, setDeleteExhibitionModal, deleteModalError, isExhibitionActionLoading, activeExhibitionsCount, totalBoothsCount, confirmedBoothsCount, pendingBookingsCount, occupancyRate, confirmedRevenue, handleToggleHide, handleDeleteRequest, handleConfirmDelete, handleRefreshExhibitions, handleUpdateStatus, exhibitorsList, deleteConfirmTitleInput, setDeleteConfirmTitleInput} = ctx;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row text-slate-800">
      
      {/* ━━━━━━━━━━━━━━━━━━━━ Sidebar (Modern Light SaaS) ━━━━━━━━━━━━━━━━━━━━ */}
      <aside className={`
        fixed inset-y-0 start-0 z-40 w-64 bg-white border-e border-slate-200/90 shadow-sm flex flex-col transition-transform duration-300 md:static
        ${mobileMenuOpen ? 'translate-x-0' : 'max-md:rtl:translate-x-full max-md:ltr:-translate-x-full'}
      `}>
        {/* Brand / Logo */}
        <div className="h-20 flex items-center justify-between px-6 border-b border-slate-100 bg-gradient-to-l from-white via-white to-blue-50/40">
          <Link href={localePath(lang, '/')} className="flex items-center group py-1" aria-label={L('بوث هب | Booth Hub', 'Booth Hub')}>
            <img 
              src="/branding/logo.png?v=3" 
              alt={L('بوث هب | Booth Hub', 'Booth Hub')} 
              className="h-9 sm:h-10 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </Link>
          <button 
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-slate-400 hover:text-slate-600 p-1"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation List */}
        <div className="p-4 flex-1 overflow-y-auto space-y-1">
          <p className="text-[11px] font-bold text-slate-400 px-3 mb-2 uppercase tracking-wider">{L('الإدارة المركزية', 'Manage')}</p>
          
          {[
            { id: 'overview', label: L('نظرة عامة', 'Overview'), icon: LayoutDashboard },
            { id: 'exhibitions', label: L('معارضي', 'My exhibitions'), icon: Store, badge: exhibitions.length },
            { id: 'booths', label: L('إدارة البوثات', 'Booths'), icon: Layers, badge: booths.length },
            { id: 'bookings', label: L('إدارة الحجوزات', 'Bookings'), icon: CalendarCheck2, badge: pendingBookingsCount, badgeColor: 'bg-amber-500' },
            { id: 'exhibitors', label: L('العارضون', 'Exhibitors'), icon: Users, badge: exhibitorsList.length },
            { id: 'analytics', label: L('التقارير والإحصائيات', 'Reports'), icon: BarChart3 },
          ].map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id as TabType);
                  setMobileMenuOpen(false);
                }}
                className={`
                  w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-start
                  ${isActive 
                    ? 'bg-[#EDF5FF] text-[#102E70] font-bold shadow-xs border-s-4 border-[#FF6D5C]' 
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#102E70]'}
                `}
              >
                <div className="flex items-center gap-3">
                  <Icon size={18} className={isActive ? 'text-[#0868E9]' : 'text-slate-400'} />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`text-[10px] px-2 py-0.5 rounded-full text-white font-bold ${item.badgeColor || 'bg-[#0868E9]'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <p className="text-[11px] font-bold text-slate-400 px-3 pt-4 mb-2 uppercase tracking-wider">{L('الأدوات والدعم', 'Tools & support')}</p>
          
          <button
            onClick={() => {
              setActiveTab('ai');
              setMobileMenuOpen(false);
            }}
            className={`
              w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-start
              ${activeTab === 'ai' 
                ? 'bg-[#EDF5FF] text-[#102E70] font-bold border-s-4 border-[#FF6D5C]' 
                : 'text-slate-600 hover:bg-slate-50'}
            `}
          >
            <div className="flex items-center gap-3">
              <MessageCircle size={18} className="text-[#FF6D5C]" />
              <span>{L('مساعد الكتابة', 'Writing assistant')}</span>
            </div>
            <span className="text-[9px] bg-coral/10 text-coral font-bold px-1.5 py-0.5 rounded-md">AI</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('notifications');
              setMobileMenuOpen(false);
            }}
            className={`
              w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-start
              ${activeTab === 'notifications' 
                ? 'bg-[#EDF5FF] text-[#102E70] font-bold border-s-4 border-[#FF6D5C]' 
                : 'text-slate-600 hover:bg-slate-50'}
            `}
          >
            <div className="flex items-center gap-3">
              <Bell size={18} className="text-slate-400" />
              <span>{L('الإشعارات', 'Notifications')}</span>
            </div>
            {unreadCount > 0 && <span className="rounded-full bg-[#FF6D5C] px-1.5 text-[10px] font-bold text-white">{unreadCount}</span>}
          </button>

          <button
            onClick={() => {
              setActiveTab('settings');
              setMobileMenuOpen(false);
            }}
            className={`
              w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-start
              ${activeTab === 'settings' 
                ? 'bg-[#EDF5FF] text-[#102E70] font-bold border-s-4 border-[#FF6D5C]' 
                : 'text-slate-600 hover:bg-slate-50'}
            `}
          >
            <div className="flex items-center gap-3">
              <Settings size={18} className="text-slate-400" />
              <span>{L('إعدادات الجهة', 'Organization settings')}</span>
            </div>
          </button>
        </div>

        {/* User Footer & Sign Out */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <form action={signOut}>
            <button 
              type="submit" 
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs text-red-600 hover:bg-red-50 rounded-xl transition-colors font-medium text-start"
            >
              <LogOut size={16} />
              <span>{L('تسجيل الخروج', 'Sign out')}</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Backdrop for mobile menu */}
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/30 backdrop-blur-xs z-30 md:hidden"
        />
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ Main Layout Area ━━━━━━━━━━━━━━━━━━━━ */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* Modern SaaS Header */}
        <header className="h-20 bg-white border-b border-slate-200/90 flex items-center justify-between px-6 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-[#102E70]">{L('لوحة تحكم المنظم', 'Organizer dashboard')}</h1>
              <p className="text-xs text-slate-400 hidden sm:block">{L('كل ما تحتاجه لإدارة معارضك وبوثاتك وحجوزاتك في مكان واحد', 'Your exhibitions, booths and bookings in one place')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            {/* Single Prominent Create Exhibition Button */}
            <CreateExhibitionModal onBlocked={ctx.profileComplete ? undefined : () => setActiveTab('settings')} />

            <LanguageSwitch />
            <ThemeToggle className="hidden sm:inline-flex" />
            {/* Notification Bell */}
            <button 
              onClick={() => setActiveTab('notifications')}
              className="p-2.5 text-slate-500 hover:text-[#0868E9] hover:bg-[#EDF5FF] rounded-xl transition-colors relative"
              title={L('الإشعارات', 'Notifications')}
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="w-2.5 h-2.5 bg-[#FF6D5C] rounded-full absolute top-2 right-2 ring-2 ring-white"></span>
              )}
            </button>

            {/* Divider */}
            <div className="w-px h-7 bg-slate-200 hidden sm:block"></div>

            {/* Organizer Profile Info */}
            <div className="flex items-center gap-3">
              <div className="text-end hidden sm:block">
                <p className="font-bold text-xs text-[#102E70]">{profile?.full_name || L('جهة تنظيم معتمدة', 'Approved organizer')}</p>
                <p className="text-[10px] text-slate-400">{L('حساب منظم', 'Organizer account')}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#102E70] to-[#0868E9] text-white flex items-center justify-center font-bold text-sm shadow-sm">
                {profile?.full_name ? profile.full_name.charAt(0) : L('م', 'O')}
              </div>
            </div>
          </div>
        </header>

        {/* Exhibitions need the organization's phone and bank account first */}
        {!ctx.profileComplete && activeTab !== 'settings' && (
          <div className="mx-4 sm:mx-6 mt-4 flex flex-col gap-3 rounded-2xl border border-[#0868E9]/20 bg-[#EDF5FF] p-4 text-sm sm:flex-row sm:items-center sm:justify-between" role="status">
            <div>
              <p className="font-bold text-[#102E70]">{L('أكمل ملف جهتك لتبدأ', 'Complete your organization profile to start')}</p>
              <p className="mt-1 text-slate-600">{L('أضف جوال التواصل والحساب البنكي (الآيبان) اللي يحوّل له العارضون العربون. بعدها تقدر تنشئ معارضك.', 'Add your contact mobile and the bank account (IBAN) exhibitors transfer deposits to. Then you can create exhibitions.')}</p>
            </div>
            <button type="button" onClick={() => setActiveTab('settings')} className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#0868E9]/90">
              {L('أكمل الملف', 'Complete profile')}
            </button>
          </div>
        )}

        {/* Platform approval status: shown until the organization is approved */}
        {organizationReview && organizationReview.approval_status !== 'approved' && (
          <div className={`mx-4 sm:mx-6 mt-4 rounded-2xl border p-4 text-sm leading-relaxed ${
            organizationReview.approval_status === 'pending'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`} role="status">
            <p className="font-bold">
              {organizationReview.approval_status === 'pending' && L('جهتك بانتظار اعتماد إدارة بوث هب', 'Your organization is awaiting Booth Hub approval')}
              {organizationReview.approval_status === 'rejected' && L('لم تُعتمد جهتك', 'Your organization was not approved')}
              {organizationReview.approval_status === 'suspended' && L('جهتك موقوفة', 'Your organization is suspended')}
            </p>
            <p className="mt-1">
              {organizationReview.approval_status === 'pending'
                ? L('يمكنك تجهيز معارضك وبوثاتها الآن، وتُحفظ مسودات. ويتاح النشر بعد الاعتماد، ويصلك إشعار بذلك.', 'You can set up your exhibitions and booths now; they are saved as drafts. Publishing opens after approval, and we’ll notify you.')
                : L(`لا يمكنك نشر معارض حالياً.${organizationReview.review_note ? ` السبب: ${organizationReview.review_note}` : ''}`, `You can’t publish exhibitions right now.${organizationReview.review_note ? ` Reason: ${organizationReview.review_note}` : ''}`)}
            </p>
          </div>
        )}

        {/* Global Feedback Banner */}
        {actionMessage && (
          <div className={`mx-6 mt-4 p-3.5 rounded-2xl text-xs flex items-center justify-between border ${
            actionMessage.type === 'success' 
              ? 'bg-green-50 border-green-200 text-green-800' 
              : 'bg-red-50 border-red-200 text-red-800'
          }`}>
            <div className="flex items-center gap-2">
              {actionMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{actionMessage.text}</span>
            </div>
            <button onClick={() => setActionMessage(null)} className="p-1 hover:opacity-75">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Page Content View */}
        <div className="p-4 md:p-8 space-y-8">
          
          {/* ━━━━━━━━━━━━━━━━━━━━ 6 Interactive Metric Cards ━━━━━━━━━━━━━━━━━━━━ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            
            {/* 1. معارضي النشطة */}
            <div 
              onClick={() => setActiveTab('exhibitions')}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[#0868E9]/50 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{L('معارضي النشطة', 'Active exhibitions')}</span>
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0868E9] flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Store size={18} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-[#102E70] mb-1">{activeExhibitionsCount}</p>
              <p className="text-[11px] text-green-600 font-medium flex items-center gap-1">
                <span>{L('عرض قائمة المعارض', 'View exhibitions')}</span>
                <span className="rotate-180 text-[9px]">←</span>
              </p>
            </div>

            {/* 2. إجمالي البوثات */}
            <div 
              onClick={() => {
                setBoothStatusFilter('all');
                setActiveTab('booths');
              }}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[#0868E9]/50 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{L('إجمالي البوثات', 'Total booths')}</span>
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Layers size={18} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-[#102E70] mb-1">{totalBoothsCount}</p>
              <p className="text-[11px] text-purple-600 font-medium flex items-center gap-1">
                <span>{L('إدارة جميع البوثات', 'Manage all booths')}</span>
                <span className="rotate-180 text-[9px]">←</span>
              </p>
            </div>

            {/* 3. البوثات المحجوزة */}
            <div 
              onClick={() => {
                setBoothStatusFilter('booked');
                setActiveTab('booths');
              }}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[#0868E9]/50 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{L('البوثات المحجوزة', 'Booked booths')}</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <PackageCheck size={18} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-[#102E70] mb-1">{confirmedBoothsCount}</p>
              <p className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                <span>{L('عرض البوثات المحجوزة', 'View booked booths')}</span>
                <span className="rotate-180 text-[9px]">←</span>
              </p>
            </div>

            {/* 4. طلبات الحجز الجديدة */}
            <div 
              onClick={() => {
                setBookingStatusFilter('pending');
                setActiveTab('bookings');
              }}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-amber-400 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{L('طلبات الحجز الجديدة', 'New booking requests')}</span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Clock size={18} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-amber-600 mb-1">{pendingBookingsCount}</p>
              <p className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                <span>{L('بانتظار المراجعة', 'Awaiting review')}</span>
                <span className="rotate-180 text-[9px]">←</span>
              </p>
            </div>

            {/* 5. نسبة إشغال البوثات */}
            <div 
              onClick={() => setActiveTab('analytics')}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[#0868E9]/50 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{L('نسبة الإشغال', 'Occupancy')}</span>
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0868E9] flex items-center justify-center group-hover:scale-110 transition-transform">
                  <TrendingUp size={18} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-[#102E70] mb-1">{occupancyRate}%</p>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
                <div 
                  className="bg-[#0868E9] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(occupancyRate, 100)}%` }}
                />
              </div>
            </div>

            {/* 6. إيرادات الحجوزات */}
            <div 
              onClick={() => setActiveTab('analytics')}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[#0868E9]/50 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{L('إيرادات الحجوزات', 'Booking revenue')}</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <DollarSign size={18} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-[#102E70] mb-1">
                {confirmedRevenue.toLocaleString()} <span className="text-xs font-normal text-slate-400">{L('ريال', 'SAR')}</span>
              </p>
              <p className="text-[10px] text-slate-400">
                {L('المحصلة فعلياً من الحجوزات المؤكدة', 'From confirmed bookings')}
              </p>
            </div>

          </div>

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 1: نظرة عامة (Overview) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'overview' && <OverviewTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 2: معارضي (My Exhibitions) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'exhibitions' && <ExhibitionsTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 3: إدارة البوثات (Booths Management) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'booths' && <BoothsTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 4: إدارة الحجوزات (Bookings Management) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'bookings' && <BookingsTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 5: العارضون (Exhibitors) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'exhibitors' && <ExhibitorsTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 6: التقارير والإحصائيات (Analytics & Reports) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'analytics' && <AnalyticsTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 7: استوديو الذكاء الاصطناعي للمنظم ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'ai' && (
            <OrganizerAIAssistant
              exhibitions={exhibitions}
              profile={profile}
            />
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 8: الإشعارات (Notifications) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'notifications' && <NotificationsTab ctx={ctx} />}

          {/* ━━━━━━━━━━━━━━━━━━━━ Tab 9: الإعدادات (Settings) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'settings' && <SettingsTab ctx={ctx} />}

        </div>
      </main>

      {/* ━━━━━━━━━━━━━━━━━━━━ Slide-over Drawer: تفاصيل الحجز ━━━━━━━━━━━━━━━━━━━━ */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in rtl:slide-in-from-left ltr:slide-in-from-right duration-300">
            
            {/* Drawer Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <span className="text-[11px] font-mono font-bold text-[#0868E9] block">
                  {selectedBooking.booking_reference}
                </span>
                <h3 className="font-bold text-base text-[#102E70]">{L('تفاصيل طلب الحجز', 'Booking request details')}</h3>
              </div>
              <button 
                onClick={() => setSelectedBooking(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6 text-xs">
              
              {/* Status Badge Alert */}
              <div className={`p-4 rounded-2xl flex items-center justify-between border ${
                selectedBooking.status === 'confirmed' ? 'bg-green-50 border-green-200 text-green-800' :
                selectedBooking.status === 'pending' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                'bg-red-50 border-red-200 text-red-800'
              }`}>
                <div className="flex items-center gap-2">
                  <Clock size={16} />
                  <span className="font-bold">
                    {L('حالة الطلب:', 'Request status:')} {selectedBooking.status === 'confirmed' ? L('حجز مؤكد', 'Confirmed booking') : selectedBooking.status === 'pending' ? L('بانتظار المراجعة والقبول', 'Awaiting your review') : L('مرفوض', 'Rejected')}
                  </span>
                </div>
              </div>

              {/* 1. Exhibitor Details */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-2">
                <span className="font-bold text-slate-400 uppercase text-[10px] block">{L('بيانات العارض', 'Exhibitor')}</span>
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('اسم العارض:', 'Name:')}</span>
                  <span className="font-bold text-[#102E70]">{selectedBooking.contact_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('المنشأة / الشركة:', 'Business / company:')}</span>
                  <span className="font-bold text-slate-700">{selectedBooking.organization_name || L('فردي', 'Individual')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('رقم الجوال:', 'Mobile:')}</span>
                  <span className="font-bold text-slate-700" dir="ltr">{selectedBooking.contact_phone}</span>
                </div>
                <div className="space-y-1.5 pt-1">
                  <span className="text-slate-500">{L('وثيقة النشاط:', 'Business document:')}</span>
                  <BookingDocumentLinks bookingId={selectedBooking.id} docType={selectedBooking.exhibitor_doc_type} hasTaxCert={selectedBooking.has_tax_cert} />
                </div>
                {selectedBooking.contact_email && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{L('البريد الإلكتروني:', 'Email:')}</span>
                    <span className="font-bold text-slate-700 font-mono">{selectedBooking.contact_email}</span>
                  </div>
                )}
              </div>

              {/* 2. Exhibition Details */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-2">
                <span className="font-bold text-slate-400 uppercase text-[10px] block">{L('بيانات المعرض', 'Exhibition')}</span>
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('اسم المعرض:', 'Exhibition:')}</span>
                  <span className="font-bold text-[#102E70]">{selectedBooking.exhibition_title}</span>
                </div>
                {selectedBooking.exhibition_city && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{L('الموقع والمقر:', 'Location & venue:')}</span>
                    <span className="font-bold text-slate-700">{selectedBooking.exhibition_city} - {selectedBooking.exhibition_venue}</span>
                  </div>
                )}
                {selectedBooking.exhibition_dates && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{L('الفترة:', 'Dates:')}</span>
                    <span className="font-bold text-slate-700">{selectedBooking.exhibition_dates}</span>
                  </div>
                )}
              </div>

              {/* 3. Booth Details */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-2">
                <span className="font-bold text-slate-400 uppercase text-[10px] block">{L('بيانات البوث', 'Booth')}</span>
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('رقم البوث:', 'Booth no.:')}</span>
                  <span className="font-bold text-[#0868E9] text-sm">{L('بوث', 'Booth')} {selectedBooking.booth_number}</span>
                </div>
                {selectedBooking.booth_size_sqm && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{L('المساحة الإجمالية:', 'Total size:')}</span>
                    <span className="font-bold text-slate-700">{selectedBooking.booth_size_sqm} {L('م²', 'm²')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('سعر الحجز المعتمد:', 'Booking price:')}</span>
                  <span className="font-bold text-slate-700">{selectedBooking.total_amount.toLocaleString()} {L('ريال', 'SAR')}</span>
                </div>
                <div className="pt-2 border-t border-slate-200/60">
                  <Link
                    href={`/dashboard/organizer/exhibitions/${selectedBooking.exhibition_id}/floorplan`}
                    className="w-full py-2 bg-white border border-slate-200 text-[#0868E9] hover:bg-[#EDF5FF] rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Layers size={14} />
                    <span>{L('معاينة موقع البوث على المخطط', 'See the booth on the plan')}</span>
                  </Link>
                </div>
              </div>

              {/* 4. Financial Status: receipts go to the organizer in exhibitions they manage (migration 028) */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-2">
                <span className="font-bold text-slate-400 uppercase text-[10px] block">{L('المبلغ والسداد', 'Amount & payment')}</span>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500 font-semibold">{L('المبلغ الإجمالي:', 'Total amount:')}</span>
                  <span className="font-extrabold text-[#102E70]">{selectedBooking.total_amount.toLocaleString()} {selectedBooking.currency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{L('حالة السداد:', 'Payment status:')}</span>
                  <span className={`font-bold ${selectedBooking.payment_stage === 'paid_in_full' ? 'text-emerald-600' : 'text-slate-500'}`}>
                    {selectedBooking.managed_by_platform || (selectedBooking.payment_stage || 'none') !== 'none'
                      ? statusLabel(PAYMENT_STAGE[selectedBooking.payment_stage || 'none'], lang)
                      : L('تتابعه أنت مع العارض', 'You track it with the exhibitor')}
                  </span>
                </div>
                {!selectedBooking.managed_by_platform && selectedBooking.deposit_amount != null && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{L('العربون:', 'Deposit:')}</span>
                    <span className="font-bold text-slate-700">{selectedBooking.deposit_amount.toLocaleString()} {selectedBooking.currency}</span>
                  </div>
                )}
                {(selectedBooking.managed_by_platform || (selectedBooking.payment_stage || 'none') !== 'none') && (selectedBooking.amount_paid || 0) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{L('المستلم:', 'Received:')}</span>
                    <span className="font-bold text-emerald-700">{(selectedBooking.amount_paid || 0).toLocaleString()} {selectedBooking.currency}</span>
                  </div>
                )}
                {!selectedBooking.managed_by_platform && (selectedBooking.payment_stage || 'none') !== 'none' && (
                  <div className="pt-2 border-t border-slate-200/60">
                    <span className="mb-1.5 block font-bold text-slate-500">{L('إيصالات التحويل', 'Transfer receipts')}</span>
                    <OrganizerBookingPayments key={`${selectedBooking.id}-${selectedBooking.status}-${selectedBooking.payment_stage}`} bookingId={selectedBooking.id} active={selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed'} onChanged={ctx.handlePaymentReviewed} />
                  </div>
                )}
              </div>

            </div>

            {/* Drawer Actions */}
            <div className="p-6 border-t border-slate-100 bg-white space-y-2">
              {selectedBooking.managed_by_platform && (selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed') ? (
                <div className="rounded-xl bg-[#EDF5FF] p-3 text-center text-xs font-bold text-[#102E70]">
                  {L('هذا المعرض يديره فريق بوث هب: القبول واستلام المبالغ وتنظيم العارضين من الفريق، وتتابع الحالة من هنا.', 'The Booth Hub team manages this exhibition: acceptance, payments and exhibitor arrangement. You can follow the status here.')}
                </div>
              ) : selectedBooking.status === 'pending' ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    disabled={actionLoading === selectedBooking.id}
                    onClick={() => handleUpdateStatus(selectedBooking.id, 'confirmed')}
                    className="py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-sm text-xs disabled:opacity-50"
                  >
                    {actionLoading === selectedBooking.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                    <span>{L('قبول وتأكيد الحجز', 'Accept and confirm booking')}</span>
                  </button>
                  <button
                    disabled={actionLoading === selectedBooking.id}
                    onClick={() => handleUpdateStatus(selectedBooking.id, 'rejected')}
                    className="py-3 bg-red-50 text-red-600 border border-red-200 rounded-xl font-bold hover:bg-red-100 transition-colors flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                  >
                    <X size={16} />
                    <span>{L('رفض الطلب', 'Reject request')}</span>
                  </button>
                </div>
              ) : selectedBooking.status === 'confirmed' ? (
                <div className="space-y-2">
                  <div className="p-3 bg-green-50 text-green-700 text-center rounded-xl font-bold text-xs flex items-center justify-center gap-2">
                    <CheckCircle2 size={16} />
                    <span>{L('هذا الحجز مؤكد ولا يوجد تعارض', 'This booking is confirmed with no conflicts')}</span>
                  </div>
                  <button
                    disabled={actionLoading === selectedBooking.id}
                    onClick={() => handleUpdateStatus(selectedBooking.id, 'cancelled')}
                    className="w-full py-3 bg-red-50 text-red-600 border border-red-200 rounded-xl font-bold hover:bg-red-100 transition-colors flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                  >
                    <X size={16} />
                    <span>{L('إلغاء الحجز مع ذكر السبب', 'Cancel booking with a reason')}</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 bg-slate-100 text-slate-500 text-center rounded-xl font-bold text-xs">
                  {L('تم رفض هذا الطلب مسبقاً', 'This request was already rejected')}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ Modals: Edit, Hide, Safe Delete ━━━━━━━━━━━━━━━━━━━━ */}

      {/* 1. Edit Exhibition Modal */}
      <EditExhibitionModal
        exhibition={editingExhibition}
        isOpen={!!editingExhibition}
        onClose={() => setEditingExhibition(null)}
        onSuccess={handleRefreshExhibitions}
        onDelete={(ex) => {
          setEditingExhibition(null);
          handleDeleteRequest(ex);
        }}
      />

      {/* 2. Hide Confirmation Modal */}
      {mounted && hidingExhibition && createPortal(
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-start animate-in fade-in zoom-in-95 duration-200" dir={dirOf(lang)}>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
              <EyeOff size={24} />
            </div>

            <h3 className="text-lg font-bold text-[#102E70] mb-2">{L('إخفاء المعرض', 'Hide exhibition')}</h3>
            <p className="text-xs text-slate-500 font-bold mb-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              {hidingExhibition.title}
            </p>

            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              {L('هل تريد إخفاء هذا المعرض؟ لن يظهر المعرض للعارضين أثناء فترة الإخفاء، وستبقى بياناته وبوثاتك وحجوزاته محفوظة.', 'Hide this exhibition? Exhibitors won’t see it while it’s hidden; its details, booths and bookings stay saved.')}
            </p>

            {bookings.some(b => b.exhibition_id === hidingExhibition.id && ['pending', 'confirmed'].includes(b.status)) && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle size={16} className="shrink-0 text-amber-600" />
                <span>{L('تنبيه: توجد حجوزات نشطة في هذا المعرض وستبقى التزاماتها قائمة.', 'Heads up: this exhibition has active bookings, and they still stand.')}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={isExhibitionActionLoading}
                onClick={() => handleToggleHide(hidingExhibition)}
                className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isExhibitionActionLoading ? <Loader2 size={14} className="animate-spin" /> : null}
                <span>{L('تأكيد الإخفاء', 'Hide')}</span>
              </button>
              <button
                type="button"
                disabled={isExhibitionActionLoading}
                onClick={() => setHidingExhibition(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {L('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 3. Safe Delete Confirmation Modal (Direct & Reliable Confirmation) */}
      {mounted && deleteExhibitionModal && createPortal(
        <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 text-start animate-in fade-in zoom-in-95 duration-200 relative my-auto" dir={dirOf(lang)}>
            <button
              onClick={() => setDeleteExhibitionModal(null)}
              disabled={isExhibitionActionLoading}
              className="absolute top-5 end-5 text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <Trash2 size={24} />
            </div>

            <h3 className="text-lg font-bold text-[#102E70] mb-1">{L('تأكيد حذف المعرض', 'Delete exhibition?')}</h3>
            {(() => {
              const mine = bookings.filter(b => b.exhibition_id === deleteExhibitionModal.id);
              const confirmedN = mine.filter(b => b.status === 'confirmed').length;
              const pendingN = mine.filter(b => b.status === 'pending').length;
              return (
                <p className="text-xs text-red-600 font-medium mb-4 leading-relaxed">
                  {confirmedN + pendingN > 0
                    ? L(`سيُلغى المعرض ويختفي من الموقع، وتُلغى حجوزاته النشطة (${confirmedN} مؤكد و${pendingN} قيد المراجعة)، ويوصل لأصحابها إشعار وإيميل. ما يمكن التراجع عن هذا.`,
                        `The exhibition will be cancelled and removed from the site. Its active bookings (${confirmedN} confirmed, ${pendingN} pending) will be cancelled and those exhibitors notified by email. This can’t be undone.`)
                    : L('سيُلغى المعرض ويختفي من الموقع. ما يمكن التراجع عن هذا.', 'The exhibition will be cancelled and removed from the site. This can’t be undone.')}
                </p>
              );
            })()}

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 mb-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">{L('اسم المعرض:', 'Exhibition:')}</span>
                <span className="font-extrabold text-[#102E70]">{deleteExhibitionModal.title}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">{L('المدينة والمقر:', 'City & venue:')}</span>
                <span className="font-medium text-slate-700">{cityLabel(deleteExhibitionModal.city, lang)} - {deleteExhibitionModal.venue}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">{L('إجمالي البوثات التابعة:', 'Booths:')}</span>
                <span className="font-bold text-slate-700">
                  {booths.filter(b => b.exhibition_id === deleteExhibitionModal.id).length || deleteExhibitionModal.total_booths || 0} {L('بوث', 'booths')}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">{L('سجلات الحجز المرتبطة:', 'Booking records:')}</span>
                <span className="font-bold text-slate-700">
                  {bookings.filter(b => b.exhibition_id === deleteExhibitionModal.id).length} {L('حجز', 'bookings')}
                </span>
              </div>
            </div>

            <label className="block mb-5">
              <span className="mb-1.5 block text-xs font-bold text-slate-600">{L('للتأكيد، اكتب اسم المعرض كما هو:', 'To confirm, type the exhibition name exactly:')}</span>
              <input
                value={deleteConfirmTitleInput}
                onChange={e => setDeleteConfirmTitleInput(e.target.value)}
                placeholder={deleteExhibitionModal.title}
                autoComplete="off"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
            </label>

            {deleteModalError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0 text-red-500" />
                <span>{deleteModalError}</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isExhibitionActionLoading || deleteConfirmTitleInput.trim() !== (deleteExhibitionModal.title || '').trim()}
                onClick={handleConfirmDelete}
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-red-600/20 disabled:opacity-50"
              >
                {isExhibitionActionLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{L('جاري الحذف...', 'Deleting...')}</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    <span>{L('نعم، احذف المعرض', 'Yes, delete the exhibition')}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={isExhibitionActionLoading}
                onClick={() => setDeleteExhibitionModal(null)}
                className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                {L('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
