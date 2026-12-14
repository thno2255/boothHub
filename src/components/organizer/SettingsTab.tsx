'use client'

import { Settings, ShieldCheck } from 'lucide-react';
import type { DashboardCtx } from '@/components/organizer/useOrganizerDashboard';

export default function SettingsTab({ ctx }: { ctx: DashboardCtx }) {
  const { profile, organizationReview, L } = ctx;
  return (
    <>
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
