import LegalPage, { legalMetadata } from '@/components/pages/LegalPage'

export const metadata = legalMetadata('terms', 'ar')

export default function Page() {
  return <LegalPage kind="terms" lang="ar" />
}
