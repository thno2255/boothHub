import { describe, expect, it } from 'vitest'
import { buildXlsx, columnName, crc32, xmlText } from '@/lib/xlsx'
import { bookingSheet, type ExportBooking } from '@/lib/booking-export'

const dec = new TextDecoder()

describe('Excel writer', () => {
  it('computes the zip checksum and column names', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    expect([columnName(0), columnName(25), columnName(26), columnName(27)]).toEqual(['A', 'Z', 'AA', 'AB'])
  })
  it('escapes text so a value can never break the sheet', () => {
    expect(xmlText('a<b>&"c"\u0001')).toBe('a&lt;b&gt;&amp;&quot;c&quot;')
  })
  it('builds a zip with the workbook parts, text kept as text', () => {
    const file = buildXlsx({ sheetName: 'الحجوزات', header: ['الجوال', 'المبلغ'], rows: [['0533', 4500]], rtl: true })
    expect(dec.decode(file.slice(0, 2))).toBe('PK')
    const text = dec.decode(file)
    for (const part of ['[Content_Types].xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/styles.xml']) expect(text).toContain(part)
    expect(text).toContain('rightToLeft="1"')
    expect(text).toContain('<t xml:space="preserve">0533</t>')
    expect(text).toContain('<v>4500</v>')
  })
})

const row = (over: Partial<ExportBooking>): ExportBooking => ({
  booking_reference: 'BH-1', status: 'confirmed', payment_stage: 'deposit_paid', total_amount: 1000, amount_paid: 300,
  deposit_amount: 300, balance_due_date: '2027-01-01', created_at: '2026-12-01T10:00:00Z', organization_name: 'شركة',
  contact_name: 'أحمد', contact_phone: '0500000000', exhibitor_doc_type: 'freelance',
  exhibitions: { title: 'معرض', booking_management: 'platform' }, booths: { booth_number: 'A2' },
  profiles: { full_name: 'أحمد', email: 'a@x.test' }, ...over,
})

describe('booker table', () => {
  it('gives the team the email and payment columns, one row per booking reference', () => {
    const { header, cells } = bookingSheet([row({})], 'en', true)
    expect(header).toContain('Email')
    const get = (name: string) => cells[0][header.indexOf(name)]
    expect(get('Reference')).toBe('BH-1')
    expect(get('Email')).toBe('a@x.test')
    expect(get('Payment status')).toBe('Deposit paid')
    expect(get('Remaining (SAR)')).toBe(700)
    expect(get('Managed by')).toBe('Booth Hub team')
  })
  it('leaves the email out for organizers', () => {
    const { header, cells } = bookingSheet([row({})], 'ar', false)
    expect(header).not.toContain('البريد')
    expect(cells[0]).not.toContain('a@x.test')
  })
  it('sorts by exhibition, then booth number', () => {
    const { cells } = bookingSheet([
      row({ booking_reference: 'R10', booths: { booth_number: 'A10' } }),
      row({ booking_reference: 'R2', booths: { booth_number: 'A2' } }),
    ], 'en', true)
    expect(cells.map(c => c[0])).toEqual(['R2', 'R10'])
  })
})

describe('available booths on exhibition cards', () => {
  it('leaves out booths that are closed, requested or booked', async () => {
    const { countAvailableBooths } = await import('@/lib/public-data')
    const booths = [
      { id: 'a', operational_status: 'operational' },
      { id: 'b', operational_status: 'operational' },
      { id: 'c', operational_status: 'maintenance' },
      { id: 'd', operational_status: 'operational' },
    ]
    expect(countAvailableBooths(booths, new Set(['b']))).toBe(2)
    expect(countAvailableBooths(null, new Set())).toBe(0)
  })
})

describe('Saudi IBAN check', () => {
  it('accepts a valid IBAN and rejects a mistyped digit', async () => {
    const { isValidSaudiIban } = await import('@/lib/iban')
    expect(isValidSaudiIban('SA03 8000 0000 6080 1016 7519')).toBe(true)
    expect(isValidSaudiIban('SA03 8000 0000 6080 1016 7518')).toBe(false)
    expect(isValidSaudiIban('SA0380000000608010167519 1')).toBe(false)
    expect(isValidSaudiIban('GB82WEST12345698765432')).toBe(false)
  })
})

describe('visitor IP for rate limits', () => {
  it('takes the address Vercel sets and rejects anything that isn’t an IP', async () => {
    const { clientIpFrom } = await import('@/lib/client-ip')
    const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null })
    expect(clientIpFrom(h({ 'x-real-ip': '94.97.1.2' }))).toBe('94.97.1.2')
    expect(clientIpFrom(h({ 'x-vercel-forwarded-for': '2a02:cb80::1, 10.0.0.1' }))).toBe('2a02:cb80::1')
    expect(clientIpFrom(h({ 'x-real-ip': '1.2.3.4\r\nX-Evil: 1' }))).toBe(null)
    expect(clientIpFrom(h({}))).toBe(null)
  })
})

import { profileFromRow } from '@/lib/organization-profile'

describe('organization profile (migration 028)', () => {
  const full = { name: 'Org', phone: '+966551234567', bank_name: 'Bank', bank_account_name: 'Org Co', iban: 'SA0380000000608010167519', approval_status: 'approved' }
  it('is complete with phone and bank account', () => {
    expect(profileFromRow(full)?.complete).toBe(true)
    expect(profileFromRow(full)?.approved).toBe(true)
  })
  it('is incomplete without the IBAN or phone', () => {
    expect(profileFromRow({ ...full, iban: null })?.complete).toBe(false)
    expect(profileFromRow({ ...full, phone: ' ' })?.complete).toBe(false)
  })
  it('is null without an organization', () => {
    expect(profileFromRow(null)).toBeNull()
  })
})
