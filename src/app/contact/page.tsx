import type { Metadata } from 'next'
import ContactPage from '@/components/pages/ContactPage'

export const metadata: Metadata = {
  title: 'تواصل معنا',
  description: 'راسل فريق بوث هب بخصوص حجز بوث، أو تنظيم معرض، أو خدمة إدارة الحجوزات.',
}

export default function Contact() {
  return <ContactPage lang="ar" />
}
