import type { Lang } from '@/lib/i18n'

/**
 * In-app notifications are written by database triggers in Arabic. For English readers, the known
 * templates are rewritten here; anything unrecognised is shown as stored.
 */
const TITLES: Record<string, string> = {
  'تم استلام طلب الحجز': 'Booking request received',
  'تأكد حجزك': 'Your booking is confirmed',
  'تأكّد حجزك': 'Your booking is confirmed',
  'رُفض طلب الحجز': 'Booking request rejected',
  'لم يُقبل طلب الحجز': 'Booking request not accepted',
  'أُلغي الحجز': 'Booking cancelled',
}

/** " (BH-…)." plus an optional " السبب: …" */
const tail = (s: string) => s.replace(/\s*السبب:\s*/, ' Reason: ')

const MESSAGES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^تم استلام طلب حجز البوث رقم (.+?) بنجاح وهو قيد المراجعة\.?$/, m => `We received your request for booth ${m[1]}. It is under review.`],
  [/^وصل طلبك لحجز البوث (.+?)، وهو الحين عند المنظم للمراجعة\.?$/, m => `Your request for booth ${m[1]} is with the organizer for review.`],
  [/^(?:أكّد المنظم حجز|تأكّد حجز) البوث (.*?) في «(.*?)»(.*)$/, m => `Booth ${m[1]} at "${m[2]}" is confirmed${tail(m[3])}`],
  [/^(?:رفض المنظم طلب حجز|لم يُقبل طلب حجز) البوث (.*?) في «(.*?)»(.*)$/, m => `Your request for booth ${m[1]} at "${m[2]}" was not accepted${tail(m[3])}`],
  [/^أُلغي حجز البوث (.*?) في «(.*?)»(.*)$/, m => `Booth ${m[1]} at "${m[2]}" was cancelled${tail(m[3])}`],
]

export function notificationText(lang: Lang, title: string | null, message: string | null) {
  if (lang !== 'en') return { title: title || '', message: message || '' }
  const t = (title && TITLES[title.trim()]) || title || ''
  let msg = message || ''
  for (const [re, fn] of MESSAGES) {
    const m = msg.trim().match(re)
    if (m) { msg = fn(m); break }
  }
  return { title: t, message: msg }
}
