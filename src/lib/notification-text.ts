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
  'انتهى طلب الحجز': 'Booking request expired',
  'أُخفي المعرض مؤقتاً': 'Exhibition temporarily hidden',
  'عاد المعرض للظهور': 'Exhibition visible again',
  'تغيّرت تفاصيل المعرض': 'Exhibition details changed',
  'أُوقفت الجهة المنظمة': 'Organizer suspended',
  'طلب حجز جديد': 'New booking request',
  'ألغى العارض طلبه': 'Exhibitor cancelled',
  'انتهى طلب بلا رد': 'Request expired without a reply',
}

/** " (BH-…)." plus an optional " السبب: …" */
const tail = (s: string) => s.replace(/\s*السبب:\s*/, ' Reason: ')

const MESSAGES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^تم استلام طلب حجز البوث رقم (.+?) بنجاح وهو قيد المراجعة\.?$/, m => `We received your request for booth ${m[1]}. It is under review.`],
  [/^وصل طلبك لحجز البوث (.+?)، وهو الحين عند المنظم للمراجعة\.?$/, m => `Your request for booth ${m[1]} is with the organizer for review.`],
  [/^(?:أكّد المنظم حجز|تأكّد حجز) البوث (.*?) في «(.*?)»(.*)$/, m => `Booth ${m[1]} at "${m[2]}" is confirmed${tail(m[3])}`],
  [/^(?:رفض المنظم طلب حجز|لم يُقبل طلب حجز) البوث (.*?) في «(.*?)»(.*)$/, m => `Your request for booth ${m[1]} at "${m[2]}" was not accepted${tail(m[3])}`],
  [/^أُلغي حجز البوث (.*?) في «(.*?)»(.*)$/, m => `Booth ${m[1]} at "${m[2]}" was cancelled${tail(m[3])}`],
  [/^انتهى طلب حجز البوث (.*?) في «(.*?)» \((.*?)\) لأن المنظم لم يرد عليه\.(.*)$/, m => `Your request for booth ${m[1]} at "${m[2]}" (${m[3]}) expired because the organizer didn't reply.${tail(m[4]).replace('انتهت مهلة الرد (3 أيام)', 'no reply within 3 days').replace('بدأ المعرض قبل الرد على الطلب', 'the exhibition started first')}`],
  [/^أخفت إدارة المنصة معرض «(.*?)» مؤقتاً\./, m => `The platform has temporarily hidden "${m[1]}". Your booking stays, and we'll let you know of any update.`],
  [/^عاد معرض «(.*?)» للظهور/, m => `"${m[1]}" is visible on the platform again, and your booking is unchanged.`],
  [/^تغيّرت تفاصيل معرض «(.*?)»: من (\S+) إلى (\S+) في (.*)\.$/, m => `"${m[1]}" has new details: ${m[2]} to ${m[3]} at ${m[4]}.`],
  [/^أوقفت إدارة المنصة الجهة المنظمة لمعرض «(.*?)» مؤقتاً\./, m => `The platform has temporarily suspended the organizer of "${m[1]}". Your booking stays, and we'll let you know of any update.`],
  [/^وصل طلب حجز للبوث (.*?) في «(.*?)» برقم (.*?)\.$/, m => `New request for booth ${m[1]} at "${m[2]}" (${m[3]}).`],
  [/^ألغى العارض الحجز (.*?) للبوث (.*?)\.$/, m => `The exhibitor cancelled booking ${m[1]} for booth ${m[2]}.`],
  [/^انتهى الطلب (.*?) للبوث (.*?) دون رد، وعاد البوث متاحاً\.$/, m => `Request ${m[1]} for booth ${m[2]} expired without a reply, and the booth is available again.`],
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
