import { pageAlternates } from '@/lib/seo';
import HowItWorksPage from '@/components/pages/HowItWorksPage';

export const metadata = { alternates: pageAlternates('/how-it-works', 'en'),
  title: 'How it works',
  description: 'A step-by-step guide to how Booth Hub works for exhibitors and exhibition organizers.',
};

export default function Page() {
  return <HowItWorksPage lang="en" />;
}
