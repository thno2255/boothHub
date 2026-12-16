import { describe, expect, it } from 'vitest'
import { notificationText } from '@/lib/notification-text'

// Notifications are stored in Arabic by the database; the English interface translates them.
describe('notification text in English', () => {
  const cases: [string, string, string][] = [
    ['انتهى طلب الحجز', 'انتهى طلب حجز البوث L2 في «Expo» (BH-1) لأن المنظم لم يرد عليه. السبب: انتهت مهلة الرد (3 أيام)', 'expired because the organizer didn\'t reply. Reason: no reply within 3 days'],
    ['أُلغي الحجز', 'أُلغي حجز البوث S1 في «Expo» (BH-2). السبب: تغيّر التوزيع', 'Booth S1 at "Expo" was cancelled'],
    ['أُخفي المعرض مؤقتاً', 'أخفت إدارة المنصة معرض «Expo» مؤقتاً. حجزك باقٍ، وسنبلغك بأي تحديث.', 'The platform has temporarily hidden "Expo"'],
    ['طلب حجز جديد', 'وصل طلب حجز للبوث A1 في «Expo» برقم BH-3.', 'New request for booth A1 at "Expo" (BH-3).'],
    // Payments for bookings the Booth Hub team manages (migration 023)
    ['قُبل طلبك: حوّل العربون', 'قبل فريق بوث هب طلب حجز البوث B1 في «Expo» (BH-4). حوّل العربون 300.00 ريال وارفع الإيصال من لوحتك قبل 2027-01-05 ليتأكد الحجز.', 'Transfer the 300.00 SAR deposit and upload the receipt from your dashboard before 2027-01-05'],
    ['وصل إيصال دفع', 'رفع العارض إيصال باقي المبلغ (700 ريال) للحجز BH-4 في «Expo».', 'uploaded a remaining amount receipt (700 SAR) for booking BH-4'],
    ['لم يُقبل إيصال الدفع', 'لم يقبل فريق بوث هب إيصال العربون للحجز BH-4 في «Expo». السبب: المبلغ ناقص ارفع إيصالاً صحيحاً من لوحتك.', 'didn\'t accept the deposit receipt for booking BH-4 at "Expo". Reason: المبلغ ناقص'],
    ['اكتمل دفع الحجز', 'استلم فريق بوث هب كامل مبلغ الحجز BH-4 في «Expo». نراك في المعرض.', 'received the full amount for booking BH-4'],
    ['تذكير: موعد العربون', 'موعد تحويل عربون الحجز BH-4 في «Expo» (300.00 ريال) 2027-01-05. حوّله وارفع الإيصال من لوحتك.', 'The 300.00 SAR deposit for booking BH-4 at "Expo" is due 2027-01-05'],
    ['تذكير: باقي مبلغ الحجز', 'آخر موعد لتحويل باقي مبلغ الحجز BH-4 في «Expo» (700.00 ريال) هو 2027-02-22. حوّله وارفع الإيصال من لوحتك.', 'The remaining 700.00 SAR for booking BH-4 at "Expo" is due by 2027-02-22'],
    // Platform decisions sent to organizers
    ['اعتُمدت جهتك', 'اعتمدت إدارة بوث هب جهتك، وتقدر الحين تنشر معارضك.', 'You can now publish your exhibitions.'],
    ['أُوقفت جهتك', 'أُوقفت جهتك وأُخفيت معارضها. السبب: وثائق منتهية', 'suspended and its exhibitions hidden. Reason: وثائق منتهية'],
    ['اعتُمد معرضك', 'راجعت الإدارة وثائق «Expo» ونُشر المعرض للعارضين.', 'and the exhibition is now published.'],
    ['اعتُمد معرضك', 'راجعت الإدارة وثائق «Expo». تقدر تنشره من لوحة المنظم بعد إضافة البوثات.', 'Add the booths, then publish it'],
    ['لم يُعتمد معرضك', 'راجعت الإدارة وثائق «Expo». السبب: الترخيص منتهي. عدّل الوثائق من لوحة المنظم لإعادة المراجعة.', 'Reason: الترخيص منتهي. Update the documents'],
    ['أخفت الإدارة معرضك', 'أُخفي «Expo» من الموقع. السبب: محتوى مخالف', '"Expo" was hidden from the site. Reason: محتوى مخالف'],
    ['رُفع الإخفاء عن معرضك', 'تقدر تعيد نشر «Expo» من لوحة المنظم.', 'You can publish "Expo" again'],
    ['انضممت إلى فريق بوث هب', 'أُضيف حسابك إلى فريق بوث هب، وتجد لوحة الإدارة بعد تسجيل الدخول.', 'added to the Booth Hub team'],
  ]
  it.each(cases)('%s', (title, message, expected) => {
    const out = notificationText('en', title, message)
    expect(out.message).toContain(expected)
    expect(out.title).not.toMatch(/[؀-ۿ]/)
  })
  it('leaves Arabic as it is', () => {
    expect(notificationText('ar', 'أُلغي الحجز', 'نص')).toEqual({ title: 'أُلغي الحجز', message: 'نص' })
  })

  describe('exhibitions the Booth Hub team manages', () => {
    const en = (title: string, message: string) => notificationText('en', title, message)
    it('translates the new request, acceptance and confirmation messages', () => {
      expect(en('تم استلام طلب الحجز', 'وصل طلبك لحجز البوث A1، ويراجع فريق بوث هب وثائقك الحين. بعد القبول يصلك مبلغ العربون لتأكيد الحجز.').message)
        .toBe("Your request for booth A1 is in. The Booth Hub team is reviewing your documents. Once accepted, you'll get the deposit amount to confirm the booking.")
      expect(en('طلب حجز جديد', 'وصل طلب حجز للبوث A1 في «معرض» برقم BH-1. راجع وثائق العارض ثم اقبل الطلب ليصله طلب العربون.').message)
        .toContain("Check the exhibitor's documents")
      expect(en('طلب حجز جديد', 'وصل طلب حجز للبوث A1 في «معرض» برقم BH-1. يراجعه فريق بوث هب ويتابع الدفع.').message)
        .toBe('New request for booth A1 at "معرض" (BH-1). The Booth Hub team reviews it and handles the payment.')
      expect(en('قُبل طلبك: حوّل العربون', 'راجع فريق بوث هب وثائقك وقبل طلب حجز البوث A1 في «معرض» (BH-1). ادفع العربون 300 ريال لتأكيد الطلب، أو ادفع المبلغ كاملاً 1000 ريال، وارفع الإيصال من لوحتك قبل 2026-12-20. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً قبل المعرض.').message)
        .toBe('The Booth Hub team checked your documents and accepted your request for booth A1 at "معرض" (BH-1). Pay the 300 SAR deposit to confirm it, or pay the full 1000 SAR, and upload the receipt from your dashboard by 2026-12-20. The booth is handed over only after full payment before the exhibition.')
      expect(en('تأكّد حجزك', 'تأكّد حجز البوث A1 في «معرض» (BH-1). استلمنا العربون. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً: الباقي 700 ريال قبل 2027-01-01.').message)
        .toBe('Booth A1 at "معرض" (BH-1) is confirmed. We received the deposit. The booth is handed over only after full payment: the remaining 700 SAR is due before 2027-01-01.')
      expect(en('تأكّد حجزك', 'تأكّد حجز البوث A1 في «معرض» (BH-1). استلمنا كامل المبلغ، نراك في المعرض.').message)
        .toBe('Booth A1 at "معرض" (BH-1) is confirmed. We received the full amount. See you at the exhibition.')
      expect(en('وصل إيصال دفع', 'رفع العارض إيصال كامل المبلغ (1000 ريال) للحجز BH-1 في «معرض».').message)
        .toBe('The exhibitor uploaded a full payment receipt (1000 SAR) for booking BH-1 at "معرض".')
    })
  })
})
