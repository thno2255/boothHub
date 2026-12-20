/** The organizer's organization profile as the dashboard shows it (see actions/organization-profile.ts). */

export type OrganizationProfile = {
  name: string
  phone: string
  bank_name: string
  bank_account_name: string
  iban: string
  approved: boolean
  complete: boolean
}

type Row = { name: string | null; phone: string | null; bank_name: string | null; bank_account_name: string | null; iban: string | null; approval_status: string | null }

export function profileFromRow(o: Row | null | undefined): OrganizationProfile | null {
  if (!o) return null
  const p = {
    name: o.name || '',
    phone: o.phone || '',
    bank_name: o.bank_name || '',
    bank_account_name: o.bank_account_name || '',
    iban: o.iban || '',
    approved: o.approval_status === 'approved',
  }
  return { ...p, complete: Boolean(p.name.trim() && p.phone.trim() && p.bank_name.trim() && p.bank_account_name.trim() && p.iban) }
}
