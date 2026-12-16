"use client"

import { formatDate } from '@/lib/format';
import { categoryLabel } from '@/lib/categories';
import { cityLabel } from '@/lib/saudi-regions';
import Link from 'next/link';
import { isBookingClosed } from '@/lib/exhibition-dates';
import Image from 'next/image';
import { ArrowLeft, MapPin, Calendar, Store, Settings, UtensilsCrossed, BookOpen, Layers, Building2, Landmark, HeartPulse, Coffee, Shirt, Tag, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLang } from '@/lib/use-lang';
import { localePath, tr, fmtDate } from '@/lib/i18n';
import { Exhibition } from '@/app/actions/exhibitions';

interface FeaturedExhibitionsProps {
  exhibitions: Exhibition[];
}

export default function FeaturedExhibitions({ exhibitions }: FeaturedExhibitionsProps) {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  // Take top 3 exhibitions or display empty message
  const featured = exhibitions.slice(0, 3);

  // Helper to determine the best matching realistic exhibition image
  const getExhibitionImage = (ex: Exhibition, index: number) => {
    if (ex.cover_image_url && (ex.cover_image_url.startsWith('http') || ex.cover_image_url.startsWith('/images/'))) {
      return ex.cover_image_url;
    }
    const id = ex.id || '';
    const title = ex.title?.toLowerCase() || '';
    const cat = ex.category?.toLowerCase() || '';
    if (id === 'e06ecf0a-421d-431a-9fb7-72e2405ff77d' || id === '33333333-3333-3333-3333-333333333333' || title.includes('عقار') || cat.includes('عقار')) {
      return '/images/exhibition-real-estate.jpg';
    }
    if (id === 'd1823810-9069-43fa-bef8-485c95863d98' || id === '44444444-4444-4444-4444-444444444444' || title.includes('قهوة') || title.includes('شوكولاتة')) {
      return '/images/exhibition-coffee.jpg';
    }
    if (title.includes('تقنية') || cat.includes('تقنية')) {
      return '/images/exhibition-tech.jpg';
    }
    if (title.includes('كليجا')) {
      return '/images/exhibition-kleija.jpg';
    }
    if (title.includes('كتاب') || cat.includes('ثقافة')) {
      return '/images/exhibition-book.jpg';
    }
    // Default matching by position
    if (index === 0) return '/images/exhibition-tech.jpg';
    if (index === 1) return '/images/exhibition-kleija.jpg';
    return '/images/exhibition-book.jpg';
  };

  // Helper for category icon
  const getCategoryIcon = (category: string) => {
    if (category.includes('تقنية')) return <Settings size={13} className="text-[#0868E9]" />;
    if (category.includes('عقار')) return <Building2 size={13} className="text-[#0868E9]" />;
    if (category.includes('قهوة') || category.includes('مشروبات')) return <Coffee size={13} className="text-[#0868E9]" />;
    if (category.includes('أغذية')) return <UtensilsCrossed size={13} className="text-[#0868E9]" />;
    if (category.includes('تراث')) return <Landmark size={13} className="text-[#0868E9]" />;
    if (category.includes('ثقافة') || category.includes('كتب')) return <BookOpen size={13} className="text-[#0868E9]" />;
    if (category.includes('صحة')) return <HeartPulse size={13} className="text-[#0868E9]" />;
    if (category.includes('عطور') || category.includes('تجميل')) return <Sparkles size={13} className="text-[#0868E9]" />;
    if (category.includes('أزياء') || category.includes('ملابس')) return <Shirt size={13} className="text-[#0868E9]" />;
    if (category.includes('علامات') || category.includes('منتجات')) return <Tag size={13} className="text-[#0868E9]" />;
    return <Layers size={13} className="text-[#0868E9]" />;
  };

  return (
    <section className="relative py-20 lg:py-28 overflow-hidden bg-gradient-to-b from-[#EEF5FF] via-[#E8F3FF] via-50% to-[#EFF6FF] border-b border-[#E2E8F0]/80">
      
      {/* Decorative ambient geometric accents inspired by Booth Hub official logo */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
        {/* Soft Radial Gradient Lighting directly behind cards */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[110%] h-[85%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.95)_0%,rgba(232,243,255,0.6)_55%,rgba(239,246,255,0.2)_100%)]"></div>

        {/* Top-Right Geometric Blue Polygonal Elements (5%-10% opacity) */}
        <div className="absolute top-[-40px] right-[-40px] w-80 h-80 rounded-[3rem] bg-[#0868E9]/[0.08] rotate-12 blur-sm"></div>
        <div className="absolute top-12 right-12 w-48 h-48 rounded-[2rem] border-2 border-[#0868E9]/[0.10] rotate-45 hidden md:block"></div>
        <div className="absolute top-36 right-32 w-28 h-28 rounded-2xl bg-gradient-to-br from-[#0868E9]/[0.09] to-[#102E70]/[0.05] -rotate-12 hidden lg:block"></div>

        {/* Bottom-Left Geometric Coral Polygonal Elements (5%-10% opacity) */}
        <div className="absolute bottom-[-50px] left-[-50px] w-96 h-96 rounded-[3.5rem] bg-[#FF6D5C]/[0.07] -rotate-12 blur-sm"></div>
        <div className="absolute bottom-16 left-16 w-52 h-52 rounded-[2.25rem] border-2 border-[#FF6D5C]/[0.09] rotate-12 hidden md:block"></div>
        <div className="absolute bottom-40 left-36 w-32 h-32 rounded-2xl bg-gradient-to-tr from-[#FF6D5C]/[0.08] to-[#FF8A80]/[0.04] rotate-45 hidden lg:block"></div>

        {/* Subtle geometric lines and circles adding visual depth (5%-10% opacity) */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.07] stroke-[#0868E9]" xmlns="http://www.w3.org/2000/svg" fill="none">
          <circle cx="20%" cy="30%" r="140" strokeWidth="1.5" strokeDasharray="4 6" />
          <circle cx="80%" cy="70%" r="180" strokeWidth="1.5" strokeDasharray="6 8" />
          <line x1="0" y1="25%" x2="100%" y2="40%" strokeWidth="1" strokeDasharray="10 15" />
          <line x1="0" y1="80%" x2="100%" y2="65%" strokeWidth="1" strokeDasharray="8 12" />
        </svg>

        {/* Subtle polygonal crystal shapes inspired by Booth Hub 3D isometric emblem */}
        <div className="absolute top-1/3 left-6 w-16 h-16 border border-[#0868E9]/[0.09] rotate-45 rounded-xl hidden xl:block"></div>
        <div className="absolute top-2/3 right-8 w-20 h-20 border border-[#FF6D5C]/[0.09] rotate-12 rounded-2xl hidden xl:block"></div>
      </div>

      <div className="container mx-auto px-4 md:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          
          {/* Top Decorative Element: Blue line + Blue dot + Coral line */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <span className="w-8 h-[3px] bg-[#0868E9] rounded-full"></span>
            <span className="w-2 h-2 rounded-full bg-[#0868E9]"></span>
            <span className="w-8 h-[3px] bg-[#FF6D5C] rounded-full"></span>
          </div>

          {/* Heading: Alexandria Bold */}
          <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-bold leading-tight tracking-tight mb-3">
            <span className="text-[#102E70]">{L('اكتشف المعارض ', 'Discover ')}</span>
            <span className="text-[#0868E9]">{L('المتاحة', 'open exhibitions')}</span>
          </h2>

          {/* Subtitle */}
          <p className="text-[#71809D] text-base sm:text-[17px] leading-relaxed">
            {L('تصفح المعارض الحالية واختر المساحة التي تناسب نشاطك التجاري.', 'See what\'s open now and pick the space that suits your business.')}
          </p>
        </div>

        {/* Exhibitions Cards Grid */}
        {featured.length === 0 ? (
          <div className="text-center py-16 bg-white border border-[#E2E8F0] rounded-3xl p-8 max-w-md mx-auto shadow-sm">
            <Store className="w-12 h-12 text-[#65789A] mx-auto mb-3 opacity-60" />
            <p className="text-lg font-bold text-[#102E70] mb-1">{L('لا توجد معارض متاحة حاليًا.', 'No exhibitions are open right now.')}</p>
            <p className="text-sm text-[#71809D]">{L('تظهر المعارض هنا فور نشرها.', 'Exhibitions appear here as soon as they\'re published.')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
            {featured.map((ex, index) => {
              const imageSrc = getExhibitionImage(ex, index);
              const available = ex.available_booths ?? 0;
              const bookingClosed = isBookingClosed(ex);
                const isSoldOut = bookingClosed || available === 0;
                const unavailableLabel = bookingClosed ? L('الحجز مغلق', 'Booking closed') : L('مكتمل الحجز', 'Fully booked');

              return (
                <motion.div
                  key={ex.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.12 }}
                  className="bg-white border border-[#E2E8F0] rounded-[1.75rem] overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 group flex flex-col h-full"
                >
                  {/* Top Image Section (240px height) */}
                  <div className="relative h-[240px] w-full overflow-hidden bg-slate-100">
                    <Image
                      src={imageSrc}
                      alt={ex.title}
                      fill
                      className="object-cover object-center transform group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />

                    {/* Gradient shade overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none"></div>

                    {/* Badges: category at the start, availability at the end. They wrap instead of overlapping (English labels are longer) */}
                    <div className="absolute top-4 inset-x-4 z-10 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 bg-white/95 backdrop-blur-md text-[#102E70] border border-white/70 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-md shadow-black/5">
                        {getCategoryIcon(ex.category)}
                        <span>{categoryLabel(ex.category, lang)}</span>
                      </span>
                    </div>

                    <div className="shrink-0">
                      {isSoldOut ? (
                        <span className="inline-flex items-center gap-1.5 bg-[#FF6D5C] text-white px-3.5 py-1.5 rounded-full text-xs font-bold shadow-md shadow-[#FF6D5C]/30">
                          <span>{unavailableLabel}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 bg-[#10B981] text-white px-3.5 py-1.5 rounded-full text-xs font-bold shadow-md shadow-[#10B981]/30">
                          <Store size={13} className="shrink-0" />
                          <span>{lang === 'en' ? `${available} ${available === 1 ? 'booth' : 'booths'} available` : `${available} بوث متاح`}</span>
                        </span>
                      )}
                    </div>
                    </div>
                  </div>

                  {/* Card Content Details */}
                  <div className="p-6 sm:p-7 flex flex-col flex-grow text-start">
                    
                    {/* Exhibition Title */}
                    <h3 className="text-xl sm:text-[22px] font-bold text-[#102E70] mb-5 tracking-tight line-clamp-1">
                      {ex.title}
                    </h3>

                    {/* Key Attributes */}
                    <div className="space-y-3 mb-6 mt-auto">
                      
                      {/* Location */}
                      <div className="flex items-center gap-2.5 text-sm text-[#71809D]">
                        <MapPin size={17} className="text-[#0868E9] shrink-0" />
                        <span className="truncate font-medium">{cityLabel(ex.city, lang)} - {ex.venue}</span>
                      </div>

                      {/* Dates */}
                      <div className="flex items-center gap-2.5 text-sm text-[#71809D]">
                        <Calendar size={17} className="text-[#0868E9] shrink-0" />
                        <span className="truncate font-medium">{fmtDate(lang, ex.start_date)} {lang === 'en' ? 'to' : 'إلى'} {fmtDate(lang, ex.end_date)}</span>
                      </div>

                      {/* Booths Count */}
                      <div className="flex items-center gap-2.5 text-sm text-[#71809D]">
                        <Store size={17} className="text-[#0868E9] shrink-0" />
                        <span className="font-medium">
                          {isSoldOut ? unavailableLabel : lang === 'en' ? `${available} ${available === 1 ? 'booth' : 'booths'} available` : `${available} بوث متاح`}
                        </span>
                      </div>
                    </div>

                    {/* Action Button: Explore Floorplan & Details */}
                    <Link
                      href={localePath(lang, `/explore/${ex.id}`)}
                      className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 bg-[#0868E9] text-white font-bold rounded-2xl text-sm sm:text-[15px] hover:bg-[#0759c9] hover:shadow-lg hover:shadow-[#0868E9]/25 active:translate-y-0 hover:-translate-y-0.5 transition-all duration-200 group/btn mt-auto"
                    >
                      <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center shrink-0 group-hover/btn:bg-white/25 transition-colors">
                        <ArrowLeft size={14} className="transform group-hover/btn:-translate-x-0.5 ltr:-scale-x-100 ltr:group-hover/btn:translate-x-0.5 transition-transform" />
                      </span>
                      <span>{L('استعراض المخطط والتفاصيل', 'View plan and details')}</span>
                    </Link>

                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Bottom Link: View all available exhibitions */}
        <div className="mt-14 flex items-center justify-center">
          <div className="flex items-center gap-4 w-full max-w-xl justify-center">
            <span className="h-px bg-gradient-to-l from-[#0868E9]/25 to-transparent flex-grow"></span>
            <Link
              href={localePath(lang, '/explore')}
              className="inline-flex items-center gap-2 text-[#0868E9] hover:text-[#102E70] font-semibold text-base transition-colors group shrink-0"
            >
              <span>{L('عرض جميع المعارض المتاحة', 'See all exhibitions')}</span>
              <ArrowLeft size={17} className="transform group-hover:-translate-x-1 ltr:-scale-x-100 ltr:group-hover:translate-x-1 transition-transform duration-200" />
            </Link>
            <span className="h-px bg-gradient-to-r from-[#0868E9]/25 to-transparent flex-grow"></span>
          </div>
        </div>

      </div>
    </section>
  );
}
