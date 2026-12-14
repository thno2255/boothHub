import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import HeroSection from "@/components/home/HeroSection";
import FeaturedExhibitions from "@/components/home/FeaturedExhibitions";
import CTASection from "@/components/home/CTASection";
import { ArrowLeft, Calendar, MapPin, Store, LayoutDashboard, MousePointerClick, BarChart3, Sparkles } from "lucide-react";
import { getExhibitions } from "@/app/actions/exhibitions";

import { localePath, tr, type Lang } from "@/lib/i18n";

/** Home page body, shared by / (Arabic) and /en (English). */
export default async function HomePage({ lang }: { lang: Lang }) {
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const exhibitions = await getExhibitions();
  const featuredExhibitions = exhibitions.slice(0, 3);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-grow">
        {/* Hero Section & Feature Cards */}
        <HeroSection />


        {/* Featured Exhibitions Section */}
        <FeaturedExhibitions exhibitions={exhibitions} />

        {/* How it works */}
        <section id="how-it-works" className="py-20 bg-secondary-bg">
          <div className="container mx-auto px-4 md:px-6">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl font-bold text-primary-dark mb-4">{L('احجز بوثك في خطوات بسيطة', 'Book your booth in a few steps')}</h2>
              <p className="text-foreground">{L('أربع خطوات من اختيار المعرض إلى تأكيد الحجز.', 'Four steps from choosing an exhibition to a confirmed booking.')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
              <div className="hidden md:block absolute top-1/2 left-[10%] right-[10%] h-0.5 bg-border -translate-y-1/2 z-0"></div>
              
              <div className="bg-white p-6 rounded-2xl border border-border relative z-10 text-center hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 mx-auto bg-light-blue-bg text-primary rounded-2xl flex items-center justify-center mb-4 border border-primary/10">
                  <span className="text-2xl font-bold">1</span>
                </div>
                <h3 className="font-bold text-lg text-primary-dark mb-2">{L('استكشف المعارض', 'Browse exhibitions')}</h3>
                <p className="text-sm text-foreground">{L('تصفح المعارض المتاحة حسب المدينة أو النشاط التجاري.', 'Filter exhibitions by city or business type.')}</p>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-border relative z-10 text-center hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 mx-auto bg-light-blue-bg text-primary rounded-2xl flex items-center justify-center mb-4 border border-primary/10">
                  <span className="text-2xl font-bold">2</span>
                </div>
                <h3 className="font-bold text-lg text-primary-dark mb-2">{L('اختر المعرض', 'Choose an exhibition')}</h3>
                <p className="text-sm text-foreground">{L('اقرأ تفاصيل المعرض ومكانه وتواريخه.', 'Check the details, venue and dates.')}</p>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-border relative z-10 text-center hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 mx-auto bg-light-blue-bg text-primary rounded-2xl flex items-center justify-center mb-4 border border-primary/10">
                  <span className="text-2xl font-bold">3</span>
                </div>
                <h3 className="font-bold text-lg text-primary-dark mb-2">{L('حدد البوث', 'Pick your booth')}</h3>
                <p className="text-sm text-foreground">{L('اختر موقعك من مخطط القاعة، والمتاح باللون الأخضر.', 'Choose your spot on the hall plan. Green means available.')}</p>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-border relative z-10 text-center hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 mx-auto bg-coral/10 text-coral rounded-2xl flex items-center justify-center mb-4 border border-coral/20">
                  <span className="text-2xl font-bold">4</span>
                </div>
                <h3 className="font-bold text-lg text-primary-dark mb-2">{L('أكمل الحجز', 'Send your request')}</h3>
                <p className="text-sm text-foreground">{L('أرسل طلبك واستلم رقمه المرجعي فوراً، ثم يؤكده المنظم.', 'You get a reference number right away, and the organizer confirms it.')}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Beneficiaries / About */}
        <section id="about" className="py-20 bg-white">
          <div className="container mx-auto px-4 md:px-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-gradient-to-br from-light-blue-bg to-white p-10 rounded-3xl border border-border hover:shadow-xl transition-shadow relative overflow-hidden group">
                <div className="relative z-10">
                  <div className="w-14 h-14 bg-primary text-white rounded-xl flex items-center justify-center mb-6 shadow-md">
                    <Store size={28} />
                  </div>
                  <h2 className="text-2xl font-bold text-primary-dark mb-4">{L('اعثر على المساحة المناسبة لعلامتك التجارية', 'Find the right space for your brand')}</h2>
                  <p className="text-foreground mb-8">
                    {L('قارن البوثات بالمساحة والسعر، واختر موقعك من المخطط، وتابع حالة طلبك من لوحتك.', 'Compare booths by size and price, pick your spot on the plan, and follow your request from your dashboard.')}
                  </p>
                  <Link href={localePath(lang, '/register') + '?type=exhibitor'} className="inline-flex px-6 py-3 bg-primary text-white font-medium rounded-xl hover:bg-primary/90 transition-colors">
                    {L('ابدأ الحجز الآن', 'Start booking')}
                  </Link>
                </div>
              </div>

              <div className="bg-gradient-to-br from-coral/5 to-white p-10 rounded-3xl border border-border hover:shadow-xl transition-shadow relative overflow-hidden group">
                <div className="relative z-10">
                  <div className="w-14 h-14 bg-coral text-white rounded-xl flex items-center justify-center mb-6 shadow-md">
                    <LayoutDashboard size={28} />
                  </div>
                  <h2 className="text-2xl font-bold text-primary-dark mb-4">{L('أدر معرضك من منصة واحدة', 'Run your exhibition in one place')}</h2>
                  <p className="text-foreground mb-8">
                    {L('أنشئ معرضك، وارسم مخطط القاعة، واستقبل طلبات الحجز وقرّر فيها.', 'Create your exhibition, draw the hall plan, and review booking requests.')}
                  </p>
                  <Link href={localePath(lang, '/register') + '?type=organizer'} className="inline-flex px-6 py-3 bg-coral text-white font-medium rounded-xl hover:bg-coral/90 transition-colors">
                    {L('أنشئ معرضك كمنظم', 'Create an exhibition')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-20 bg-secondary-bg">
          <div className="container mx-auto px-4 md:px-6">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl font-bold text-primary-dark mb-4">{L('مميزات المنصة', 'What you can do')}</h2>
              <p className="text-foreground">{L('كل ما تحتاجه لحجز بوث أو تنظيم معرض.', 'Everything you need to book a booth or run an exhibition.')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-border flex items-start gap-4 hover:-translate-y-1 hover:shadow-lg transition-all">
                <div className="p-3 bg-light-blue-bg text-primary rounded-xl shrink-0">
                  <LayoutDashboard size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary-dark mb-2">{L('إدارة المعارض من مكان واحد', 'Manage exhibitions in one place')}</h3>
                  <p className="text-sm text-foreground leading-relaxed">{L('أضف تفاصيل المعرض وتواريخه ومكانه، وعدّلها في أي وقت.', 'Add the details, dates and venue, and update them any time.')}</p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-border flex items-start gap-4 hover:-translate-y-1 hover:shadow-lg transition-all">
                <div className="p-3 bg-coral/10 text-coral rounded-xl shrink-0">
                  <MapPin size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary-dark mb-2">{L('مخططات تفاعلية للبوثات', 'Interactive booth plans')}</h3>
                  <p className="text-sm text-foreground leading-relaxed">{L('يرى العارض القاعة ويختار البوث بالضغط عليه، ويعرف المتاح من المحجوز مباشرة.', 'Exhibitors see the hall, tap a booth to choose it, and see what\'s taken at a glance.')}</p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-border flex items-start gap-4 hover:-translate-y-1 hover:shadow-lg transition-all">
                <div className="p-3 bg-green-50 text-green-600 rounded-xl shrink-0">
                  <MousePointerClick size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary-dark mb-2">{L('حجز بلا تعارض', 'No double bookings')}</h3>
                  <p className="text-sm text-foreground leading-relaxed">{L('يصل الطلب للمنظم ليقبله أو يرفضه، ولا يُحجز البوث نفسه مرتين.', 'Each request goes to the organizer to accept or decline, and a booth can\'t be booked twice.')}</p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-border flex items-start gap-4 hover:-translate-y-1 hover:shadow-lg transition-all">
                <div className="p-3 bg-purple-50 text-purple-600 rounded-xl shrink-0">
                  <BarChart3 size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary-dark mb-2">{L('متابعة الإشغال', 'Track occupancy')}</h3>
                  <p className="text-sm text-foreground leading-relaxed">{L('يرى المنظم نسبة الإشغال وقيمة الحجوزات لكل معرض.', 'Organizers see occupancy and booking value for each exhibition.')}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <CTASection />
      </main>

      <Footer />
    </div>
  );
}
