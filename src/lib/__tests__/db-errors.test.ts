import { describe, expect, it } from 'vitest'
import { dbErrorText } from '@/lib/db-errors'

describe('database errors for English readers', () => {
  it('translates known messages', () => {
    expect(dbErrorText('المعرض غير موجود', 'en', 'x')).toBe('Exhibition not found.')
    expect(dbErrorText('not allowed: ليست لديك صلاحية لهذا الإجراء', 'en', 'x')).toContain('permission')
    expect(dbErrorText('لا يمكن تغيير حالة هذا الحجز من «confirmed» إلى «pending»', 'en', 'x')).toBe('This booking can’t move from “confirmed” to “pending”.')
    expect(dbErrorText('الترخيص ينتهي قبل نهاية المعرض. ارفع ترخيصاً سارياً حتى 2027-03-01', 'en', 'x')).toContain('valid until 2027-03-01')
  })
  it('never shows unknown Arabic in English', () => {
    expect(dbErrorText('رسالة جديدة ما لها ترجمة', 'en', 'Fallback.')).toBe('Fallback.')
  })
  it('keeps English and Arabic messages as they are', () => {
    expect(dbErrorText('duplicate key value', 'en', 'x')).toBe('duplicate key value')
    expect(dbErrorText('المعرض غير موجود', 'ar', 'x')).toBe('المعرض غير موجود')
  })
})

describe('error codes', () => {
  it('explains a blocked confirmation in both languages', async () => {
    const { dbErrorText } = await import('@/lib/db-errors')
    expect(dbErrorText('PAYMENT: confirm after the deposit', 'ar', 'x')).toContain('بعد قبول إيصال العربون')
    expect(dbErrorText('PAYMENT: confirm after the deposit', 'en', 'x')).toContain('deposit or full-payment receipt is accepted')
  })
})
