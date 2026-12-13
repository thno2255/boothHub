'use client'

import { usePathname } from 'next/navigation'

/**
 * The current path, with the "/index" that Vercel's background regeneration of the home page
 * reports instead of "/". Without this the server HTML and the browser disagree on "/",
 * React throws away the page and redraws it (hydration error #418).
 */
export function useSitePath(): string {
  const path = usePathname() || '/'
  return path.replace(/\/index$/, '') || '/'
}
