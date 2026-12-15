import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, LogOut } from 'lucide-react'
import { getAdminAccess, requirePlatformAdmin } from '@/lib/admin'
import { STAFF_ROLE } from '@/lib/format'
import { signOut } from '@/app/actions/auth'
import { AdminMobileNav, AdminSidebarNav } from '@/components/admin/AdminNav'
import ThemeToggle from '@/components/layout/ThemeToggle'
import LanguageSwitch from '@/components/layout/LanguageSwitch'
import LangShell from '@/components/layout/LangShell'
import { getLang } from '@/lib/lang-server'
import { dirOf, localePath, tr } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return {
    title: lang === 'en' ? { absolute: 'Admin | Booth Hub' } : 'لوحة الإدارة',
    robots: { index: false, follow: false },
  }
}

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requirePlatformAdmin()
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const home = localePath(lang, '/')
  const brand = L('بوث هب', 'Booth Hub')

  const [{ count: pending }, { data: profile }, { count: review }, access] = await Promise.all([
    supabase.from('organizations').select('id', { count: 'exact', head: true }).eq('approval_status', 'pending'),
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase.from('exhibitions').select('id', { count: 'exact', head: true }).eq('review_status', 'pending').neq('status', 'cancelled'),
    getAdminAccess(supabase),
  ])
  const roleDef = STAFF_ROLE[access.role] || STAFF_ROLE.support
  const pendingCount = pending || 0
  const name = profile?.full_name || user.email || ''

  return (
    <LangShell>
      <div className="min-h-screen bg-slate-50 text-start" dir={dirOf(lang)}>
        <div className="mx-auto flex max-w-[1400px]">
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-slate-200 bg-white p-5 lg:flex">
            <Link href={home} className="mb-6 block" aria-label={brand}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/branding/logo.png?v=3" alt={brand} className="h-9 w-auto" />
            </Link>
            <p className="mb-2 px-3.5 text-xs font-bold text-slate-400">{L('لوحة الإدارة', 'Admin')}</p>
            <AdminSidebarNav pending={pendingCount} review={review || 0} />
            <div className="mt-auto space-y-1 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between px-3.5 pb-2"><div className="min-w-0"><p className="truncate text-xs text-slate-500">{name}</p><p className="truncate text-[11px] font-bold text-[#0868E9]">{tr(lang, roleDef.label, roleDef.en)}</p></div><div className="flex shrink-0 items-center"><LanguageSwitch /><ThemeToggle /></div></div>
              <Link href={home} className="flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                <ExternalLink size={18} className="text-slate-400" />
                {L('الموقع', 'View site')}
              </Link>
              <form action={signOut}>
                <button type="submit" className="flex h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-red-600 hover:bg-red-50">
                  <LogOut size={18} />
                  {L('تسجيل الخروج', 'Sign out')}
                </button>
              </form>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 pt-3 backdrop-blur lg:hidden">
              <div className="mb-3 flex items-center justify-between">
                <Link href={home} aria-label={brand}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/branding/logo.png?v=3" alt={brand} className="h-8 w-auto" />
                </Link>
                <div className="flex items-center gap-1">
                  <LanguageSwitch />
                  <form action={signOut}>
                    <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-red-600 hover:bg-red-50">
                      <LogOut size={16} />
                      {L('خروج', 'Sign out')}
                    </button>
                  </form>
                </div>
              </div>
              <AdminMobileNav pending={pendingCount} review={review || 0} />
            </header>
            <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
          </div>
        </div>
      </div>
    </LangShell>
  )
}
