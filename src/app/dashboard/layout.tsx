import type { Metadata } from 'next'
import LangShell from '@/components/layout/LangShell'
import { getLang } from '@/lib/lang-server'

// Personal dashboards are never indexed by search engines
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return {
    title: lang === 'en' ? { absolute: 'Dashboard | Booth Hub' } : 'لوحة التحكم',
    robots: { index: false, follow: false },
  }
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <LangShell>{children}</LangShell>
}
