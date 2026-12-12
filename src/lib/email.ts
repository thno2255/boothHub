import { createAdminClient } from '@/lib/supabase/server'

/**
 * Transactional email through the Resend HTTP API.
 * Needs RESEND_API_KEY in the server environment; without it emails are skipped (logged), so the
 * in-app notifications keep working on their own. Sending never throws into the calling action.
 */

const FROM = process.env.EMAIL_FROM || 'بوث هب <noreply@boothhub-sa.com>'
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://boothhub-sa.com').replace(/\/$/, '')

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

type Mail = { to: string | string[]; subject: string; heading: string; lines: string[]; cta?: { label: string; path: string }; replyTo?: string }

function render({ heading, lines, cta }: Mail) {
  const body = lines.map(l => `<p style="margin:0 0 12px;color:#334155;font-size:15px;line-height:1.9">${esc(l)}</p>`).join('')
  const button = cta
    ? `<p style="margin:20px 0 4px"><a href="${SITE}${cta.path}" style="display:inline-block;background:#0868E9;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:12px;font-size:15px">${esc(cta.label)}</a></p>`
    : ''
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#F4F8FE">
<div dir="rtl" style="font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif;padding:28px 14px;text-align:right">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:18px;padding:28px">
    <p style="margin:0 0 18px;font-size:18px;font-weight:bold;color:#0868E9">بوث هب</p>
    <h1 style="margin:0 0 14px;font-size:20px;color:#102E70">${esc(heading)}</h1>
    ${body}${button}
  </div>
  <p style="max-width:520px;margin:14px auto 0;color:#94A3B8;font-size:12px;text-align:center">وصلتك هذه الرسالة لأن لديك حساباً في بوث هب · <a href="${SITE}" style="color:#94A3B8">boothhub-sa.com</a></p>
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
        subject: mail.subject,
        html: render(mail),
        text: [mail.heading, ...mail.lines, mail.cta ? `${mail.cta.label}: ${SITE}${mail.cta.path}` : ''].join('\n\n'),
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
    .select('id, booking_reference, status, decision_note, exhibitor_id, total_amount, exhibitions(id, title, organization_id, booking_management), booths(booth_number)')
    .eq('id', bookingId)
    .maybeSingle()
  if (!data) return null
  type Ex = { id: string; title: string; organization_id: string; booking_management: string }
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
  }
}

