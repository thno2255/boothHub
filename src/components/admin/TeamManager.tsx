'use client'

import { useId, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Mail, Pencil, Trash2, UserPlus } from 'lucide-react'
import { inviteStaff, removeStaff, resendStaffLink, updateStaff, type TeamResult } from '@/app/actions/team'
import { ADMIN_PERMISSION, STAFF_ROLE, formatDate } from '@/lib/format'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

export type TeamMember = {
  id: string
  name: string
  email: string
  role: string
  permissions: string[]
  addedAt: string
  isSelf: boolean
}

const ROLE_ORDER = ['owner', 'manager', 'bookings', 'reviewer', 'support']
const PERMISSION_ORDER = ['organizations', 'exhibitions', 'bookings', 'payments', 'users', 'messages']
const input = 'h-11 w-full rounded-xl border border-slate-200 px-3 text-base text-[#102E70] outline-none focus:border-[#0868E9] focus:ring-2 focus:ring-[#0868E9]/15 sm:text-sm'

/** Title picker plus the permissions it brings, which the owner can adjust for one person. */
function AccessPicker({ role, permissions, onRole, onPermissions }: {
  role: string
  permissions: string[]
  onRole: (r: string) => void
  onPermissions: (p: string[]) => void
}) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const isOwnerRole = role === 'owner'
  const group = useId()
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1.5 text-xs font-bold text-[#102E70]">{L('المسمى', 'Title')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLE_ORDER.map(r => {
            const def = STAFF_ROLE[r]
            return (
              <label key={r} className={`flex cursor-pointer gap-2.5 rounded-xl border p-3 text-sm transition ${role === r ? 'border-[#0868E9] bg-[#EDF5FF]' : 'border-slate-200 hover:border-slate-300'}`}>
                <input type="radio" name={group} className="mt-1" checked={role === r}
                  onChange={() => { onRole(r); onPermissions(def.permissions) }} />
                <span>
                  <span className="block font-bold text-[#102E70]">{tr(lang, def.label, def.en)}</span>
                  <span className="block text-xs text-slate-500">{tr(lang, def.hint, def.hintEn)}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <fieldset disabled={isOwnerRole}>
        <legend className="mb-1.5 text-xs font-bold text-[#102E70]">
          {isOwnerRole ? L('المالك عنده كل الصلاحيات', 'The owner has every permission') : L('الصلاحيات (تقدر تعدّلها لهذا الشخص)', 'Permissions (you can adjust them for this person)')}
        </legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {PERMISSION_ORDER.map(p => (
            <label key={p} className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm ${isOwnerRole ? 'text-slate-400' : 'cursor-pointer text-slate-700 hover:bg-slate-50'}`}>
              <input type="checkbox" checked={isOwnerRole || permissions.includes(p)}
                onChange={e => onPermissions(e.target.checked ? [...permissions, p] : permissions.filter(x => x !== p))} />
              {tr(lang, ADMIN_PERMISSION[p].label, ADMIN_PERMISSION[p].en)}
            </label>
          ))}
        </div>
        {!isOwnerRole && <p className="mt-1 text-xs text-slate-500">{L('كل الموظفين يطّلعون على بيانات المنصة كاملة، والصلاحيات تحدد ما يقدرون يغيّرونه.', 'Every staff member can see all platform data; permissions decide what they can change.')}</p>}
      </fieldset>
    </div>
  )
}

function useRun() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const run = (fn: () => Promise<TeamResult>, done?: string, after?: () => void) => {
    setMessage(null)
    startTransition(async () => {
      const res = await fn()
      if (res.ok) {
        setMessage(res.note || done ? { ok: true, text: res.note || done || '' } : null)
        after?.()
        router.refresh()
      } else setMessage({ ok: false, text: res.error })
    })
  }
  return { pending, message, run }
}

function InviteForm() {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('support')
  const [permissions, setPermissions] = useState<string[]>(STAFF_ROLE.support.permissions)
  const { pending, message, run } = useRun()

  return (
    <form
      className="space-y-4"
      onSubmit={e => {
        e.preventDefault()
        run(() => inviteStaff({ name, email, role, permissions }), undefined, () => {
          setName(''); setEmail(''); setRole('support'); setPermissions(STAFF_ROLE.support.permissions)
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('الاسم', 'Name')}</span>
          <input required minLength={2} maxLength={120} autoComplete="off" value={name} onChange={e => setName(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#102E70]">{L('البريد الإلكتروني', 'Email')}</span>
          <input required type="email" dir="ltr" maxLength={254} autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} className={input} />
        </label>
      </div>
      <AccessPicker role={role} permissions={permissions} onRole={setRole} onPermissions={setPermissions} />
      {role === 'owner' && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{L('المالك يقدر يضيف ويشيل أي موظف، ويعدّل صلاحياتك أنت. أعطه لشخص تثق فيه تماماً.', 'An owner can add and remove anyone, including changing your access. Give it only to someone you fully trust.')}</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white disabled:opacity-60">
          {pending ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}{L('أضف وأرسل الدعوة', 'Add and send invite')}
        </button>
        {message && <p role="status" className={`text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
      </div>
    </form>
  )
}

function MemberRow({ m, canManage }: { m: TeamMember; canManage: boolean }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const [editing, setEditing] = useState(false)
  const [role, setRole] = useState(m.role)
  const [permissions, setPermissions] = useState(m.permissions)
  const { pending, message, run } = useRun()
  const def = STAFF_ROLE[m.role] || STAFF_ROLE.support
  const shown = m.role === 'owner' ? PERMISSION_ORDER : PERMISSION_ORDER.filter(p => m.permissions.includes(p))

  return (
    <li className="px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-bold text-[#102E70]">
            <a href={`/admin/users/${m.id}`} className="hover:text-[#0868E9]">{m.name}</a>
            {m.isSelf && <span className="ms-2 text-xs font-semibold text-slate-400">{L('(أنت)', '(you)')}</span>}
          </p>
          <p className={`text-sm text-slate-500 ${lang === 'en' ? 'text-left' : 'text-right'}`} dir="ltr">{m.email}</p>
          <p className="mt-1 text-xs text-slate-400">{L('أُضيف', 'Added')} {formatDate(m.addedAt, lang)}</p>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${m.role === 'owner' ? 'bg-[#102E70] text-white' : 'bg-[#EDF5FF] text-[#0868E9]'}`}>{tr(lang, def.label, def.en)}</span>
          {canManage && !m.isSelf && !editing && (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setEditing(true)} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-slate-50"><Pencil size={14} />{L('تعديل', 'Edit')}</button>
              <button type="button" disabled={pending} onClick={() => run(() => resendStaffLink(m.id))} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"><Mail size={14} />{L('إرسال رابط الدخول', 'Send sign-in link')}</button>
              <button type="button" disabled={pending}
                onClick={() => { if (window.confirm(L(`إزالة ${m.name} من الفريق؟ يبقى حسابه، لكن يفقد الوصول للوحة الإدارة فوراً.`, `Remove ${m.name} from the team? Their account stays, but they lose admin access right away.`))) run(() => removeStaff(m.id)) }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-red-600 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-60"><Trash2 size={14} />{L('إزالة', 'Remove')}</button>
            </div>
          )}
        </div>
      </div>

      {!editing && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {shown.length ? shown.map(p => (
            <span key={p} className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">{tr(lang, ADMIN_PERMISSION[p].label, ADMIN_PERMISSION[p].en)}</span>
          )) : <span className="text-xs text-slate-400">{L('اطلاع فقط', 'View only')}</span>}
        </div>
      )}

      {editing && (
        <div className="mt-3 rounded-2xl border border-slate-200 p-4">
          <AccessPicker role={role} permissions={permissions} onRole={setRole} onPermissions={setPermissions} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => run(() => updateStaff(m.id, role, permissions), L('حُفظت الصلاحيات.', 'Access saved.'), () => setEditing(false))}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white disabled:opacity-60">
              {pending && <Loader2 size={16} className="animate-spin" />}{L('حفظ', 'Save')}
            </button>
            <button type="button" disabled={pending} onClick={() => { setEditing(false); setRole(m.role); setPermissions(m.permissions) }}
              className="h-11 rounded-xl px-5 text-sm font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">{L('تراجع', 'Go back')}</button>
          </div>
        </div>
      )}
      {message && <p role="status" className={`mt-2 text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
    </li>
  )
}

export default function TeamManager({ members, isOwner }: { members: TeamMember[]; isOwner: boolean }) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  return (
    <div className="space-y-6">
      {isOwner && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-1 text-sm font-bold text-[#102E70]">{L('إضافة موظف', 'Add a staff member')}</h2>
          <p className="mb-4 text-sm text-slate-500">{L('يوصله بريد فيه رابط يختار منه كلمة المرور. إذا كان عنده حساب في المنصة يُضاف حسابه نفسه.', 'They get an email with a link to choose a password. If they already have an account, that account is added.')}</p>
          <InviteForm />
        </section>
      )}
      <section className="rounded-2xl border border-slate-200 bg-white">
        <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-bold text-[#102E70]">{L(`الفريق (${members.length})`, `Team (${members.length})`)}</h2>
        <ul className="divide-y divide-slate-100">
          {members.map(m => <MemberRow key={m.id} m={m} canManage={isOwner} />)}
        </ul>
      </section>
    </div>
  )
}
