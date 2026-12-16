import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } }

// English 404 for everything under /en. A server component, so the server and the browser render the
// same text (the shared not-found guessed the language in the browser and React threw error #418).
export default function NotFoundEn() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 text-center">
      <div className="max-w-md">
        <p className="text-6xl font-extrabold text-[#0868E9]">404</p>
        <h1 className="mt-4 text-xl font-extrabold text-[#102E70]">Page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">The link may be wrong, or the exhibition was removed or hidden.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/en/explore" className="inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0]">Browse exhibitions</Link>
          <Link href="/en" className="inline-flex h-11 items-center rounded-xl px-5 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-white">Home</Link>
        </div>
      </div>
    </main>
  )
}
