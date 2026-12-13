import LegalPage, { legalMetadata } from '@/components/pages/LegalPage'

export const metadata = legalMetadata('privacy', 'en')

export default function Page() {
  return <LegalPage kind="privacy" lang="en" />
}
