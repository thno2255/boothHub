'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Building2, CalendarDays, Home, Inbox, Mail, ScrollText, Ticket, Users } from 'lucide-react'

const ITEMS = [
  { href: '/admin', label: 'نظرة عامة', icon: Home },
  { href: '/admin/organizations', label: 'الجهات المنظمة', icon: Building2, badgeKey: 'pending' as const } as { href: string; label: string; icon: typeof Home; badgeKey?: 'pending' | 'review' },
  { href: '/admin/exhibitions', label: 'المعارض', icon: CalendarDays, badgeKey: 'review' as const },
  { href: '/admin/bookings', label: 'الحجوزات', icon: Ticket },
  { href: '/admin/users', label: 'المستخدمون', icon: Users },
  { href: '/admin/messages', label: 'رسائل التواصل', icon: Inbox },
  { href: '/admin/newsletter', label: 'النشرة البريدية', icon: Mail },
  { href: '/admin/audit', label: 'سجل العمليات', icon: ScrollText },
]

function isActive(pathname: string, href: string) {
  return href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)
}

export function AdminSidebarNav({ pending, review = 0 }: { pending: number; review?: number }) {
  const pathname = usePathname()
  return (
    <nav className="space-y-1" aria-label="أقسام لوحة الإدارة">
      {ITEMS.map(({ href, label, icon: Icon, badgeKey }) => {
        const active = isActive(pathname, href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
              active ? 'bg-[#EDF5FF] text-[#0868E9]' : 'text-slate-600 hover:bg-slate-50 hover:text-[#102E70]'
            }`}
          >
            <Icon size={18} className={active ? '' : 'text-slate-400'} />
            <span className="flex-1">{label}</span>
            {badgeKey && (badgeKey === 'pending' ? pending : review) > 0 && (
              <span className="rounded-full bg-[#FF6D5C] px-2 py-0.5 text-xs font-bold text-white">{badgeKey === 'pending' ? pending : review}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

export function AdminMobileNav({ pending, review = 0 }: { pending: number; review?: number }) {
  const pathname = usePathname()
  return (
    <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden" aria-label="أقسام لوحة الإدارة">
      {ITEMS.map(({ href, label, badgeKey }) => {
        const active = isActive(pathname, href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold ${
              active ? 'bg-[#0868E9] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
            }`}
          >
            {label}
            {badgeKey && (badgeKey === 'pending' ? pending : review) > 0 && (
              <span className={`rounded-full px-1.5 text-xs font-bold ${active ? 'bg-white/25' : 'bg-[#FF6D5C] text-white'}`}>{badgeKey === 'pending' ? pending : review}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
