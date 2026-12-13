import Link from 'next/link'
import { FileText, MessageSquare, ShieldCheck } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { legalDoc, UPDATED, type LegalItem } from '@/content/legal'
import { dirOf, fmtDate, localePath, tr, type Lang } from '@/lib/i18n'

export function legalMetadata(kind: 'terms' | 'privacy', lang: Lang) {
  const doc = legalDoc(kind, lang)
  return {
    title: lang === 'en' ? { absolute: `${doc.title} | Booth Hub` } : doc.title,
    description: doc.description,
    alternates: { canonical: localePath(lang, `/${kind}`), languages: { ar: `/${kind}`, en: `/en/${kind}` } },
  }
}

function Item({ item }: { item: LegalItem }) {
  if (typeof item === 'string') return <li>{item}</li>
  return <li><strong className="font-bold text-[#102E70] dark:text-slate-100">{item[0]}:</strong> {item[1]}</li>
}

/** Terms or privacy, same layout in both languages; the text lives in src/content/legal.ts. */
export default function LegalPage({ kind, lang }: { kind: 'terms' | 'privacy'; lang: Lang }) {
  const doc = legalDoc(kind, lang)
  const Icon = kind === 'terms' ? FileText : ShieldCheck
  const other = kind === 'terms' ? 'privacy' : 'terms'
  return (
    <div className="flex min-h-screen flex-col bg-background" dir={dirOf(lang)}>
      <Navbar />
      <main className="flex-grow bg-gradient-to-b from-white via-[#F4F8FE] to-[#EAF3FF] py-12 lg:py-16">
        <div className="container mx-auto max-w-3xl px-4 md:px-8">
          <header className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0866E8]/10 text-[#0866E8]">
              <Icon size={28} />
            </div>
            <h1 className="mb-3 text-3xl font-extrabold text-[#102E70] md:text-4xl">{doc.title}</h1>
            <p className="text-sm text-slate-500">{tr(lang, 'آخر تحديث:', 'Last updated:')} {fmtDate(lang, UPDATED)}</p>
          </header>

          <article className="space-y-8 rounded-3xl border border-[#E2E8F0] bg-white p-6 leading-loose text-slate-700 shadow-sm sm:p-10">
            {doc.intro.map(p => <p key={p} className="text-[15px]">{p}</p>)}

            <nav aria-label={tr(lang, 'محتويات الصفحة', 'Contents')} className="rounded-2xl bg-[#F4F8FE] p-5">
              <p className="mb-2 text-sm font-bold text-[#102E70]">{tr(lang, 'المحتويات', 'Contents')}</p>
              <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {doc.sections.map((s, i) => (
                  <li key={s.title}><a href={`#s${i + 1}`} className="text-[#0868E9] hover:underline">{i + 1}. {s.title}</a></li>
                ))}
              </ol>
            </nav>

            {doc.sections.map((s, i) => (
              <section key={s.title} id={`s${i + 1}`} className="scroll-mt-24 space-y-3">
                <h2 className="text-lg font-extrabold text-[#102E70] sm:text-xl">{i + 1}. {s.title}</h2>
                {s.paras?.map(p => <p key={p} className="text-[15px]">{p}</p>)}
                {s.items && (
                  <ul className="list-disc space-y-2 ps-5 text-[15px] marker:text-[#0868E9]">
                    {s.items.map((it, j) => <Item key={j} item={it} />)}
                  </ul>
                )}
                {s.after?.map(p => <p key={p} className="text-[15px]">{p}</p>)}
              </section>
            ))}

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row">
              <Link href={localePath(lang, '/contact')} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#0757c4]">
                <MessageSquare size={17} />
                {tr(lang, 'تواصل معنا', 'Contact us')}
              </Link>
              <Link href={localePath(lang, `/${other}`)} className="inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-bold text-[#0868E9] ring-1 ring-[#0868E9]/25 hover:bg-[#EDF5FF]">
                {other === 'privacy' ? tr(lang, 'سياسة الخصوصية', 'Privacy Policy') : tr(lang, 'الشروط والأحكام', 'Terms and Conditions')}
              </Link>
            </div>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  )
}
