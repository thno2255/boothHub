import { Mail, MessageCircle, Clock } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import ContactForm from '@/components/forms/ContactForm'

import { tr, type Lang } from '@/lib/i18n'

const FAQS: { q: [string, string]; a: [string, string] }[] = [
  { q: ['كيف أحجز بوث؟', 'How do I book a booth?'], a: ['سجّل حساب عارض، وافتح المعرض من صفحة المعارض، واختر بوثاً متاحاً، وأرفق وثيقة نشاطك. يصل طلبك إلى المنظم، ويصلك بريد بقراره.', 'Create an exhibitor account, open the exhibition, pick an available booth and attach your business document. Your request goes to the organizer and you get an email with their decision.'] },
  { q: ['متى يتأكد حجزي؟', 'When is my booking confirmed?'], a: ['يتأكد عندما يقبله المنظم، أو فريق بوث هب في المعارض التي ندير حجوزاتها، وتظهر حالته في لوحتك.', 'When the organizer accepts it, or the Booth Hub team for exhibitions whose bookings we manage. You can see the status in your dashboard.'] },
  { q: ['أنا منظم، كيف أنشر معرضي؟', "I'm an organizer. How do I publish my exhibition?"], a: ['سجّل كمنظم، وأنشئ المعرض وأرفق السجل التجاري والترخيص وإثبات حجز الموقع والتصريح البلدي. نراجع الوثائق، وبعد الاعتماد ينتشر المعرض.', 'Sign up as an organizer, create the exhibition and attach your commercial registration, license, venue booking proof and municipal permit. We review the documents and publish the exhibition once approved.'] },
  { q: ['ما خدمة إدارة الحجوزات؟', 'What is the managed bookings service?'], a: ['نستقبل طلبات العارضين ونراجعها ونتواصل معهم بدلاً منك، وتتابع أنت النتيجة. وللخدمة رسوم إضافية نتفق عليها معك.', 'We receive and review exhibitor requests and talk to exhibitors on your behalf, while you follow the results. The service has an additional fee that we agree with you.'] },
  { q: ['هل يمكنني إلغاء طلب الحجز؟', 'Can I cancel my booking request?'], a: ['نعم، من لوحة العارض قبل بداية المعرض، ويصل إلى المنظم إشعار بالإلغاء.', 'Yes, from your exhibitor dashboard before the exhibition starts. The organizer is notified.'] },
]

export default function ContactPage({ lang }: { lang: Lang }) {
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const faqs = FAQS.map(f => ({ q: tr(lang, ...f.q), a: tr(lang, ...f.a) }))
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900">
          <div className="container mx-auto max-w-5xl px-4">
            <h1 className="text-3xl font-bold text-[#102E70] dark:text-white sm:text-4xl">{L('تواصل معنا', 'Contact us')}</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {L('لديك سؤال عن حجز بوث، أو ترغب في تنظيم معرض، أو تريد أن نتولى إدارة حجوزاتك؟ اكتب لنا، وسنرد عليك عبر بريدك.', 'Have a question about booking a booth, running an exhibition, or our managed bookings service? Write to us and we\'ll reply by email.')}
            </p>
          </div>
        </section>

        <section className="container mx-auto grid max-w-5xl gap-8 px-4 py-10 lg:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8 lg:col-span-2">
            <ContactForm />
          </div>
          <aside className="space-y-4">
            {[
              { icon: Clock, t: L('وقت الرد', 'Response time'), d: L('خلال يوم عمل، من الأحد إلى الخميس.', 'Within one working day, Sunday to Thursday.') },
              { icon: Mail, t: L('البريد', 'Email'), d: L('يصلك الرد على البريد الذي تكتبه في النموذج.', 'We reply to the email you enter in the form.') },
              { icon: MessageCircle, t: L('واتساب', 'WhatsApp'), d: L('للأمور العاجلة أثناء المعرض.', 'For urgent matters during an exhibition.'), href: 'https://wa.me/966543833308' },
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
          <h2 className="mb-5 text-2xl font-bold text-[#102E70] dark:text-white">{L('أسئلة متكررة', 'Frequently asked questions')}</h2>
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
