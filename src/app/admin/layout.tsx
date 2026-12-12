import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, LogOut } from 'lucide-react'
import { requirePlatformAdmin } from '@/lib/admin'
import { signOut } from '@/app/actions/auth'
import { AdminMobileNav, AdminSidebarNav } from '@/components/admin/AdminNav'
import ThemeToggle from '@/components/ThemeToggle'

export const metadata: Metadata = {
  title: 'لوحة الإدارة',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requirePlatformAdmin()

  const [{ count: pending }, { data: profile }, { count: review }] = await Promise.all([
    supabase.from('organizations').select('id', { count: 'exact', head: true }).eq('approval_status', 'pending'),
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase.from('exhibitions').select('id', { count: 'exact', head: true }).eq('review_status', 'pending').neq('status', 'cancelled'),
  ])
  const pendingCount = pending || 0
  const name = profile?.full_name || user.email || ''

  return (
    <div className="min-h-screen bg-slate-50 text-right" dir="rtl">
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-l border-slate-200 bg-white p-5 lg:flex">
          <Link href="/" className="mb-6 block" aria-label="بوث هب">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/branding/logo.png?v=3" alt="بوث هب" className="h-9 w-auto" />
          </Link>
          <p className="mb-2 px-3.5 text-xs font-bold text-slate-400">لوحة الإدارة</p>
          <AdminSidebarNav pending={pendingCount} review={review || 0} />
          <div className="mt-auto space-y-1 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between px-3.5 pb-2"><p className="truncate text-xs text-slate-500">{name}</p><ThemeToggle /></div>
            <Link href="/" className="flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              <ExternalLink size={18} className="text-slate-400" />
              الموقع
            </Link>
            <form action={signOut}>
              <button type="submit" className="flex h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-red-600 hover:bg-red-50">
                <LogOut size={18} />
                تسجيل الخروج
              </button>
            </form>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 pt-3 backdrop-blur lg:hidden">
            <div className="mb-3 flex items-center justify-between">
              <Link href="/" aria-label="بوث هب">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/branding/logo.png?v=3" alt="بوث هب" className="h-8 w-auto" />
              </Link>
              <form action={signOut}>
                <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-red-600 hover:bg-red-50">
                  <LogOut size={16} />
                  خروج
                </button>
              </form>
            </div>
            <AdminMobileNav pending={pendingCount} review={review || 0} />
          </header>
          <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  )
}
