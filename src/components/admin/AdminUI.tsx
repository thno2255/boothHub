import Link from 'next/link'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { TONE_CLASSES } from '@/lib/format'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'

type Tone = keyof typeof TONE_CLASSES

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${TONE_CLASSES[tone]}`}>
      {label}
    </span>
  )
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-extrabold text-[#102E70] sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function Panel({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          {title && <h2 className="text-sm font-bold text-[#102E70]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function EmptyState({ text }: { text: string }) {
  return <p className="px-5 py-12 text-center text-sm text-slate-500">{text}</p>
}

/** GET search form: keeps the current filter and resets to page 1. */
export function SearchBox({ placeholder, q, hidden }: { placeholder: string; q: string; hidden?: Record<string, string> }) {
  return (
    <form method="get" className="relative w-full sm:w-72" role="search">
      {Object.entries(hidden || {}).map(([k, v]) => v ? <input key={k} type="hidden" name={k} value={v} /> : null)}
      <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-10 pe-3 text-base text-[#102E70] outline-none transition focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm"
      />
    </form>
  )
}

/** Filter chips as plain links, so the filter lives in the address and survives refresh. */
export function FilterTabs({ base, current, options, keep }: {
  base: string
  current: string
  options: { value: string; label: string; count?: number }[]
  keep?: Record<string, string>
}) {
  return (
    <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
      {options.map(o => {
        const params = new URLSearchParams()
        Object.entries(keep || {}).forEach(([k, v]) => v && params.set(k, v))
        if (o.value) params.set('status', o.value)
        const href = params.toString() ? `${base}?${params}` : base
        const active = current === o.value
        return (
          <Link
            key={o.value || 'all'}
            href={href}
            className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
              active ? 'bg-[#0868E9] text-white shadow-sm' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {o.label}
            {typeof o.count === 'number' && (
              <span className={`rounded-full px-1.5 text-xs ${active ? 'bg-white/20' : 'bg-slate-100'}`}>{o.count}</span>
            )}
          </Link>
        )
      })}
    </div>
  )
}

export async function Pagination({ base, page, total, pageSize, keep }: {
  base: string
  page: number
  total: number
  pageSize: number
  keep?: Record<string, string>
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const href = (p: number) => {
    const params = new URLSearchParams()
    Object.entries(keep || {}).forEach(([k, v]) => v && params.set(k, v))
    if (p > 1) params.set('page', String(p))
    return params.toString() ? `${base}?${params}` : base
  }
  const btn = 'inline-flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold ring-1 ring-slate-200'
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
      <span>{L(`صفحة ${page} من ${pages} · ${total} سجل`, `Page ${page} of ${pages} · ${total} ${total === 1 ? 'record' : 'records'}`)}</span>
      <div className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className={`${btn} bg-white text-[#102E70] hover:bg-slate-50`}><ChevronRight size={16} className="ltr:-scale-x-100" />{L('السابق', 'Previous')}</Link> : null}
        {page < pages ? <Link href={href(page + 1)} className={`${btn} bg-white text-[#102E70] hover:bg-slate-50`}>{L('التالي', 'Next')}<ChevronLeft size={16} className="ltr:-scale-x-100" /></Link> : null}
      </div>
    </div>
  )
}

/** Wraps a table so wide tables scroll inside the card instead of breaking the page on phones. */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>
}

export const th = 'whitespace-nowrap px-4 py-3 text-start text-xs font-bold text-slate-500'
export const td = 'px-4 py-3.5 align-middle text-sm text-slate-700'
