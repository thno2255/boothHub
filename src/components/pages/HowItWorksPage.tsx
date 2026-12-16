import { dirOf, tr, type Lang } from '@/lib/i18n';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { UserCheck, Search, Store, FileCheck2, Activity, PlusCircle, Layers, Users, BarChart3, ArrowLeft, MessageCircle } from 'lucide-react';

/** The /how-it-works page in Arabic and English (one source for both). */
export default function HowItWorksPage({ lang }: { lang: Lang }) {
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const exhibitorSteps = [
    {
      step: L('الخطوة الأولى', 'Step 1'),
      title: L('إنشاء الحساب', 'Create an account'),
      desc: L('ابدأ رحلتك بإنشاء حساب عارض وإدخال بياناتك الأساسية، لتتمكن من استكشاف المعارض ومتابعة طلبات الحجز من مكان واحد.', 'Sign up as an exhibitor and enter your basic details. You can then browse exhibitions and keep track of your booking requests in one place.'),
      icon: UserCheck
    },
    {
      step: L('الخطوة الثانية', 'Step 2'),
      title: L('استكشاف المعارض', 'Browse exhibitions'),
      desc: L('تصفح المعارض المتاحة، وتعرف على مواقعها ومواعيدها وتصنيفاتها، واختر المعرض الذي يتناسب مع طبيعة نشاطك التجاري.', 'Look through the available exhibitions, check their locations, dates and categories, and pick the one that fits your business.'),
      icon: Search
    },
    {
      step: L('الخطوة الثالثة', 'Step 3'),
      title: L('اختيار البوث المناسب', 'Choose your booth'),
      desc: L('استعرض مخطط المعرض التفاعلي، وتعرف على المساحات المتاحة ومواقع البوثات وتفاصيلها، ثم اختر المساحة المناسبة لاحتياجاتك.', 'Open the interactive hall plan to see which spaces are free, where each booth sits and what it includes, then pick the one that suits you.'),
      icon: Store
    },
    {
      step: L('الخطوة الرابعة', 'Step 4'),
      title: L('تقديم طلب الحجز', 'Send a booking request'),
      desc: L('راجع تفاصيل البوث المختار، وأدخل البيانات المطلوبة، ثم أرسل طلب الحجز من خلال المنصة.', 'Check the details of the booth you chose, fill in the required information, and send your booking request through the platform.'),
      icon: FileCheck2
    },
    {
      step: L('الخطوة الخامسة', 'Step 5'),
      title: L('متابعة الطلب', 'Track your request'),
      desc: L('تابع حالة طلب الحجز من لوحة التحكم الخاصة بك، واطلع على التحديثات المرتبطة بمشاركتك في المعرض.', 'Follow the status of your booking request from your dashboard and see any updates about your participation in the exhibition.'),
      icon: Activity
    }
  ];

  const organizerSteps = [
    {
      step: L('الخطوة الأولى', 'Step 1'),
      title: L('إنشاء حساب منظم', 'Create an organizer account'),
      desc: L('أنشئ حسابك بصفتك منظم معارض، وأدخل المعلومات الأساسية المطلوبة لإدارة معارضك من خلال المنصة.', 'Sign up as an exhibition organizer and enter the basic information needed to manage your exhibitions on the platform.'),
      icon: UserCheck
    },
    {
      step: L('الخطوة الثانية', 'Step 2'),
      title: L('إضافة المعرض', 'Add your exhibition'),
      desc: L('أدخل اسم المعرض ووصفه وموقعه ومواعيده وتصنيفه، وأضف المعلومات التي يحتاج العارضون إلى معرفتها قبل المشاركة.', 'Enter the exhibition’s name, description, location, dates and category, plus anything exhibitors need to know before they take part.'),
      icon: PlusCircle
    },
    {
      step: L('الخطوة الثالثة', 'Step 3'),
      title: L('تنظيم البوثات', 'Set up the booths'),
      desc: L('أضف المساحات والبوثات الخاصة بالمعرض، وحدد مواقعها وأحجامها وأسعارها وحالات توفرها.', 'Add the exhibition’s spaces and booths, and set their positions, sizes, prices and availability.'),
      icon: Layers
    },
    {
      step: L('الخطوة الرابعة', 'Step 4'),
      title: L('إدارة طلبات الحجز', 'Manage booking requests'),
      desc: L('استعرض طلبات العارضين وبياناتهم، وتابع حالات الحجز ونظّم المساحات المتاحة والمحجوزة.', 'Review exhibitors’ requests and details, follow the status of each booking, and keep track of which spaces are free and which are booked.'),
      icon: Users
    },
    {
      step: L('الخطوة الخامسة', 'Step 5'),
      title: L('متابعة الأداء', 'Follow performance'),
      desc: L('استخدم لوحة التحكم للاطلاع على بيانات المعرض والحجوزات والإحصاءات المتاحة، بما يساعدك على تنظيم مشاركات العارضين.', 'Use the dashboard to see your exhibition’s data, bookings and statistics, so you can plan exhibitor participation.'),
      icon: BarChart3
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background" dir={dirOf(lang)}>
      <Navbar />

      <main className="flex-grow py-12 lg:py-20 relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#F4F8FE] to-[#EAF3FF]">
        {/* Multi-layered Ambient Background Decorations matching Explore page */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-0">
          {/* 1. Header Title Radiant Glow */}
          <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[620px] h-[340px] bg-gradient-to-tr from-[#0868E9]/15 via-[#0868E9]/10 to-[#FF6B61]/5 rounded-full blur-3xl animate-pulse-glow"></div>

          {/* 2. Top-Right Geometric circles & brand motif */}
          <div className={L('absolute top-16 right-[-4%] w-80 h-80 rounded-full border border-[#0868E9]/15 border-dashed animate-float-slow', 'absolute top-16 left-[-4%] w-80 h-80 rounded-full border border-[#0868E9]/15 border-dashed animate-float-slow')}></div>
          <div className={L('absolute top-28 right-[4%] w-48 h-48 rounded-full border border-[#0868E9]/10', 'absolute top-28 left-[4%] w-48 h-48 rounded-full border border-[#0868E9]/10')}></div>
          <div className={L('absolute top-44 right-[10%] w-3 h-3 rounded-full bg-[#0868E9]/25', 'absolute top-44 left-[10%] w-3 h-3 rounded-full bg-[#0868E9]/25')}></div>
          <div className={L('absolute top-36 right-[12%] w-2 h-2 rounded-full bg-[#FF6B61]/35', 'absolute top-36 left-[12%] w-2 h-2 rounded-full bg-[#FF6B61]/35')}></div>

          {/* 3. Top-Left Geometric circles & subtle coral glow */}
          <div className={L('absolute top-20 left-[-4%] w-88 h-88 rounded-full border border-[#0868E9]/10 animate-drift-slow', 'absolute top-20 right-[-4%] w-88 h-88 rounded-full border border-[#0868E9]/10 animate-drift-slow')}></div>
          <div className={L('absolute top-32 left-[3%] w-60 h-60 bg-[#FF6B61]/[0.03] rounded-full blur-2xl', 'absolute top-32 right-[3%] w-60 h-60 bg-[#FF6B61]/[0.03] rounded-full blur-2xl')}></div>
          <div className={L('absolute top-48 left-[8%] w-3.5 h-3.5 rounded-full bg-[#FF625B]/30', 'absolute top-48 right-[8%] w-3.5 h-3.5 rounded-full bg-[#FF625B]/30')}></div>
          <div className={L('absolute top-56 left-[6%] w-2 h-2 rounded-full bg-[#0868E9]/30', 'absolute top-56 right-[6%] w-2 h-2 rounded-full bg-[#0868E9]/30')}></div>

          {/* 4. Subtle curved contour lines (mesh depth) */}
          <svg
            className="absolute top-8 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[420px] opacity-40 -z-10"
            viewBox="0 0 1200 420"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M-100 210C150 90 400 320 650 200C900 80 1150 290 1300 180"
              stroke="#0868E9"
              strokeOpacity="0.08"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <path
              d="M-50 280C200 160 450 380 700 270C950 160 1180 340 1350 240"
              stroke="#0868E9"
              strokeOpacity="0.05"
              strokeWidth="1.2"
            />
            <path
              d="M0 140C250 260 500 50 750 170C1000 290 1200 120 1350 200"
              stroke="#FF6B61"
              strokeOpacity="0.04"
              strokeWidth="1.2"
            />
          </svg>

          {/* 5. Ambient mid-page glow */}
          <div className="absolute top-[380px] left-1/2 -translate-x-1/2 w-[850px] h-[180px] bg-[#0868E9]/[0.05] rounded-full blur-3xl"></div>

          {/* 6. Flank geometric shapes & soft glow behind lower sections */}
          <div className={L('absolute bottom-28 right-[-6%] w-96 h-96 rounded-[3.5rem] border border-[#0868E9]/10 rotate-12 animate-float-slow', 'absolute bottom-28 left-[-6%] w-96 h-96 rounded-[3.5rem] border border-[#0868E9]/10 rotate-12 animate-float-slow')}></div>
          <div className={L('absolute bottom-20 right-[2%] w-72 h-72 bg-[#0868E9]/[0.05] rounded-full blur-3xl', 'absolute bottom-20 left-[2%] w-72 h-72 bg-[#0868E9]/[0.05] rounded-full blur-3xl')}></div>
          <div className={L('absolute bottom-40 left-[-6%] w-96 h-96 rounded-full border border-[#0868E9]/10 border-dashed animate-drift-slow', 'absolute bottom-40 right-[-6%] w-96 h-96 rounded-full border border-[#0868E9]/10 border-dashed animate-drift-slow')}></div>
          <div className={L('absolute bottom-16 left-[2%] w-80 h-80 bg-[#EAF3FF] rounded-full blur-2xl', 'absolute bottom-16 right-[2%] w-80 h-80 bg-[#EAF3FF] rounded-full blur-2xl')}></div>
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-[1100px] h-[360px] bg-gradient-to-t from-[#0868E9]/[0.04] to-transparent rounded-full blur-3xl"></div>
        </div>

        <div className="container mx-auto px-4 md:px-8 relative z-10 max-w-6xl">
          
          {/* Header Title Section */}
          <div className="mb-14 lg:mb-20 text-center max-w-3xl mx-auto">
            <h1 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">
              <span className="bg-gradient-to-r from-[#102E70] via-[#0866E8] to-[#102E70] bg-clip-text text-transparent">
                {L('كيف تعمل منصة بوث هب؟', 'How does Booth Hub work?')}
              </span>
            </h1>
            <p className="text-[#65789A] text-base md:text-lg leading-relaxed max-w-2xl mx-auto font-medium">
              {L('منصة رقمية تجمع منظمي المعارض والعارضين في مكان واحد، لتسهيل استكشاف المعارض وإدارة المساحات وطلبات الحجز.', 'Booth Hub brings exhibition organizers and exhibitors into one place, so it is easier to find exhibitions and to manage space and booking requests.')}
            </p>
          </div>

          {/* Section 1: How it works for exhibitors */}
          <section className="mb-20">
            <div className="flex items-center gap-3 mb-8 pb-3 border-b border-[#E2E8F0]">
              <span className="w-2.5 h-8 bg-[#0866E8] rounded-full"></span>
              <h2 className="text-2xl md:text-3xl font-bold text-[#102E70]">
                {L('كيف تعمل المنصة للعارض؟', 'How it works for exhibitors')}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {exhibitorSteps.map((item, idx) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white p-7 rounded-3xl border border-[#E2E8F0] shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <span className="text-xs font-bold px-3 py-1 bg-[#EFF6FF] text-[#0866E8] rounded-full border border-[#0866E8]/15">
                        {item.step}
                      </span>
                      <div className="w-11 h-11 rounded-2xl bg-[#0866E8]/10 text-[#0866E8] flex items-center justify-center">
                        <IconComponent size={22} />
                      </div>
                    </div>

                    <h3 className="text-xl font-bold text-[#102E70] mb-3">
                      {item.title}
                    </h3>
                    <p className="text-[#65789A] text-sm leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: How it works for organizers */}
          <section className="mb-20">
            <div className="flex items-center gap-3 mb-8 pb-3 border-b border-[#E2E8F0]">
              <span className="w-2.5 h-8 bg-[#FF625B] rounded-full"></span>
              <h2 className="text-2xl md:text-3xl font-bold text-[#102E70]">
                {L('كيف تعمل المنصة للمنظم؟', 'How it works for organizers')}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {organizerSteps.map((item, idx) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white p-7 rounded-3xl border border-[#E2E8F0] shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <span className="text-xs font-bold px-3 py-1 bg-[#FFF1F0] text-[#FF625B] rounded-full border border-[#FF625B]/20">
                        {item.step}
                      </span>
                      <div className="w-11 h-11 rounded-2xl bg-[#FF625B]/10 text-[#FF625B] flex items-center justify-center">
                        <IconComponent size={22} />
                      </div>
                    </div>

                    <h3 className="text-xl font-bold text-[#102E70] mb-3">
                      {item.title}
                    </h3>
                    <p className="text-[#65789A] text-sm leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 3: Smart Assistant */}
          <section className="mb-20">
            <div className={L('bg-gradient-to-r from-white via-[#EFF6FF] to-[#EAF3FF] p-8 md:p-10 rounded-3xl border border-[#0866E8]/25 shadow-md flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden', 'bg-gradient-to-l from-white via-[#EFF6FF] to-[#EAF3FF] p-8 md:p-10 rounded-3xl border border-[#0866E8]/25 shadow-md flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden')}>
              <div className="flex items-start gap-5">
                <div className="w-14 h-14 rounded-2xl bg-[#0866E8] text-white flex items-center justify-center shadow-lg shadow-[#0866E8]/30 shrink-0">
                  <MessageCircle size={28} className="text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-[#102E70] mb-2">
                    {L('يقترح عليك المساعد المعارض المناسبة', 'The assistant suggests exhibitions that suit you')}
                  </h3>
                  <p className="text-[#65789A] text-sm md:text-base leading-relaxed max-w-2xl">
                    {L('يوفر مساعد بوث هب الذكي تجربة تفاعلية تساعد المستخدمين على استكشاف المعارض والمساحات المناسبة، والإجابة عن الاستفسارات المرتبطة بالخدمات والمعلومات المتاحة داخل المنصة.', 'The Booth Hub smart assistant helps you find suitable exhibitions and spaces, and answers questions about the services and information available on the platform.')}
                  </p>
                </div>
              </div>

              {/* The assistant page has no English version yet, so English readers don't get a link to it */}
              {lang !== 'en' && (
              <Link
                href="/ai-assistant"
                className="px-7 py-3.5 bg-[#0866E8] hover:bg-[#0759cc] text-white rounded-2xl font-bold text-sm shadow-md shadow-[#0866E8]/25 hover:shadow-lg transition-all flex items-center gap-2 shrink-0 self-start md:self-auto"
              >
                <span>{L('استشر المساعد الذكي', 'Ask the smart assistant')}</span>
                <ArrowLeft size={16} />
              </Link>
              )}
            </div>
          </section>

          {/* Section 4: Final CTA */}
          <section className="text-center bg-white p-10 md:p-14 rounded-3xl border border-[#E2E8F0] shadow-sm max-w-3xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-bold text-[#102E70] mb-4">
              {L('ابدأ رحلتك مع بوث هب', 'Get started with Booth Hub')}
            </h2>
            <p className="text-[#65789A] text-base leading-relaxed mb-8 max-w-xl mx-auto">
              {L('سواء كنت منظمًا تبحث عن أدوات لإدارة معرضك، أو عارضًا يبحث عن فرصة جديدة، توفر لك بوث هب تجربة رقمية تجمع خطواتك في مكان واحد.', 'Whether you are an organizer looking for tools to run your exhibition or an exhibitor looking for your next opportunity, Booth Hub keeps every step in one place.')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link
                href={L('/register?type=organizer', '/en/register?type=organizer')}
                className="px-7 py-3.5 bg-[#0866E8] hover:bg-[#0759cc] text-white rounded-2xl font-bold text-sm shadow-md shadow-[#0866E8]/20 transition-all"
              >
                {L('إنشاء حساب منظم', 'Create an organizer account')}
              </Link>
              <Link
                href={L('/explore', '/en/explore')}
                className="px-7 py-3.5 bg-[#F4F8FE] hover:bg-[#EAF3FF] text-[#102E70] border border-[#0866E8]/20 rounded-2xl font-bold text-sm transition-all"
              >
                {L('استكشف المعارض', 'Explore exhibitions')}
              </Link>
            </div>
          </section>

        </div>
      </main>

      <Footer />
    </div>
  );
}
