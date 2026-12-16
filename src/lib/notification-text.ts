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
  'قُبل طلبك: حوّل العربون': 'Request accepted: transfer the deposit',
  'وصل إيصال دفع': 'Payment receipt received',
  'لم يُقبل إيصال الدفع': 'Payment receipt not accepted',
  'اكتمل دفع الحجز': 'Booking paid in full',
  'تذكير: موعد العربون': 'Reminder: deposit due',
  'تذكير: باقي مبلغ الحجز': 'Reminder: remaining amount due',
  // Platform decisions sent to organizers (migrations 012, 013, 024)
  'اعتُمدت جهتك': 'Your organization is approved',
  'لم تُعتمد جهتك': 'Your organization was not approved',
  'أُوقفت جهتك': 'Your organization is suspended',
  'جهتك قيد المراجعة': 'Your organization is under review',
  'اعتُمد معرضك': 'Your exhibition is approved',
  'لم يُعتمد معرضك': 'Your exhibition was not approved',
  'أخفت الإدارة معرضك': 'The platform hid your exhibition',
  'رُفع الإخفاء عن معرضك': 'Your exhibition is no longer hidden',
  'انضممت إلى فريق بوث هب': 'You joined the Booth Hub team',
}

const payKind = (k: string) => (k === 'العربون' ? 'deposit' : k === 'كامل المبلغ' ? 'full payment' : 'remaining amount')

/** " (BH-…)." plus an optional " السبب: …" */
const tail = (s: string) => s.replace(/\s*السبب:\s*/, ' Reason: ')

