import { notFound } from 'next/navigation'

// Any /en address without a page shows the English 404 (src/app/en/not-found.tsx), not the shared one
export default function MissingEn() {
  notFound()
}
