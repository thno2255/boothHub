'use client'

import { Building2, Settings, ShieldCheck } from 'lucide-react';
import OrganizationProfileForm from '@/components/organizer/OrganizationProfileForm';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';

export default function SettingsTab({ ctx }: { ctx: DashboardCtx }) {
  const { profile, organizationReview, organizationProfile, profileComplete, L } = ctx;
  return (
    <>
            <section id="organization-profile" className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs max-w-2xl mx-auto mb-6 space-y-4 scroll-mt-24">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <Building2 size={20} className="text-[#0868E9]" />
                <div>
                  <h2 className="text-lg font-bold text-[#102E70]">{L('ملف الجهة المنظمة', 'Organization profile')}</h2>
                  {!profileComplete && <p className="text-xs font-semibold text-amber-700">{L('أكمل الملف قبل إنشاء أول معرض.', 'Complete it before creating your first exhibition.')}</p>}
                </div>
              </div>
              <OrganizationProfileForm profile={organizationProfile} fallbackName={organizationReview?.name || profile?.full_name} fallbackPhone={profile?.phone} />
            </section>
            <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-xs max-w-2xl mx-auto space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <Settings size={20} className="text-[#0868E9]" />
                <h2 className="text-lg font-bold text-[#102E70]">{L('إعدادات حساب المنظم', 'Organizer account settings')}</h2>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{L('الاسم الكامل', 'Full name')}</label>
                  <input
                    type="text"
                    disabled
                    value={profile?.full_name || ''}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{L('البريد الإلكتروني المعتمد', 'Email')}</label>
                  <input
                    type="email"
                    disabled
                    value={profile?.email || ''}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-600 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{L('رقم الجوال', 'Mobile number')}</label>
                  <input
                    type="tel"
                    disabled
                    value={profile?.phone || L('غير مسجل', 'Not set')}
                    dir="ltr"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{L('نوع الحساب', 'Account type')}</label>
                  {organizationReview && organizationReview.approval_status !== 'approved' ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-800 rounded-xl font-bold">
                      <span>{L('منظم معارض ·', 'Exhibition organizer ·')} {organizationReview.approval_status === 'pending' ? L('الجهة بانتظار الاعتماد', 'awaiting approval') : organizationReview.approval_status === 'rejected' ? L('لم تُعتمد الجهة', 'not approved') : L('الجهة موقوفة', 'suspended')}</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-xl font-bold">
                      <ShieldCheck size={14} />
                      <span>{L('منظم معارض · جهة معتمدة', 'Exhibition organizer · approved')}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
    </>
  );
}
