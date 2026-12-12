import type { Metadata } from 'next';
import ExhibitionPage, { exhibitionMetadata } from '@/components/pages/ExhibitionPage';

// Rebuilt at most once a minute, and at once when the organizer saves changes
export const revalidate = 60;

// No exhibition is built ahead of time; each one is built on its first visit, then cached
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return exhibitionMetadata((await params).id, 'en');
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ExhibitionPage id={(await params).id} lang="en" />;
}
