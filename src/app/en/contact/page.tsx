import { pageAlternates } from '@/lib/seo';
import type { Metadata } from 'next'
import ContactPage from '@/components/pages/ContactPage'

export const metadata: Metadata = { alternates: pageAlternates('/contact', 'en'),
  title: 'Contact us',
  description: 'Write to the Booth Hub team about booking a booth, running an exhibition, or our managed bookings service.',
}

export default function ContactEn() {
  return <ContactPage lang="en" />
}