/** Emails for one booking event. Call without awaiting the result in the UI path. */
export async function emailBookingEvent(bookingId: string, event: 'created' | 'decided' | 'cancelled_by_exhibitor') {
  const b = await bookingContext(bookingId)
  if (!b) return
  const where = `البوث ${b.booth} في «${b.exhibitionTitle}» (رقم الطلب ${b.ref})`
  const handlers = b.managedByPlatform ? await adminEmails() : await organizationEmails(b.organizationId)
  const exhibitor = await userEmail(b.exhibitorId)

  if (event === 'created') {
    await Promise.all([
      exhibitor && sendEmail({
        to: exhibitor, subject: `وصل طلب حجزك ${b.ref}`, heading: 'وصل طلب حجزك',
        lines: [`استلمنا طلب حجز ${where}.`, b.managedByPlatform ? 'يراجع فريق بوث هب الطلب ويتواصل معك.' : 'يراجع المنظم الطلب، ويصلك بريد بقراره.'],
        cta: { label: 'تابع طلبك', path: '/dashboard/exhibitor' },
      }),
      sendEmail({
        to: handlers, subject: `طلب حجز جديد: ${b.exhibitionTitle}`, heading: 'طلب حجز جديد',
        lines: [`وصل طلب حجز ${where}.`, 'افتح الطلب لمراجعة وثيقة العارض والرد عليه.'],
        cta: { label: 'راجع الطلب', path: b.managedByPlatform ? '/admin/bookings?status=pending' : '/dashboard/organizer' },
      }),
    ])
  } else if (event === 'decided' && exhibitor) {
    const t = b.status === 'confirmed' ? 'تأكّد حجزك' : b.status === 'rejected' ? 'لم يُقبل طلب الحجز' : 'أُلغي حجزك'
    await sendEmail({
      to: exhibitor, subject: `${t}: ${b.exhibitionTitle}`, heading: t,
      lines: [
        b.status === 'confirmed' ? `تأكّد حجز ${where}.` : b.status === 'rejected' ? `لم يُقبل طلب حجز ${where}.` : `أُلغي حجز ${where}.`,
        ...(b.note ? [`السبب: ${b.note}`] : []),
        ...(b.status === 'confirmed' ? ['يمكنك معرفة موقع بوثك في القاعة من لوحتك.'] : []),
      ],
      cta: { label: 'افتح لوحتك', path: '/dashboard/exhibitor' },
    })
  } else if (event === 'cancelled_by_exhibitor') {
    await sendEmail({
      to: handlers, subject: `ألغى العارض طلبه: ${b.exhibitionTitle}`, heading: 'ألغى العارض طلبه',
      lines: [`ألغى العارض حجز ${where}، وأصبح البوث متاحاً من جديد.`],
      cta: { label: 'افتح الحجوزات', path: b.managedByPlatform ? '/admin/bookings' : '/dashboard/organizer' },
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
  })
}

export async function emailOrganizationStatus(organizationId: string, status: string, note?: string | null) {
  const admin = createAdminClient()
  if (!admin) return
  const { data: org } = await admin.from('organizations').select('name').eq('id', organizationId).maybeSingle()
  const name = org?.name || 'جهتك'
  const map: Record<string, { s: string; l: string[] }> = {
    approved: { s: `اعتُمدت ${name} في بوث هب`, l: ['اعتمدت إدارة بوث هب جهتك.', 'يمكنك الآن نشر معارضك بعد مراجعة وثائق كل معرض.'] },
    rejected: { s: `لم تُعتمد ${name}`, l: ['راجعت إدارة بوث هب طلب جهتك ولم تعتمده.', `السبب: ${note || '—'}`] },
    suspended: { s: `أُوقفت ${name}`, l: ['أوقفت إدارة بوث هب جهتك، وأُخفيت معارضها المنشورة.', `السبب: ${note || '—'}`] },
    pending: { s: `${name} بانتظار المراجعة`, l: ['أعادت الإدارة جهتك لقائمة المراجعة.'] },
  }
  const m = map[status]
  if (!m) return
  await sendEmail({ to: await organizationEmails(organizationId), subject: m.s, heading: m.s, lines: m.l, cta: { label: 'افتح لوحة المنظم', path: '/dashboard/organizer' } })
}

export async function emailUserSuspended(userId: string, suspended: boolean, reason?: string | null) {
  const to = await userEmail(userId)
  if (!to) return
  await sendEmail({
    to, subject: suspended ? 'أُوقف حسابك في بوث هب' : 'أُعيد تفعيل حسابك في بوث هب',
    heading: suspended ? 'أُوقف حسابك' : 'أُعيد تفعيل حسابك',
    lines: suspended ? ['أوقفت إدارة بوث هب حسابك.', `السبب: ${reason || '—'}`, 'إذا كان لديك استفسار، فراسلنا من صفحة التواصل.'] : ['يمكنك تسجيل الدخول من جديد.'],
    cta: suspended ? { label: 'تواصل معنا', path: '/contact' } : { label: 'سجّل دخولك', path: '/login' },
  })
}

export async function emailNewOrganizer(fullName: string, email: string, organizationName?: string) {
  await sendEmail({
    to: await adminEmails(), subject: `منظم جديد: ${organizationName || fullName}`, heading: 'منظم جديد سجّل في المنصة',
    lines: [`${fullName} (${email})${organizationName ? ` عن «${organizationName}»` : ''}.`, 'الجهة تنتظر الاعتماد قبل نشر أي معرض.'],
    cta: { label: 'الجهات المنظمة', path: '/admin/organizations?status=pending' },
  })
}
