import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import AccountForms from '@/components/forms/AccountForms'
import { getLang } from '@/lib/lang-server'
import { dirOf, localePath, tr } from '@/lib/i18n'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return lang === 'en' ? { title: { absolute: 'My account | Booth Hub' } } : { title: 'حسابي' }
}

export default async function AccountPage() {
  const lang = await getLang()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`${localePath(lang, '/login')}?next=/dashboard/account`)
  const { data: profile } = await supabase.from('profiles').select('full_name, phone, email, account_type').eq('id', user.id).maybeSingle()
  const back = profile?.account_type === 'organizer' ? '/dashboard/organizer' : '/dashboard/exhibitor'
  const phone = (profile?.phone || '').replace(/^\+966/, '0')

  return (
    <div className="min-h-screen bg-slate-50 text-start" dir={dirOf(lang)}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3 sm:px-6">
          <Link href={back} className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0868E9]"><ArrowRight size={16} className="ltr:-scale-x-100" />{tr(lang, 'لوحتي', 'My dashboard')}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        <h1 className="text-xl font-extrabold text-[#102E70] sm:text-2xl">{tr(lang, 'حسابي', 'My account')}</h1>
        <AccountForms fullName={profile?.full_name || ''} phone={/\d{6,}/.test(phone) ? phone : ''} email={profile?.email || user.email || ''} />
      </main>
    </div>
  )
}
