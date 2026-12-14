import { getLang } from '@/lib/lang-server'
import { LangProvider } from '@/lib/use-lang'
import { dirOf } from '@/lib/i18n'
import HtmlLangSync from '@/components/layout/HtmlLangSync'

/** Wraps dashboards/admin in the visitor's chosen language and direction. */
export default async function LangShell({ children }: { children: React.ReactNode }) {
  const lang = await getLang()
  return (
    <LangProvider lang={lang}>
      <HtmlLangSync lang={lang} />
      <div lang={lang} dir={dirOf(lang)} className={lang === 'en' ? 'lang-en' : undefined}>{children}</div>
    </LangProvider>
  )
}
