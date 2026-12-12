'use client'

import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

type Theme = 'light' | 'dark' | 'system'
const NEXT: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' }
const LABEL: Record<Theme, string> = { light: 'الوضع الفاتح', dark: 'الوضع الداكن', system: 'حسب الجهاز' }

function apply(t: Theme) {
  const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

/** Light → dark → follow the device. Remembered in this browser. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('system')

  useEffect(() => {
    let saved: Theme = 'system'
    try { saved = (localStorage.getItem('bh_theme') as Theme) || 'system' } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a browser-only setting after mount
    setTheme(saved)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => { try { if ((localStorage.getItem('bh_theme') || 'system') === 'system') apply('system') } catch { /* ignore */ } }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const cycle = () => {
    const t = NEXT[theme]
    setTheme(t)
    try { localStorage.setItem('bh_theme', t) } catch { /* ignore */ }
    apply(t)
  }

  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor
  return (
    <button type="button" onClick={cycle} aria-label={`${LABEL[theme]} (اضغط للتغيير)`} title={LABEL[theme]}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${className}`}>
      <Icon size={18} />
    </button>
  )
}
