'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useLang } from '@/lib/use-lang'
import { tr } from '@/lib/i18n'

const KEY = 'bh_theme'

function apply(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
}

/**
 * One press = dark, next press = light. The choice is saved in this browser, and the root layout's
 * early script applies it before the first paint, so a reload keeps it. Until the visitor picks,
 * the site follows the device setting.
 */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const lang = useLang()
  const [dark, setDark] = useState(false)

  useEffect(() => {
    // The early script already set the class; read it back to show the right icon
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a browser-only setting after mount
    setDark(document.documentElement.classList.contains('dark'))
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      let saved: string | null = null
      try { saved = localStorage.getItem(KEY) } catch { /* ignore */ }
      if (saved !== 'dark' && saved !== 'light') { apply(mq.matches); setDark(mq.matches) }
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    apply(next)
    try { localStorage.setItem(KEY, next ? 'dark' : 'light') } catch { /* ignore */ }
  }

  const label = dark ? tr(lang, 'التبديل إلى الوضع الفاتح', 'Switch to light mode') : tr(lang, 'التبديل إلى الوضع الداكن', 'Switch to dark mode')
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} aria-pressed={dark}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${className}`}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
