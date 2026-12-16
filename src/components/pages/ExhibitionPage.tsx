import { pageAlternates } from '@/lib/seo';
import { categoryLabel } from '@/lib/categories';
import { cityLabel } from '@/lib/saudi-regions';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { localePath, tr, fmtDate, type Lang } from '@/lib/i18n';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import Floorplan from '@/components/hall/Floorplan';
import { MapPin, Calendar, Clock, Info, CheckCircle2, ArrowRight } from 'lucide-react';
import { getExhibitionById } from '@/app/actions/exhibitions';
import { getExhibitionImage } from '@/lib/utils';
import { isBookingClosed } from '@/lib/exhibition-dates';
import { notFound } from 'next/navigation';


// Title, description and image when the exhibition link is shared
export async function exhibitionMetadata(id: string, lang: Lang): Promise<Metadata> {
  const ex = await getExhibitionById(id, { publicOnly: true });
  if (!ex) return { title: tr(lang, 'المعرض غير موجود', 'Exhibition not found') };
  const description = `${cityLabel(ex.city, lang)} · ${ex.venue} · ${fmtDate(lang, ex.start_date)} ${tr(lang, 'إلى', 'to')} ${fmtDate(lang, ex.end_date)}. ${ex.description || ''}`.slice(0, 200);
  const image = getExhibitionImage(ex);
  return {
    title: ex.title,
    description,
    alternates: pageAlternates(`/explore/${id}`, lang),
    openGraph: { title: ex.title, description, images: image ? [{ url: image }] : undefined },
  };
}

