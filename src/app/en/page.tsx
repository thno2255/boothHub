import HomePage from "@/components/pages/HomePage";
import { pageAlternates } from "@/lib/seo";

export const metadata = { alternates: pageAlternates("/", "en") };

export const revalidate = 60;

export default function HomeEn() {
  return <HomePage lang="en" />;
}
