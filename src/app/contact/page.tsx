import type { Metadata } from 'next'
import { Mail, MessageCircle, Clock } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ContactForm from '@/components/ContactForm'

export const metadata: Metadata = {
  title: 'تواصل معنا | بوث هب',
  description: 'راسل فريق بوث هب بخصوص حجز بوث، أو تنظيم معرض، أو خدمة إدارة الحجوزات.',
}

const faqs = [
  { q: 'كيف أحجز بوث؟', a: 'سجّل حساب عارض، وافتح المعرض من صفحة المعارض، واختر بوثاً متاحاً، وأرفق وثيقة نشاطك. يوصل طلبك للمنظم، ويوصلك بريد بقراره.' },
  { q: 'متى يتأكد حجزي؟', a: 'يتأكد لما يقبله المنظم، أو فريق بوث هب إذا كان المعرض من المعارض التي نديرها. تشوف الحالة في لوحتك.' },
  { q: 'أنا منظم، كيف أنشر معرضي؟', a: 'سجّل كمنظم، وأنشئ المعرض وأرفق السجل التجاري والترخيص وإثبات حجز الموقع والتصريح البلدي. نراجع الوثائق، وبعد الاعتماد ينتشر المعرض.' },
  { q: 'وش خدمة إدارة الحجوزات؟', a: 'نستقبل طلبات العارضين ونراجعها ونتواصل معهم بدلاً منك، وأنت تتابع النتيجة. الخدمة عليها رسوم إضافية نتفق عليها معك.' },
  { q: 'أقدر ألغي طلب الحجز؟', a: 'نعم، من لوحة العارض قبل بداية المعرض، ويوصل المنظم إشعار بالإلغاء.' },
]

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900">
          <div className="container mx-auto max-w-5xl px-4">
            <h1 className="text-3xl font-bold text-[#102E70] dark:text-white sm:text-4xl">تواصل معنا</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              عندك سؤال عن حجز بوث، أو تبي تنظّم معرضاً، أو تبي نتولى إدارة حجوزاتك؟ اكتب لنا ونرد عليك على بريدك.
            </p>
          </div>
        </section>

        <section className="container mx-auto grid max-w-5xl gap-8 px-4 py-10 lg:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8 lg:col-span-2">
            <ContactForm />
          </div>
          <aside className="space-y-4">
            {[
              { icon: Clock, t: 'وقت الرد', d: 'خلال يوم عمل، من الأحد إلى الخميس.' },
              { icon: Mail, t: 'البريد', d: 'الرد يوصلك على البريد اللي تكتبه في النموذج.' },
              { icon: MessageCircle, t: 'واتساب', d: 'للأمور العاجلة أثناء المعرض.', href: 'https://wa.me/966543833308' },
            ].map(c => (
              <div key={c.t} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <c.icon size={20} className="mt-0.5 shrink-0 text-[#0868E9]" />
                <div>
                  <p className="font-bold text-[#102E70] dark:text-white">{c.t}</p>
                  {c.href
                    ? <a href={c.href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#0868E9]">{c.d}</a>
                    : <p className="text-sm text-slate-600 dark:text-slate-300">{c.d}</p>}
                </div>
              </div>
            ))}
          </aside>
        </section>

        <section id="faq" className="container mx-auto max-w-5xl scroll-mt-24 px-4 pb-16">
          <h2 className="mb-5 text-2xl font-bold text-[#102E70] dark:text-white">أسئلة متكررة</h2>
          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {faqs.map(f => (
              <details key={f.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-[#102E70] dark:text-white">
                  {f.q}<span className="text-xl text-[#0868E9] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-loose text-slate-600 dark:text-slate-300">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