export default async function ExhibitionPage({ id, lang }: { id: string; lang: Lang }) {
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const exhibition = await getExhibitionById(id, { publicOnly: true });

  if (!exhibition) {
    notFound();
  }

  // The page is the same for every visitor and cached; the booth panel checks on the
  // visitor's own device whether they manage this exhibition.
  const isOrganizer = false;

  const imageSrc = getExhibitionImage(exhibition);
  const bookingClosed = isBookingClosed(exhibition);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      {/* Hero Banner */}
      <div className="h-64 md:h-80 bg-primary-dark relative overflow-hidden">
        {imageSrc && (
          <Image
            src={imageSrc}
            alt={exhibition.title}
            fill
            className="object-cover opacity-20"
            priority
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-primary-dark via-primary-dark/90 to-primary/80"></div>
        <div className="container mx-auto px-4 md:px-6 relative z-10 h-full flex flex-col justify-end pb-10">
          <div className="flex items-center gap-2 mb-3">
            <Link href={localePath(lang, '/explore')} className="text-blue-200 hover:text-white text-xs flex items-center gap-1">
              <ArrowRight size={14} className="ltr:-scale-x-100" />
              <span>{L('العودة للمعارض', 'Back to exhibitions')}</span>
            </Link>
            <span className="text-blue-300">•</span>
            <span className="bg-white/20 text-white backdrop-blur-md px-3 py-0.5 rounded-full text-xs font-medium w-fit">
              {categoryLabel(exhibition.category, lang)}
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl font-bold text-white mb-3">{exhibition.title}</h1>
          <p className="text-blue-100 max-w-2xl text-sm md:text-base leading-relaxed line-clamp-2">
            {exhibition.description}
          </p>
        </div>
      </div>

      <main className="flex-grow py-12">
        <div className="container mx-auto px-4 md:px-6">
          
          {/* Info Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-12 -mt-20 relative z-20">
            <div className="bg-white p-5 rounded-2xl border border-border shadow-md flex items-center gap-4">
              <div className="w-12 h-12 bg-light-blue-bg text-primary rounded-xl flex items-center justify-center shrink-0">
                <MapPin size={24} />
              </div>
              <div>
                <p className="text-xs text-foreground mb-1">{L('الموقع والمدينة', 'Venue')}</p>
                <p className="font-bold text-primary-dark text-sm">{cityLabel(exhibition.city, lang)} - {exhibition.venue}</p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-border shadow-md flex items-center gap-4">
              <div className="w-12 h-12 bg-light-blue-bg text-primary rounded-xl flex items-center justify-center shrink-0">
                <Calendar size={24} />
              </div>
              <div>
                <p className="text-xs text-foreground mb-1">{L('تاريخ المعرض', 'Dates')}</p>
                <p className="font-bold text-primary-dark text-sm">{fmtDate(lang, exhibition.start_date)} {L('إلى', 'to')} {fmtDate(lang, exhibition.end_date)}</p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-border shadow-md flex items-center gap-4">
              <div className="w-12 h-12 bg-light-blue-bg text-primary rounded-xl flex items-center justify-center shrink-0">
                <Clock size={24} />
              </div>
              <div>
                <p className="text-xs text-foreground mb-1">{L('الحجز', 'Booking')}</p>
                <p className="font-bold text-primary-dark text-sm">{bookingClosed ? L('مغلق، المعرض بدأ', 'Closed, the exhibition has started') : L('مفتوح حتى بداية المعرض', 'Open until the exhibition starts')}</p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-border shadow-md flex items-center gap-4">
              <div className="w-12 h-12 bg-light-blue-bg text-primary rounded-xl flex items-center justify-center shrink-0">
                <Info size={24} />
              </div>
              <div>
                <p className="text-xs text-foreground mb-1">{L('الجهة المنظمة', 'Organizer')}</p>
                <p className="font-bold text-primary-dark text-sm">{exhibition.organization_name || '—'}</p>
              </div>
            </div>
          </div>

          {/* Interactive Floorplan / Booths Section */}
          <div className="mb-16">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-primary-dark mb-1">
                  {exhibition.has_floorplan === false ? L('بوثات المعرض', 'Booths') : L('المخطط التفاعلي للبوثات', 'Interactive booth plan')}
                </h2>
                <p className="text-foreground text-sm">
                  {bookingClosed
                    ? L('انتهى وقت الحجز لأن المعرض بدأ. يمكنك استعراض البوثات فقط.', 'Booking has closed because the exhibition has started. You can still look at the booths.')
                    : exhibition.has_floorplan === false 
                    ? L('اختر البوث المناسب وأرسل طلب الحجز.', 'Pick a booth and send your booking request.') 
                    : L('اختر البوث الأخضر المتاح لإرسال طلب الحجز.', 'Pick an available (green) booth to send a booking request.')}
                </p>
              </div>
              {/* The assistant is Arabic only for now */}
              {lang !== 'en' && (
              <Link href="/ai-assistant" className="text-primary text-xs font-semibold hover:underline flex items-center gap-1.5 self-start sm:self-auto">
                <span>{L('تحتاج مساعدة في اختيار البوث؟ اسأل المساعد', 'Need help choosing? Ask the assistant')}</span>
              </Link>
              )}
            </div>
            
            {/* Interactive Floorplan / Booths List component */}
            <Floorplan 
              exhibitionId={exhibition.id} 
              isOrganizer={isOrganizer} 
              bookingClosed={bookingClosed}
              hasFloorplan={exhibition.has_floorplan !== false} 
              managed={exhibition.booking_management === 'platform'}
            />
          </div>

          {/* Exhibition Details and Guidelines */}
          <div className="bg-white rounded-2xl border border-border p-8 mb-12">
            <h3 className="text-xl font-bold text-primary-dark mb-4">{L('نبذة عن المعرض', 'About this exhibition')}</h3>
            <p className="text-foreground leading-relaxed mb-8 text-sm">
              {exhibition.description}
            </p>

            <h3 className="text-xl font-bold text-primary-dark mb-4">{L('شروط عامة للمشاركة', 'General participation terms')}</h3>
            <ul className="space-y-3 text-sm">
              {[
                L('أن تكون الجهة المشاركة ذات نشاط رسمي متوافق مع موضوع المعرض.', 'The participating business must be officially registered and relevant to the exhibition\'s theme.'),
                L('الالتزام بأوقات تجهيز البوثات وإخلائها المحددة من المنظم.', 'Set up and clear your booth within the times the organizer sets.'),
                L('يمنع التنازل عن البوث أو تأجيره من الباطن لأي جهة أخرى.', 'A booth can\'t be transferred or sublet to anyone else.'),
                L('الحفاظ على نظافة وسلامة مرافق القاعة والتجهيزات الكهربائية المسلمة.', 'Keep the hall\'s facilities and the electrical fittings you receive clean and safe.')
              ].map((term, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle2 size={18} className="text-green-500 shrink-0 mt-0.5" />
                  <span className="text-foreground">{term}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
