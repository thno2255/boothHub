import LegalPage, { legalMetadata } from '@/components/pages/LegalPage'

export const metadata = legalMetadata('terms', 'en')

export default function Page() {
  return <LegalPage kind="terms" lang="en" />
}