const MESSAGES: [RegExp, (m: RegExpMatchArray) => string][] = [
  // Exhibitions the Booth Hub team manages (migration 025). These come before the general patterns below.
  [/^وصل طلبك لحجز البوث (.+?)، ويراجع فريق بوث هب وثائقك الحين\. بعد القبول يصلك مبلغ العربون لتأكيد الحجز\.$/, m => `Your request for booth ${m[1]} is in. The Booth Hub team is reviewing your documents. Once accepted, you'll get the deposit amount to confirm the booking.`],
  [/^وصل طلب حجز للبوث (.*?) في «(.*?)» برقم (.*?)\. راجع وثائق العارض ثم اقبل الطلب ليصله طلب العربون\.$/, m => `New request for booth ${m[1]} at "${m[2]}" (${m[3]}). Check the exhibitor's documents, then accept the request so they're asked for the deposit.`],
  [/^وصل طلب حجز للبوث (.*?) في «(.*?)» برقم (.*?)\. يراجعه فريق بوث هب ويتابع الدفع\.$/, m => `New request for booth ${m[1]} at "${m[2]}" (${m[3]}). The Booth Hub team reviews it and handles the payment.`],
  [/^تأكّد حجز البوث (.*?) في «(.*?)» \((.*?)\)\. استلمنا كامل المبلغ، نراك في المعرض\.(.*)$/, m => `Booth ${m[1]} at "${m[2]}" (${m[3]}) is confirmed. We received the full amount. See you at the exhibition.${tail(m[4])}`],
  [/^تأكّد حجز البوث (.*?) في «(.*?)» \((.*?)\)\. استلمنا العربون\. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً: الباقي (\S+) ريال قبل (.*?)\.(.*)$/, m => `Booth ${m[1]} at "${m[2]}" (${m[3]}) is confirmed. We received the deposit. The booth is handed over only after full payment: the remaining ${m[4]} SAR is due before ${m[5] === 'بداية المعرض' ? 'the exhibition starts' : m[5]}.${tail(m[6])}`],
  [/^راجع فريق بوث هب وثائقك وقبل طلب حجز البوث (.*?) في «(.*?)» \((.*?)\)\. ادفع العربون (\S+) ريال لتأكيد الطلب، أو ادفع المبلغ كاملاً (\S+) ريال، وارفع الإيصال من لوحتك قبل (\S+)\. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً قبل المعرض\.$/, m => `The Booth Hub team checked your documents and accepted your request for booth ${m[1]} at "${m[2]}" (${m[3]}). Pay the ${m[4]} SAR deposit to confirm it, or pay the full ${m[5]} SAR, and upload the receipt from your dashboard by ${m[6]}. The booth is handed over only after full payment before the exhibition.`],
  [/^انتهى طلب حجز البوث (.*?) في «(.*?)» \((.*?)\) لأن فريق بوث هب لم يرد عليه\.(.*)$/, m => `Your request for booth ${m[1]} at "${m[2]}" (${m[3]}) expired because the Booth Hub team didn't reply.${tail(m[4])}`],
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
  [/^قبل فريق بوث هب طلب حجز البوث (.*?) في «(.*?)» \((.*?)\)\. حوّل العربون (\S+) ريال وارفع الإيصال من لوحتك قبل (\S+) ليتأكد الحجز\.$/, m => `The Booth Hub team accepted your request for booth ${m[1]} at "${m[2]}" (${m[3]}). Transfer the ${m[4]} SAR deposit and upload the receipt from your dashboard before ${m[5]} to confirm your booking.`],
  [/^رفع العارض إيصال (العربون|كامل المبلغ|باقي المبلغ) \((\S+) ريال\) للحجز (.*?) في «(.*?)»\.$/, m => `The exhibitor uploaded a ${payKind(m[1])} receipt (${m[2]} SAR) for booking ${m[3]} at "${m[4]}".`],
  [/^لم يقبل فريق بوث هب إيصال (العربون|كامل المبلغ|باقي المبلغ) للحجز (.*?) في «(.*?)»\. السبب: (.*?) ارفع إيصالاً صحيحاً من لوحتك\.$/, m => `The Booth Hub team didn't accept the ${payKind(m[1])} receipt for booking ${m[2]} at "${m[3]}". Reason: ${m[4]} Please upload a correct receipt from your dashboard.`],
  [/^استلم فريق بوث هب كامل مبلغ الحجز (.*?) في «(.*?)»\. نراك في المعرض\.$/, m => `The Booth Hub team received the full amount for booking ${m[1]} at "${m[2]}". See you at the exhibition.`],
  [/^موعد تحويل عربون الحجز (.*?) في «(.*?)» \((\S+) ريال\) (\S+)\. حوّله وارفع الإيصال من لوحتك\.$/, m => `The ${m[3]} SAR deposit for booking ${m[1]} at "${m[2]}" is due ${m[4]}. Transfer it and upload the receipt from your dashboard.`],
  [/^آخر موعد لتحويل باقي مبلغ الحجز (.*?) في «(.*?)» \((\S+) ريال\) هو (\S+)\. حوّله وارفع الإيصال من لوحتك\.$/, m => `The remaining ${m[3]} SAR for booking ${m[1]} at "${m[2]}" is due by ${m[4]}. Transfer it and upload the receipt from your dashboard.`],
  [/^اعتمدت إدارة بوث هب جهتك، وتقدر الحين تنشر معارضك\.$/, () => 'Booth Hub approved your organization. You can now publish your exhibitions.'],
  [/^لم تُعتمد جهتك\. السبب: ([\s\S]*)$/, m => `Your organization wasn't approved. Reason: ${m[1]}`],
  [/^أُوقفت جهتك وأُخفيت معارضها\. السبب: ([\s\S]*)$/, m => `Your organization was suspended and its exhibitions hidden. Reason: ${m[1]}`],
  [/^أعادت الإدارة جهتك إلى المراجعة\.$/, () => 'The platform moved your organization back to review.'],
  [/^أُخفي «(.*?)» من الموقع\. السبب: ([\s\S]*)$/, m => `"${m[1]}" was hidden from the site. Reason: ${m[2]}`],
  [/^تقدر تعيد نشر «(.*?)» من لوحة المنظم\.$/, m => `You can publish "${m[1]}" again from your organizer dashboard.`],
  [/^راجعت الإدارة وثائق «(.*?)» ونُشر المعرض للعارضين\.$/, m => `The platform reviewed the documents for "${m[1]}", and the exhibition is now published.`],
  [/^راجعت الإدارة وثائق «(.*?)»\. تقدر تنشره من لوحة المنظم بعد إضافة البوثات\.$/, m => `The platform reviewed the documents for "${m[1]}". Add the booths, then publish it from your organizer dashboard.`],
  [/^راجعت الإدارة وثائق «(.*?)»\. السبب: ([\s\S]*)\. عدّل الوثائق من لوحة المنظم لإعادة المراجعة\.$/, m => `The platform reviewed the documents for "${m[1]}". Reason: ${m[2]}. Update the documents from your organizer dashboard to send them for review again.`],
  [/^أُضيف حسابك إلى فريق بوث هب، وتجد لوحة الإدارة بعد تسجيل الدخول\.$/, () => 'Your account was added to the Booth Hub team. The admin panel opens after you sign in.'],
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
