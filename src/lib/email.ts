import { SITE_URL } from '@/lib/site-url'
import { createAdminClient } from '@/lib/supabase/server'

/**
 * Transactional email through the Resend HTTP API.
 * Needs RESEND_API_KEY in the server environment; without it emails are skipped (logged), so the
 * in-app notifications keep working on their own. Sending never throws into the calling action.
 */

const FROM = process.env.EMAIL_FROM || 'بوث هب <noreply@boothhub-sa.com>'

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

type English = { subject?: string; heading: string; lines: string[]; cta?: string }
type Mail = { to: string | string[]; subject: string; heading: string; lines: string[]; cta?: { label: string; path: string }; replyTo?: string; en?: English }

/** English link: public pages under /en; dashboards keep their path and switch language with ?lang=en. */
function enPath(path: string) {
  const [base, query] = path.split('?')
  // Sign-in links: the confirm route reads ?lang=en and sends the person to the English pages
  if (/^\/auth\//.test(base)) return `${base}?${query ? `${query}&` : ''}lang=en`
  if (/^\/(dashboard|admin)(\/|$)/.test(base)) return `${base}?${query ? `${query}&` : ''}lang=en`
  return `${base === '/' ? '/en' : `/en${base}`}${query ? `?${query}` : ''}`
}

function block(dir: 'rtl' | 'ltr', heading: string, lines: string[], cta?: { label: string; href: string }) {
  const align = dir === 'rtl' ? 'right' : 'left'
  const body = lines.map(l => `<p style="margin:0 0 12px;color:#334155;font-size:15px;line-height:1.9">${esc(l)}</p>`).join('')
  const button = cta
    ? `<p style="margin:20px 0 4px"><a href="${cta.href}" style="display:inline-block;background:#0868E9;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:12px;font-size:15px">${esc(cta.label)}</a></p>`
    : ''
  return `<div dir="${dir}" lang="${dir === 'rtl' ? 'ar' : 'en'}" style="text-align:${align}">
    <h1 style="margin:0 0 14px;font-size:20px;color:#102E70">${esc(heading)}</h1>
    ${body}${button}
  </div>`
}

function render({ heading, lines, cta, en }: Mail) {
  const ar = block('rtl', heading, lines, cta && { label: cta.label, href: `${SITE_URL}${cta.path}` })
  const english = en
    ? `<hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0">${block('ltr', en.heading, en.lines, cta && en.cta ? { label: en.cta, href: `${SITE_URL}${enPath(cta.path)}` } : undefined)}`
    : ''
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#F4F8FE">
<div style="font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif;padding:28px 14px">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:18px;padding:28px">
    <p style="margin:0 0 18px;font-size:18px;font-weight:bold;color:#0868E9;text-align:right">بوث هب <span style="color:#94A3B8;font-weight:normal;font-size:14px">· Booth Hub</span></p>
    ${ar}${english}
  </div>
  <p style="max-width:520px;margin:14px auto 0;color:#94A3B8;font-size:12px;text-align:center">وصلتك هذه الرسالة لأن لديك حساباً في بوث هب · You received this email because you have a Booth Hub account · <a href="${SITE_URL}" style="color:#94A3B8">boothhub-sa.com</a></p>
</div></body></html>`
}

export async function sendEmail(mail: Mail): Promise<boolean> {
  const to = (Array.isArray(mail.to) ? mail.to : [mail.to]).filter(Boolean)
  if (!to.length) return false
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.warn(`[email] RESEND_API_KEY is not set; skipped «${mail.subject}» to ${to.length} recipient(s)`)
    return false
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to,
        subject: mail.en?.subject ? `${mail.subject} | ${mail.en.subject}` : mail.subject,
        html: render(mail),
        text: [
          mail.heading, ...mail.lines, mail.cta ? `${mail.cta.label}: ${SITE_URL}${mail.cta.path}` : '',
          ...(mail.en ? ['———', mail.en.heading, ...mail.en.lines, mail.cta && mail.en.cta ? `${mail.en.cta}: ${SITE_URL}${enPath(mail.cta.path)}` : ''] : []),
        ].filter(Boolean).join('\n\n'),
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) console.error('[email] Resend error', res.status, await res.text().catch(() => ''))
    return res.ok
  } catch (err) {
    console.error('[email] send failed', err)
    return false
  }
}

// ── Recipients (service role: profile emails are private to their owners) ──────

export async function adminEmails(): Promise<string[]> {
  const admin = createAdminClient()
  if (!admin) return []
  const { data } = await admin.rpc('platform_admin_emails')
  return ((data as string[] | null) || []).filter(Boolean)
}

export async function organizationEmails(organizationId: string): Promise<string[]> {
  const admin = createAdminClient()
  if (!admin || !organizationId) return []
  const { data } = await admin
    .from('organization_members')
    .select('role, profiles(email)')
    .eq('organization_id', organizationId)
  type Row = { role: string; profiles: { email: string | null } | { email: string | null }[] | null }
  return ((data || []) as unknown as Row[])
    .filter(r => ['owner', 'admin'].includes(r.role))
    .map(r => (Array.isArray(r.profiles) ? r.profiles[0]?.email : r.profiles?.email) || '')
    .filter(Boolean)
}

export async function userEmail(userId: string): Promise<string | null> {
  const admin = createAdminClient()
  if (!admin || !userId) return null
  const { data } = await admin.from('profiles').select('email').eq('id', userId).maybeSingle()
  return data?.email || null
}

/** Booking with what every booking email needs. */
export async function bookingContext(bookingId: string) {
  const admin = createAdminClient()
  if (!admin) return null
  const { data } = await admin
    .from('bookings')
    .select('id, booking_reference, status, decision_note, exhibitor_id, total_amount, exhibitions(id, title, organization_id, booking_management, organizations(name, phone, contact_email)), booths(booth_number)')
    .eq('id', bookingId)
    .maybeSingle()
  if (!data) return null
  type Org = { name: string | null; phone: string | null; contact_email: string | null }
  type Ex = { id: string; title: string; organization_id: string; booking_management: string; organizations: Org | Org[] | null }
  const ex = (Array.isArray(data.exhibitions) ? data.exhibitions[0] : data.exhibitions) as Ex | null
  const booth = (Array.isArray(data.booths) ? data.booths[0] : data.booths) as { booth_number: string } | null
  if (!ex) return null
  return {
    ref: data.booking_reference as string,
    status: data.status as string,
    note: (data.decision_note as string | null) || null,
    exhibitorId: data.exhibitor_id as string,
    amount: Number(data.total_amount) || 0,
    booth: booth?.booth_number || '',
    exhibitionId: ex.id,
    exhibitionTitle: ex.title,
    organizationId: ex.organization_id,
    managedByPlatform: ex.booking_management === 'platform',
    organizer: (Array.isArray(ex.organizations) ? ex.organizations[0] : ex.organizations) || null,
  }
}

/** Emails for one booking event. Call without awaiting the result in the UI path. */
export async function emailBookingEvent(bookingId: string, event: 'created' | 'decided' | 'cancelled_by_exhibitor') {
  const b = await bookingContext(bookingId)
  if (!b) return
  const where = `البوث ${b.booth} في «${b.exhibitionTitle}» (رقم الطلب ${b.ref})`
  const whereEn = `booth ${b.booth} at "${b.exhibitionTitle}" (request ${b.ref})`
  const handlers = b.managedByPlatform ? await adminEmails() : await organizationEmails(b.organizationId)
  const exhibitor = await userEmail(b.exhibitorId)

  if (event === 'created') {
    await Promise.all([
      exhibitor && sendEmail({
        to: exhibitor, subject: `وصل طلب حجزك ${b.ref}`, heading: 'وصل طلب حجزك',
        lines: [`استلمنا طلب حجز ${where}.`, b.managedByPlatform ? 'يراجع فريق بوث هب وثائقك، وبعد القبول يصلك مبلغ العربون لتأكيد الحجز، أو تدفع المبلغ كاملاً مرة وحدة.' : 'يراجع المنظم الطلب، ويصلك بريد بقراره.'],
        cta: { label: 'تابع طلبك', path: '/dashboard/exhibitor' },
        en: {
          subject: `Booking request ${b.ref} received`, heading: 'We received your booking request',
          lines: [`Your request for ${whereEn} is in.`, b.managedByPlatform ? 'The Booth Hub team will review your documents. Once accepted, you will get the deposit amount to confirm the booking, or you can pay the full amount at once.' : 'The organizer will review it, and you will get an email with their decision.'],
          cta: 'Track your request',
        },
      }),
      sendEmail({
        to: handlers, subject: `طلب حجز جديد: ${b.exhibitionTitle}`, heading: 'طلب حجز جديد',
        lines: [`وصل طلب حجز ${where}.`, b.managedByPlatform ? 'راجع وثائق العارض، ثم اقبل الطلب ليصله طلب العربون.' : 'افتح الطلب لمراجعة وثيقة العارض والرد عليه.'],
        cta: { label: 'راجع الطلب', path: b.managedByPlatform ? '/admin/bookings?status=pending' : '/dashboard/organizer' },
        en: {
          subject: 'New booking request', heading: 'New booking request',
          lines: [`A new request came in for ${whereEn}.`, b.managedByPlatform ? "Check the exhibitor's documents, then accept the request so they're asked for the deposit." : "Open it to check the exhibitor's document and reply."],
          cta: 'Review the request',
        },
      }),
    ])
  } else if (event === 'decided' && exhibitor) {
    const t = b.status === 'confirmed' ? 'تأكّد حجزك' : b.status === 'rejected' ? 'لم يُقبل طلب الحجز' : 'أُلغي حجزك'
    const tEn = b.status === 'confirmed' ? 'Your booking is confirmed' : b.status === 'rejected' ? 'Your booking request was not accepted' : 'Your booking was cancelled'
    // After confirmation: who to contact for payment and setup (payment isn't taken on the platform)
    const o = b.organizer
    const reach = [o?.phone?.trim(), o?.contact_email?.trim()].filter(Boolean).join(' · ')
    const nextStepAr = b.managedByPlatform
      ? 'الخطوة التالية: يتواصل معك فريق بوث هب لترتيب الدفع وتجهيز البوث.'
      : `الخطوة التالية: تواصل مع المنظم${o?.name ? ` (${o.name})` : ''} لترتيب الدفع وتجهيز البوث${reach ? `: ${reach}` : ''}، واذكر رقم الحجز ${b.ref}.`
    const nextStepEn = b.managedByPlatform
      ? 'Next step: the Booth Hub team will contact you to arrange payment and booth setup.'
      : `Next step: contact the organizer${o?.name ? ` (${o.name})` : ''} to arrange payment and booth setup${reach ? `: ${reach}` : ''}, quoting booking ${b.ref}.`
    await sendEmail({
      to: exhibitor, subject: `${t}: ${b.exhibitionTitle}`, heading: t,
      lines: [
        b.status === 'confirmed' ? `تأكّد حجز ${where}.` : b.status === 'rejected' ? `لم يُقبل طلب حجز ${where}.` : `أُلغي حجز ${where}.`,
        ...(b.note ? [`السبب: ${b.note}`] : []),
        ...(b.status === 'confirmed' ? [nextStepAr, 'يمكنك معرفة موقع بوثك في القاعة من لوحتك.'] : []),
      ],
      cta: { label: 'افتح لوحتك', path: '/dashboard/exhibitor' },
      en: {
        subject: tEn, heading: tEn,
        lines: [
          b.status === 'confirmed' ? `Your booking for ${whereEn} is confirmed.` : b.status === 'rejected' ? `Your request for ${whereEn} was not accepted.` : `Your booking for ${whereEn} was cancelled.`,
          ...(b.note ? [`Reason: ${b.note}`] : []),
          ...(b.status === 'confirmed' ? [nextStepEn, 'You can find your booth in the hall from your dashboard.'] : []),
        ],
        cta: 'Open your dashboard',
      },
    })
  } else if (event === 'cancelled_by_exhibitor') {
    await sendEmail({
      to: handlers, subject: `ألغى العارض طلبه: ${b.exhibitionTitle}`, heading: 'ألغى العارض طلبه',
      lines: [`ألغى العارض حجز ${where}، وأصبح البوث متاحاً من جديد.`],
      cta: { label: 'افتح الحجوزات', path: b.managedByPlatform ? '/admin/bookings' : '/dashboard/organizer' },
      en: {
        subject: 'Exhibitor cancelled a booking', heading: 'The exhibitor cancelled their booking',
        lines: [`The exhibitor cancelled ${whereEn}. The booth is available again.`],
        cta: 'Open bookings',
      },
    })
  }
}

// ── Payments for bookings the Booth Hub team manages ──────────────────────────

const riyadhDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(iso)) : ''

/** Emails for the deposit/balance flow. Call without awaiting the result in the UI path. */
export async function emailPaymentEvent(
  bookingId: string,
  event: 'accepted' | 'receipt_submitted' | 'payment_verified' | 'payment_rejected',
  note?: string | null
) {
  const b = await bookingContext(bookingId)
  const admin = createAdminClient()
  if (!b || !admin) return
  const { data: row } = await admin
    .from('bookings')
    .select('payment_stage, deposit_amount, deposit_due_at, balance_due_date, amount_paid')
    .eq('id', bookingId)
    .maybeSingle()
  if (!row) return
  const where = `البوث ${b.booth} في «${b.exhibitionTitle}» (رقم الطلب ${b.ref})`
  const whereEn = `booth ${b.booth} at "${b.exhibitionTitle}" (request ${b.ref})`
  const remaining = Math.max(b.amount - (Number(row.amount_paid) || 0), 0)
  // In exhibitions the organizer manages, the money goes to the organizer, who checks the receipts (migration 028)
  const team = b.managedByPlatform
  const received = team ? 'استلمنا' : 'استلم المنظم'
  const receivedEn = team ? 'We received' : 'The organizer received'

  if (event === 'receipt_submitted' && !team) {
    await sendEmail({
      to: await organizationEmails(b.organizationId), subject: `إيصال دفع جديد: ${b.ref}`, heading: 'وصل إيصال دفع',
      lines: [`رفع العارض إيصال تحويل للحجز ${where}.`, 'تأكد أن المبلغ وصل حسابك، ثم اقبل الإيصال أو ارفضه مع ذكر السبب من تفاصيل الحجز في لوحتك.'],
      cta: { label: 'راجع الإيصال', path: '/dashboard/organizer?tab=bookings' },
      en: { subject: `New payment receipt: ${b.ref}`, heading: 'A payment receipt came in', lines: [`The exhibitor uploaded a transfer receipt for ${whereEn}.`, 'Check the money reached your account, then accept or reject the receipt with a reason from the booking details in your dashboard.'], cta: 'Review the receipt' },
    })
    return
  }

  if (event === 'receipt_submitted') {
    await sendEmail({
      to: await adminEmails(), subject: `إيصال دفع جديد: ${b.ref}`, heading: 'وصل إيصال دفع',
      lines: [`رفع العارض إيصال تحويل للحجز ${where}.`, 'راجع الإيصال وقارنه بكشف الحساب، ثم اقبله أو ارفضه مع ذكر السبب.'],
      cta: { label: 'راجع الإيصال', path: '/admin/bookings?status=payments' },
      en: { subject: `New payment receipt: ${b.ref}`, heading: 'A payment receipt came in', lines: [`The exhibitor uploaded a transfer receipt for ${whereEn}.`, 'Check it against the bank statement, then accept or reject it with a reason.'], cta: 'Review the receipt' },
    })
    return
  }

  const exhibitor = await userEmail(b.exhibitorId)
  if (!exhibitor) return

  if (event === 'accepted') {
    const { data: bank } = await admin.from('platform_bank_account').select('bank_name, account_name, iban').maybeSingle()
    const deposit = Number(row.deposit_amount) || 0
    const due = riyadhDate(row.deposit_due_at as string | null)
    const bankLines = bank ? [`البنك: ${bank.bank_name}`, `اسم الحساب: ${bank.account_name}`, `الآيبان: ${bank.iban}`] : ['تجد بيانات الحساب البنكي في لوحتك.']
    const bankLinesEn = bank ? [`Bank: ${bank.bank_name}`, `Account name: ${bank.account_name}`, `IBAN: ${bank.iban}`] : ['You will find the bank details in your dashboard.']
    await sendEmail({
      to: exhibitor, subject: `قُبل طلبك: حوّل العربون ${b.ref}`, heading: 'قُبل طلب حجزك',
      lines: [
        `راجع فريق بوث هب وثائقك وقبل طلب حجز ${where}، والبوث محجوز لك حتى ${due}.`,
        `ادفع العربون ${deposit} ريال لتأكيد الطلب، أو ادفع المبلغ كاملاً ${b.amount} ريال مرة وحدة، واكتب رقم الطلب ${b.ref} في وصف التحويل:`,
        ...bankLines,
        'بعد التحويل ارفع الإيصال من لوحتك واختر هل دفعت العربون أو المبلغ كاملاً، ويتأكد الحجز بعد ما نتحقق منه.',
        `لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً قبل المعرض${row.balance_due_date ? ` (آخر موعد ${row.balance_due_date})` : ''}.`,
      ],
      cta: { label: 'ارفع الإيصال', path: '/dashboard/exhibitor' },
      en: {
        subject: `Request accepted: transfer the deposit for ${b.ref}`, heading: 'Your booking request was accepted',
        lines: [
          `The Booth Hub team checked your documents and accepted your request for ${whereEn}. The booth is held for you until ${due}.`,
          `Pay the ${deposit} SAR deposit to confirm it, or pay the full ${b.amount} SAR at once, and put ${b.ref} in the transfer description:`,
          ...bankLinesEn,
          'After the transfer, upload the receipt from your dashboard and say whether you paid the deposit or the full amount. Your booking is confirmed once we check it.',
          `The booth is handed over only after the full amount is paid before the exhibition${row.balance_due_date ? ` (due by ${row.balance_due_date})` : ''}.`,
        ],
        cta: 'Upload the receipt',
      },
    })
  } else if (event === 'payment_verified') {
    const full = row.payment_stage === 'paid_in_full'
    await sendEmail({
      to: exhibitor,
      subject: full ? `اكتمل دفع حجزك ${b.ref}` : `تأكّد حجزك: ${b.exhibitionTitle}`,
      heading: full ? 'اكتمل دفع الحجز' : 'وصل العربون وتأكّد حجزك',
      lines: full
        ? [`${received} كامل مبلغ حجز ${where}. نراك في المعرض.`, 'يمكنك معرفة موقع بوثك في القاعة من لوحتك.']
        : [`${received} العربون وتأكّد حجز ${where}.`, `لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً: الباقي ${remaining} ريال، حوّله وارفع إيصاله قبل ${row.balance_due_date || 'بداية المعرض'}.`],
      cta: { label: 'افتح لوحتك', path: '/dashboard/exhibitor' },
      en: {
        subject: full ? `Booking ${b.ref} is paid in full` : 'Your booking is confirmed',
        heading: full ? 'Your booking is paid in full' : 'Deposit received, booking confirmed',
        lines: full
          ? [`${receivedEn} the full amount for ${whereEn}. See you at the exhibition.`, 'You can find your booth in the hall from your dashboard.']
          : [`${receivedEn} the deposit and confirmed ${whereEn}.`, `The booth is handed over only after full payment: transfer the remaining ${remaining} SAR and upload the receipt before ${row.balance_due_date || 'the exhibition starts'}.`],
        cta: 'Open your dashboard',
      },
    })
  } else if (event === 'payment_rejected') {
    await sendEmail({
      to: exhibitor, subject: `لم يُقبل إيصال الدفع ${b.ref}`, heading: 'لم يُقبل إيصال الدفع',
      lines: [`راجع ${team ? 'فريق بوث هب' : 'المنظم'} إيصال حجز ${where} ولم يقبله.`, ...(note ? [`السبب: ${note}`] : []), team || row.payment_stage !== 'awaiting_deposit' ? 'ارفع إيصالاً صحيحاً من لوحتك، أو تواصل معنا إن كان عندك سؤال.' : 'ارفع إيصالاً صحيحاً من لوحتك خلال 3 أيام وإلا ينتهي الطلب.'],
      cta: { label: 'ارفع الإيصال', path: '/dashboard/exhibitor' },
      en: { subject: `Payment receipt not accepted: ${b.ref}`, heading: 'Your payment receipt was not accepted', lines: [`${team ? 'The Booth Hub team' : 'The organizer'} checked the receipt for ${whereEn} and could not accept it.`, ...(note ? [`Reason: ${note}`] : []), team || row.payment_stage !== 'awaiting_deposit' ? 'Upload a correct receipt from your dashboard, or contact us if you have a question.' : 'Upload a correct receipt from your dashboard within 3 days, or the request ends.'], cta: 'Upload the receipt' },
    })
  }
}

// ── Exhibitions and organizations ─────────────────────────────────────────────

async function exhibitionRow(exhibitionId: string) {
  const admin = createAdminClient()
  if (!admin) return null
  const { data } = await admin.from('exhibitions').select('id, title, organization_id, review_note, admin_hidden_reason, status').eq('id', exhibitionId).maybeSingle()
  return data as { id: string; title: string; organization_id: string; review_note: string | null; admin_hidden_reason: string | null; status: string } | null
}

export async function emailExhibitionSubmitted(exhibitionId: string, resubmitted = false) {
  const ex = await exhibitionRow(exhibitionId)
  if (!ex) return
  await sendEmail({
    to: await adminEmails(), subject: `معرض بانتظار المراجعة: ${ex.title}`, heading: resubmitted ? 'وثائق معرض محدّثة' : 'معرض جديد بانتظار المراجعة',
    lines: [`${resubmitted ? 'حدّث المنظم وثائق' : 'أرسل منظم وثائق'} «${ex.title}».`, 'راجع السجل التجاري والترخيص وإثبات الموقع، ثم اعتمد المعرض أو اكتب سبب الرفض.'],
    cta: { label: 'راجع المعرض', path: `/admin/exhibitions/${ex.id}` },
    en: {
      subject: 'Exhibition awaiting review', heading: resubmitted ? 'Updated exhibition documents' : 'New exhibition awaiting review',
      lines: [`${resubmitted ? 'The organizer updated the documents for' : 'An organizer sent the documents for'} "${ex.title}".`, 'Check the commercial registration, license and venue proof, then approve the exhibition or write the reason for rejecting it.'],
      cta: 'Review the exhibition',
    },
  })
}

export async function emailExhibitionReviewed(exhibitionId: string, approved: boolean, published: boolean) {
  const ex = await exhibitionRow(exhibitionId)
  if (!ex) return
  await sendEmail({
    to: await organizationEmails(ex.organization_id),
    subject: approved ? `اعتُمد معرضك: ${ex.title}` : `لم يُعتمد معرضك: ${ex.title}`,
    heading: approved ? 'اعتُمد معرضك' : 'لم يُعتمد معرضك',
    lines: approved
      ? [`راجعت إدارة بوث هب وثائق «${ex.title}».`, published ? 'المعرض منشور الآن، ويستطيع العارضون الحجز.' : 'أضف البوثات من لوحتك، ثم انشر المعرض.']
      : [`راجعت إدارة بوث هب وثائق «${ex.title}».`, `السبب: ${ex.review_note || '—'}`, 'عدّل الوثائق من لوحتك ليعود المعرض إلى المراجعة.'],
    cta: { label: 'افتح لوحة المنظم', path: '/dashboard/organizer' },
    en: {
      subject: approved ? 'Exhibition approved' : 'Exhibition not approved',
      heading: approved ? 'Your exhibition is approved' : 'Your exhibition was not approved',
      lines: approved
        ? [`Booth Hub reviewed the documents for "${ex.title}".`, published ? 'The exhibition is live and exhibitors can book now.' : 'Add the booths from your dashboard, then publish the exhibition.']
        : [`Booth Hub reviewed the documents for "${ex.title}".`, `Reason: ${ex.review_note || '—'}`, 'Update the documents from your dashboard to send the exhibition back for review.'],
      cta: 'Open organizer dashboard',
    },
  })
}

export async function emailExhibitionHidden(exhibitionId: string, hidden: boolean) {
  const ex = await exhibitionRow(exhibitionId)
  if (!ex) return
  await sendEmail({
    to: await organizationEmails(ex.organization_id),
    subject: hidden ? `أُخفي معرضك: ${ex.title}` : `رُفع الإخفاء عن معرضك: ${ex.title}`,
    heading: hidden ? 'أخفت الإدارة معرضك' : 'رُفع الإخفاء عن معرضك',
    lines: hidden ? [`أُخفي «${ex.title}» من الموقع.`, `السبب: ${ex.admin_hidden_reason || '—'}`] : [`يمكنك إعادة نشر «${ex.title}» من لوحتك.`],
    cta: { label: 'افتح لوحة المنظم', path: '/dashboard/organizer' },
    en: {
      subject: hidden ? 'Exhibition hidden' : 'Exhibition no longer hidden',
      heading: hidden ? 'Booth Hub hid your exhibition' : 'Your exhibition is no longer hidden',
      lines: hidden ? [`"${ex.title}" was hidden from the site.`, `Reason: ${ex.admin_hidden_reason || '—'}`] : [`You can publish "${ex.title}" again from your dashboard.`],
      cta: 'Open organizer dashboard',
    },
  })
}

export async function emailOrganizationStatus(organizationId: string, status: string, note?: string | null) {
  const admin = createAdminClient()
  if (!admin) return
  const { data: org } = await admin.from('organizations').select('name').eq('id', organizationId).maybeSingle()
  const name = org?.name || 'جهتك'
  const nameEn = org?.name || 'Your organization'
  const map: Record<string, { s: string; l: string[]; en: string; le: string[] }> = {
    approved: {
      s: `اعتُمدت ${name} في بوث هب`, l: ['اعتمدت إدارة بوث هب جهتك.', 'يمكنك الآن نشر معارضك بعد مراجعة وثائق كل معرض.'],
      en: `${nameEn} is approved on Booth Hub`, le: ['Booth Hub approved your organization.', 'You can now publish exhibitions once each one passes its document review.'],
    },
    rejected: {
      s: `لم تُعتمد ${name}`, l: ['راجعت إدارة بوث هب طلب جهتك ولم تعتمده.', `السبب: ${note || '—'}`],
      en: `${nameEn} was not approved`, le: ["Booth Hub reviewed your organization's request and did not approve it.", `Reason: ${note || '—'}`],
    },
    suspended: {
      s: `أُوقفت ${name}`, l: ['أوقفت إدارة بوث هب جهتك، وأُخفيت معارضها المنشورة.', `السبب: ${note || '—'}`],
      en: `${nameEn} is suspended`, le: ['Booth Hub suspended your organization and hid its published exhibitions.', `Reason: ${note || '—'}`],
    },
    pending: {
      s: `${name} بانتظار المراجعة`, l: ['أعادت الإدارة جهتك لقائمة المراجعة.'],
      en: `${nameEn} is awaiting review`, le: ['Booth Hub moved your organization back to the review list.'],
    },
  }
  const m = map[status]
  if (!m) return
  await sendEmail({
    to: await organizationEmails(organizationId), subject: m.s, heading: m.s, lines: m.l,
    cta: { label: 'افتح لوحة المنظم', path: '/dashboard/organizer' },
    en: { subject: m.en, heading: m.en, lines: m.le, cta: 'Open organizer dashboard' },
  })
}

export async function emailUserSuspended(userId: string, suspended: boolean, reason?: string | null) {
  const to = await userEmail(userId)
  if (!to) return
  await sendEmail({
    to, subject: suspended ? 'أُوقف حسابك في بوث هب' : 'أُعيد تفعيل حسابك في بوث هب',
    heading: suspended ? 'أُوقف حسابك' : 'أُعيد تفعيل حسابك',
    lines: suspended ? ['أوقفت إدارة بوث هب حسابك.', `السبب: ${reason || '—'}`, 'إذا كان لديك استفسار، فراسلنا من صفحة التواصل.'] : ['يمكنك تسجيل الدخول من جديد.'],
    cta: suspended ? { label: 'تواصل معنا', path: '/contact' } : { label: 'سجّل دخولك', path: '/login' },
    en: {
      subject: suspended ? 'Account suspended' : 'Account restored',
      heading: suspended ? 'Your account is suspended' : 'Your account is active again',
      lines: suspended ? ['Booth Hub suspended your account.', `Reason: ${reason || '—'}`, 'If you have a question, write to us from the contact page.'] : ['You can sign in again.'],
      cta: suspended ? 'Contact us' : 'Sign in',
    },
  })
}

export async function emailNewOrganizer(fullName: string, email: string, organizationName?: string) {
  await sendEmail({
    to: await adminEmails(), subject: `منظم جديد: ${organizationName || fullName}`, heading: 'منظم جديد سجّل في المنصة',
    lines: [`${fullName} (${email})${organizationName ? ` عن «${organizationName}»` : ''}.`, 'الجهة تنتظر الاعتماد قبل نشر أي معرض.'],
    cta: { label: 'الجهات المنظمة', path: '/admin/organizations?status=pending' },
    en: {
      subject: 'New organizer', heading: 'A new organizer signed up',
      lines: [`${fullName} (${email})${organizationName ? ` for "${organizationName}"` : ''}.`, 'The organization needs approval before it can publish an exhibition.'],
      cta: 'Organizations',
    },
  })
}
