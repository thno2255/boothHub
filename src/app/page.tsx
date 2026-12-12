import HomePage from "@/components/pages/HomePage";

// Rebuilt at most once a minute, and at once when an organizer saves changes
export const revalidate = 60;

export default function Home() {
  return <HomePage lang="ar" />;
}
