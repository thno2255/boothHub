/** Today's date in Riyadh as YYYY-MM-DD, directly comparable with exhibition DATE columns. */
export function todayInRiyadh(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
}

/** Booking closes on the exhibition's first day. Migration 011 enforces the same rule. */
export function isBookingClosed(exhibition: { start_date: string }): boolean {
  return exhibition.start_date <= todayInRiyadh()
}

/** Exhibitors can cancel a confirmed booking up to this many days before the start (migration 019). */
export const CANCEL_CUTOFF_DAYS = 7

/** True while a confirmed booking can still be cancelled by the exhibitor. */
export function canExhibitorCancelConfirmed(startDate?: string | null): boolean {
  if (!startDate) return true
  const [y, m, d] = startDate.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m - 1, d - CANCEL_CUTOFF_DAYS)).toISOString().slice(0, 10)
  return todayInRiyadh() <= lastDay
}

export function hasExhibitionEnded(exhibition: { end_date: string }): boolean {
  return exhibition.end_date < todayInRiyadh()
}
