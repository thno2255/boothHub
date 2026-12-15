import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * Gate for every /admin page and admin action. The database checks again on its own
 * (RLS and the admin_* functions), so this is for routing, not the only line of defence.
 */
export async function requirePlatformAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=/admin')

  const { data: isAdmin } = await supabase.rpc('is_platform_admin')
  if (isAdmin !== true) notFound()

  return { supabase, user }
}

export type AdminPermission = 'organizations' | 'exhibitions' | 'bookings' | 'payments' | 'users' | 'messages'
export type StaffRole = 'owner' | 'manager' | 'bookings' | 'reviewer' | 'support'
export type AdminAccess = { role: StaffRole; permissions: AdminPermission[]; isOwner: boolean; can: Record<AdminPermission, boolean> }

/** The signed-in staff member's title and permissions (migration 024). The database checks them again on every action. */
export async function getAdminAccess(supabase: Awaited<ReturnType<typeof createClient>>): Promise<AdminAccess> {
  const { data } = await supabase.rpc('my_admin_access')
  const access = (data || {}) as { role?: StaffRole; permissions?: AdminPermission[] }
  const permissions = access.permissions || []
  const has = (p: AdminPermission) => permissions.includes(p)
  return {
    role: access.role || 'support',
    permissions,
    isOwner: access.role === 'owner',
    can: { organizations: has('organizations'), exhibitions: has('exhibitions'), bookings: has('bookings'), payments: has('payments'), users: has('users'), messages: has('messages') },
  }
}

/** Reads ?page=, ?q= and ?status= from a page's searchParams. */
export async function readListParams(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
  pageSize = 30
) {
  const params = await searchParams
  const one = (key: string) => {
    const v = params[key]
    return typeof v === 'string' ? v.trim() : ''
  }
  const page = Math.max(1, Number.parseInt(one('page') || '1', 10) || 1)
  return {
    q: one('q').slice(0, 100),
    status: one('status'),
    type: one('type'),
    page,
    from: (page - 1) * pageSize,
    to: page * pageSize - 1,
    pageSize,
  }
}

/** Escapes a search term for PostgREST ilike filters inside or(). */
export function ilikeTerm(q: string) {
  return `%${q.replace(/[%_,()*\\]/g, ' ')}%`
}

// Row shapes for the admin lists (Supabase returns embedded relations as objects or arrays)
type One<T> = T | T[] | null
export const one = <T,>(v: One<T> | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null)
export const countOf = (v: { count: number }[] | null | undefined) => v?.[0]?.count ?? 0

export type BookingRow = {
  id: string; booking_reference: string; status: string; total_amount: number; created_at: string
  organization_name?: string | null; contact_name?: string; contact_phone?: string
  exhibitions: One<{ title: string; organizer_name?: string | null; booking_management?: string }>
  booths: One<{ booth_number: string }>
}
export type OrganizationRow = {
  id: string; name: string; contact_email: string | null; phone: string | null; approval_status: string
  review_note: string | null; reviewed_at: string | null; created_at: string
  organization_members: { count: number }[] | null; exhibitions: { count: number }[] | null
}
export type ExhibitionRow = {
  id: string; title: string; city: string; venue: string; start_date: string; end_date: string; status: string
  admin_hidden: boolean; admin_hidden_reason: string | null; organizer_name: string | null
  review_status?: string
  booking_management?: string
  booths: { count: number }[] | null; bookings: { count: number }[] | null
}
export type ProfileRow = {
  id: string; full_name: string; email: string; phone: string | null; account_type: string
  created_at: string; suspended_at: string | null; suspended_reason: string | null
}
export type AuditRow = {
  id: string; user_id: string | null; action: string; created_at: string
  details: { name?: string; title?: string; email?: string; note?: string; reason?: string; hidden_exhibitions?: number } | null
}
