'use client'

import { createContext, createElement, useContext, type ReactNode } from 'react'
import { useSitePath } from '@/lib/use-site-path'
import { isEnPath, type Lang } from '@/lib/i18n'

const LangContext = createContext<Lang | null>(null)

/** Dashboards/admin: the server reads the language cookie and passes it down. */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return createElement(LangContext.Provider, { value: lang }, children)
}

/** The page language in client components: /en/... is English; dashboards use the provider. */
export function useLang(): Lang {
  const path = useSitePath()
  const ctx = useContext(LangContext)
  if (path && isEnPath(path)) return 'en'
  return ctx ?? 'ar'
}
