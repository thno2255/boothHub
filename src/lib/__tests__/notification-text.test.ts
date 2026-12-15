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
  ]
  it.each(cases)('%s', (title, message, expected) => {
    const out = notificationText('en', title, message)
    expect(out.message).toContain(expected)
    expect(out.title).not.toMatch(/[؀-ۿ]/)
  })
  it('leaves Arabic as it is', () => {
    expect(notificationText('ar', 'أُلغي الحجز', 'نص')).toEqual({ title: 'أُلغي الحجز', message: 'نص' })
  })
})
