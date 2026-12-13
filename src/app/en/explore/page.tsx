import { pageAlternates } from '@/lib/seo';
import ExplorePage from '@/components/pages/ExplorePage';

export const metadata = { alternates: pageAlternates('/explore', 'en'), title: 'Exhibitions', description: 'Browse upcoming exhibitions in Saudi Arabia and book your booth on the hall plan.' };

export default function ExploreEn({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  return <ExplorePage searchParams={searchParams} lang="en" />;
}
