import type { Metadata } from 'next'

// Personal dashboards are never indexed by search engines
export const metadata: Metadata = {
  title: 'لوحة التحكم',
  robots: { index: false, follow: false },
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children
}
