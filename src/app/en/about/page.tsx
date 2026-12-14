import { pageAlternates } from '@/lib/seo';
import AboutPage from '@/components/pages/AboutPage';

export const metadata = { alternates: pageAlternates('/about', 'en'),
  title: 'About us',
  description: 'The vision, mission and goals behind Booth Hub, a Saudi platform for finding exhibitions and booking booths.',
};

export default function Page() {
  return <AboutPage lang="en" />;
}
