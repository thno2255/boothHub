'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { ensureOrganizerOrganization } from '@/lib/organizer-provisioning'
import { isValidSaudiIban } from '@/lib/iban'
import { normalizeSaudiMobile } from '@/lib/validation'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'

/**
 * The organizer's organization profile: name, phone and the bank account exhibitors pay deposits into.
 * The profile must be complete before the organizer can create an exhibition (migration 028 checks it too).
 */

export async function saveOrganizationProfile(input: {
  name: string
  phone: string
  bankName: string
  accountName: string
  iban: string
}): Promise<{ ok: true } | { ok: false; error: string; field?: string }> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: L('سجّل دخولك أولاً', 'Please sign in first') }

  const name = (input.name || '').trim().replace(/\s+/g, ' ')
  const phone = normalizeSaudiMobile(input.phone || '')
  const bankName = (input.bankName || '').trim().replace(/\s+/g, ' ')
  const accountName = (input.accountName || '').trim().replace(/\s+/g, ' ')
  const iban = (input.iban || '').replace(/\s/g, '').toUpperCase()

  if (name.length < 2 || name.length > 150) return { ok: false, field: 'name', error: L('اكتب اسم الجهة المنظمة (من 2 إلى 150 حرفاً).', 'Enter the organization name (2–150 characters).') }
  if (!phone) return { ok: false, field: 'phone', error: L('رقم الجوال غير صحيح. اكتبه بصيغة 05XXXXXXXX.', 'The mobile number isn’t valid. Use the format 05XXXXXXXX.') }
  if (bankName.length < 2 || bankName.length > 100) return { ok: false, field: 'bankName', error: L('اكتب اسم البنك.', 'Enter the bank name.') }
  if (accountName.length < 2 || accountName.length > 150) return { ok: false, field: 'accountName', error: L('اكتب اسم صاحب الحساب كما في البنك.', 'Enter the account holder’s name as the bank has it.') }
  if (!isValidSaudiIban(iban)) return { ok: false, field: 'iban', error: L('الآيبان غير صحيح. يبدأ بـ SA ويتبعه 22 رقماً، راجع الأرقام من كشف الحساب.', 'That IBAN isn’t valid. It’s SA followed by 22 digits; check the digits against your bank statement.') }

  const org = await ensureOrganizerOrganization(supabase, user)
  if (!org.success || !org.organizationId) return { ok: false, error: org.error || L('تعذّر تحديد جهتك. حاول مرة ثانية.', 'We couldn’t find your organization. Please try again.') }

  const { data: current } = await supabase
    .from('organizations')
    .select('name, approval_status')
    .eq('id', org.organizationId)
    .maybeSingle()

  const update: Record<string, string> = { phone, bank_name: bankName, bank_account_name: accountName, iban }
  // An approved organization's name is changed by the Booth Hub team only
  if (current && current.approval_status !== 'approved' && current.name !== name) update.name = name

  const { data: rows, error } = await supabase
    .from('organizations')
    .update(update)
    .eq('id', org.organizationId)
    .select('id')
  if (error || !rows?.length) {
    if (error?.message?.includes('organizations_bank_check')) return { ok: false, field: 'iban', error: L('تحقق من الآيبان واسم البنك واسم الحساب.', 'Check the IBAN, bank name and account name.') }
    return { ok: false, error: L('تعذّر حفظ الملف. تأكد أنك مالك الجهة أو مديرها وحاول مرة ثانية.', 'Couldn’t save the profile. Make sure you own or manage the organization, then try again.') }
  }

  revalidatePath('/dashboard/organizer')
  return { ok: true }
}
