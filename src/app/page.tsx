import HomePage from "@/components/pages/HomePage";
import { pageAlternates } from "@/lib/seo";

export const metadata = { alternates: pageAlternates("/", "ar") };

// Rebuilt at most once a minute, and at once when an organizer saves changes
export const revalidate = 60;

export default function Home() {
  return <HomePage lang="ar" />;
}
