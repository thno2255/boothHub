'use client'

import { usePathname } from 'next/navigation'
import { langFromPath, type Lang } from '@/lib/i18n'

/** The page language in client components, from the address (/en/... is English). */
export function useLang(): Lang {
  return langFromPath(usePathname())
}
