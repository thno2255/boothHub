import { describe, expect, it } from 'vitest'
import { notificationText } from '@/lib/notification-text'

// Notifications are stored in Arabic by the database; the English interface translates them.
describe('notification text in English', () => {
  const cases: [string, string, string][] = [
    ['انتهى طلب الحجز', 'انتهى طلب حجز البوث L2 في «Expo» (BH-1) لأن المنظم لم يرد عليه. السبب: انتهت مهلة الرد (3 أيام)', 'expired because the organizer didn\'t reply. Reason: no reply within 3 days'],
    ['أُلغي الحجز', 'أُلغي حجز البوث S1 في «Expo» (BH-2). السبب: تغيّر التوزيع', 'Booth S1 at "Expo" was cancelled'],
    ['أُخفي المعرض مؤقتاً', 'أخفت إدارة المنصة معرض «Expo» مؤقتاً. حجزك باقٍ، وسنبلغك بأي تحديث.', 'The platform has temporarily hidden "Expo"'],
    ['طلب حجز جديد', 'وصل طلب حجز للبوث A1 في «Expo» برقم BH-3.', 'New request for booth A1 at "Expo" (BH-3).'],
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
