import { pageAlternates } from '@/lib/seo';
import ExplorePage from '@/components/pages/ExplorePage';

export const metadata = { alternates: pageAlternates('/explore', 'ar'), title: 'المعارض', description: 'تصفّح معارض السعودية القادمة واحجز بوثك من مخطط القاعة.' };

export default function Explore({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  return <ExplorePage searchParams={searchParams} lang="ar" />;
}
