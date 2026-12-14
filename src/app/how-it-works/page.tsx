import { pageAlternates } from '@/lib/seo';
import HowItWorksPage from '@/components/pages/HowItWorksPage';

export const metadata = { alternates: pageAlternates('/how-it-works', 'ar'),
  title: 'كيف تعمل المنصة',
  description: 'دليل توضيحي شامل لكيفية عمل منصة بوث هب للعارضين ومنظمي المعارض',
};

export default function Page() {
  return <HowItWorksPage lang="ar" />;
}
