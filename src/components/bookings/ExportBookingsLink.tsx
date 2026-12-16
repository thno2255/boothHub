import { FileSpreadsheet } from 'lucide-react'

/** Downloads the booker table as an Excel file (src/app/api/bookings/export). */
export default function ExportBookingsLink({ exhibitionId, label, className = '' }: { exhibitionId?: string | null; label: string; className?: string }) {
  const href = `/api/bookings/export${exhibitionId ? `?exhibition=${encodeURIComponent(exhibitionId)}` : ''}`
  return (
    <a
      href={href}
      download
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3.5 text-sm font-bold text-emerald-700 hover:bg-emerald-50 ${className}`}
    >
      <FileSpreadsheet size={16} aria-hidden="true" />
      {label}
    </a>
  )
}
