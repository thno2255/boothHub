import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getLang } from '@/lib/lang-server'
import { bookingSheet, type ExportBooking } from '@/lib/booking-export'
import { buildXlsx } from '@/lib/xlsx'
import { getAdminAccess } from '@/lib/admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLUMNS =
  'booking_reference, status, payment_stage, total_amount, amount_paid, deposit_amount, balance_due_date, created_at, ' +
  'organization_name, contact_name, contact_phone, exhibitor_doc_type, exhibitions(title, booking_management), booths(booth_number)'

/**
 * Excel file of bookers for the Booth Hub team (every booking, with emails) or an organizer
 * (bookings of their own exhibitions). Row-level security decides which rows each person gets;
 * ?exhibition=<id> narrows it to one exhibition.
 */
export async function GET(req: NextRequest) {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'sign in' }, { status: 401 })

  const exhibition = req.nextUrl.searchParams.get('exhibition')
  if (exhibition && !UUID.test(exhibition)) return NextResponse.json({ error: 'bad exhibition' }, { status: 400 })

  const { data: isStaff } = await supabase.rpc('is_platform_admin')
  const staff = isStaff === true
  // Emails only for staff who handle bookings; other staff get the same columns as organizers
  const withEmail = staff && (await getAdminAccess(supabase)).can.bookings

  let query = supabase
    .from('bookings')
    .select(withEmail ? `${COLUMNS}, profiles(full_name, email)` : COLUMNS)
    .order('created_at', { ascending: true })
    .limit(5000)
  if (exhibition) query = query.eq('exhibition_id', exhibition)
  // An organizer reads their exhibitions' bookings, and also their own bookings as an exhibitor elsewhere: leave those out
  if (!staff) query = query.neq('exhibitor_id', user.id)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: 'export failed' }, { status: 500 })

  const rows = (data || []) as unknown as ExportBooking[]
  const { header, cells } = bookingSheet(rows, lang, withEmail)
  const file = buildXlsx({ sheetName: lang === 'en' ? 'Bookings' : 'الحجوزات', header, rows: cells, rtl: lang !== 'en' })

  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
  const name = `booth-hub-bookings-${day}.xlsx`
  return new NextResponse(file as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
