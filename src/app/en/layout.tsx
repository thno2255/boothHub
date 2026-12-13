import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Booth Hub | Book exhibition booths in Saudi Arabia', template: '%s | Booth Hub' },
  description: 'Browse exhibitions in Saudi Arabia, pick your booth on the hall plan, and send your request to the organizer. Organizers publish exhibitions and receive booking requests.',
  openGraph: { locale: 'en_US', siteName: 'Booth Hub' },
  alternates: { languages: { ar: '/', en: '/en' } },
}

// English pages: left-to-right. The root layout's early script also sets <html lang/dir> before paint.
export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <div lang="en" dir="ltr" className="lang-en">{children}</div>
}
