import { pageAlternates } from '@/lib/seo';
import AboutPage from '@/components/pages/AboutPage';

export const metadata = { alternates: pageAlternates('/about', 'ar'),
  title: 'من نحن',
  description: 'تعرف على رؤية ورسالة وأهداف منصة بوث هب لتطوير قطاع المعارض والبوثات',
};

export default function Page() {
  return <AboutPage lang="ar" />;
}
