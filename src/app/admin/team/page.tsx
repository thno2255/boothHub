import { getAdminAccess, requirePlatformAdmin } from '@/lib/admin'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'
import { PageHeader } from '@/components/admin/AdminUI'
import TeamManager, { type TeamMember } from '@/components/admin/TeamManager'

export default async function AdminTeam() {
  const { supabase, user } = await requirePlatformAdmin()
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)

  const [access, { data: rows }] = await Promise.all([
    getAdminAccess(supabase),
    supabase.from('platform_admins').select('user_id, role, permissions, created_at').order('created_at', { ascending: true }),
  ])
  const ids = (rows || []).map(r => r.user_id)
  const { data: profiles } = ids.length
    ? await supabase.from('profiles').select('id, full_name, email').in('id', ids)
    : { data: [] as { id: string; full_name: string | null; email: string }[] }
  const byId = new Map((profiles || []).map(p => [p.id, p]))

  const order = ['owner', 'manager', 'bookings', 'reviewer', 'support']
  const members: TeamMember[] = (rows || [])
    .map(r => ({
      id: r.user_id,
      name: byId.get(r.user_id)?.full_name || byId.get(r.user_id)?.email || '—',
      email: byId.get(r.user_id)?.email || '',
      role: r.role,
      permissions: (r.permissions as string[] | null) || [],
      addedAt: r.created_at,
      isSelf: r.user_id === user.id,
    }))
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role))

  return (
    <>
      <PageHeader
        title={L('فريق بوث هب', 'Booth Hub team')}
        description={access.isOwner
          ? L('أضف موظفين وحدد مسمى كل واحد وصلاحياته. كل إجراء يتسجّل في سجل العمليات.', 'Add staff and set each person’s title and permissions. Every change is recorded in the audit log.')
          : L('أعضاء الفريق وصلاحياتهم. التعديل لمالك المنصة فقط.', 'Team members and their permissions. Only the platform owner can change them.')}
      />
      <TeamManager members={members} isOwner={access.isOwner} />
    </>
  )
}
