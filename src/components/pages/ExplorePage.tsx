import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import Image from 'next/image';
import { Search, MapPin, Calendar, Filter, ArrowLeft, Store, Sparkles, Settings, UtensilsCrossed, BookOpen, Layers, Building2, Landmark, HeartPulse, Coffee, Shirt, Tag, MessageCircle } from 'lucide-react';
import { getExhibitions, Exhibition } from '@/app/actions/exhibitions';
import { isBookingClosed } from '@/lib/exhibition-dates';
import { getExhibitionImage } from '@/lib/utils';
import { SAUDI_REGIONS, REGION_EN, CITY_EN, cityLabel } from '@/lib/saudi-regions';
import { EXHIBITION_CATEGORIES, categoryLabel } from '@/lib/categories';

// Helper for category icon matching the homepage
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

import { localePath, tr, fmtDate, type Lang } from '@/lib/i18n';

/** Exhibitions list, shared by /explore and /en/explore. */
export default async function ExplorePage({
  searchParams,
  lang,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
  lang: Lang
}) {
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const resolvedParams = await searchParams;
  const search = typeof resolvedParams.search === 'string' ? resolvedParams.search : undefined;
  const city = typeof resolvedParams.city === 'string' ? resolvedParams.city : undefined;
  const category = typeof resolvedParams.category === 'string' ? resolvedParams.category : undefined;

  const exhibitions = await getExhibitions({
    search,
    city,
    category
  });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-grow py-12 lg:py-20 relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#F4F8FE] to-[#EAF3FF]">
        {/* Multi-layered Ambient Background Decorations */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-0">
          {/* 1. Header Title Radiant Glow */}
          <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[620px] h-[340px] bg-gradient-to-tr from-[#0868E9]/15 via-[#0868E9]/10 to-[#FF6B61]/5 rounded-full blur-3xl animate-pulse-glow"></div>

          {/* 2. Top-Right Geometric circles & brand motif */}
          <div className="absolute top-16 right-[-4%] w-80 h-80 rounded-full border border-[#0868E9]/15 border-dashed animate-float-slow"></div>
          <div className="absolute top-28 right-[4%] w-48 h-48 rounded-full border border-[#0868E9]/10"></div>
          <div className="absolute top-44 right-[10%] w-3 h-3 rounded-full bg-[#0868E9]/25"></div>
          <div className="absolute top-36 right-[12%] w-2 h-2 rounded-full bg-[#FF6B61]/35"></div>

          {/* 3. Top-Left Geometric circles & subtle coral glow */}
          <div className="absolute top-20 left-[-4%] w-88 h-88 rounded-full border border-[#0868E9]/10 animate-drift-slow"></div>
          <div className="absolute top-32 left-[3%] w-60 h-60 bg-[#FF6B61]/[0.03] rounded-full blur-2xl"></div>
          <div className="absolute top-48 left-[8%] w-3.5 h-3.5 rounded-full bg-[#FF6B61]/30"></div>
          <div className="absolute top-56 left-[6%] w-2 h-2 rounded-full bg-[#0868E9]/30"></div>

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

          {/* 5. Ambient glow behind Search & Filter */}
          <div className="absolute top-[380px] left-1/2 -translate-x-1/2 w-[850px] h-[180px] bg-[#0868E9]/[0.05] rounded-full blur-3xl"></div>

          {/* 6. Flank geometric shapes & soft glow behind Cards section */}
          <div className="absolute bottom-28 right-[-6%] w-96 h-96 rounded-[3.5rem] border border-[#0868E9]/10 rotate-12 animate-float-slow"></div>
          <div className="absolute bottom-20 right-[2%] w-72 h-72 bg-[#0868E9]/[0.05] rounded-full blur-3xl"></div>
          <div className="absolute bottom-40 left-[-6%] w-96 h-96 rounded-full border border-[#0868E9]/10 border-dashed animate-drift-slow"></div>
          <div className="absolute bottom-16 left-[2%] w-80 h-80 bg-[#EAF3FF] rounded-full blur-2xl"></div>
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-[1100px] h-[360px] bg-gradient-to-t from-[#0868E9]/[0.04] to-transparent rounded-full blur-3xl"></div>
        </div>

        <div className="container mx-auto px-4 md:px-8 relative z-10 max-w-7xl">
          
          {/* Header Title Section */}
          <div className="mb-10 lg:mb-14 text-center max-w-3xl mx-auto relative">
            {/* Gradient Title */}
            <h1 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">
              <span className="bg-gradient-to-r from-[#102E70] via-[#0868E9] to-[#102E70] bg-clip-text text-transparent drop-shadow-sm">
                {L('استكشف المعارض', 'Exhibitions')}
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-[#71809D] text-base md:text-lg leading-relaxed max-w-2xl mx-auto font-medium">
              {L('اكتشف المعارض القادمة، واستعرض المساحات المتاحة، واختر البوث المناسب لنشاطك التجاري.', 'Upcoming exhibitions in Saudi Arabia. See the available space and pick the booth that suits your business.')}
            </p>
          </div>

          {/* Search & Filters Form Card (Glassmorphism layer with soft glow) */}
          <div className="bg-white/85 backdrop-blur-xl p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#0868E9]/15 shadow-xl shadow-[#0868E9]/[0.05] ring-1 ring-[#0868E9]/10 hover:shadow-2xl hover:shadow-[#0868E9]/10 transition-all duration-300 mb-8 max-w-5xl mx-auto">
            <form method="GET" action={localePath(lang, '/explore')} className="flex flex-col md:flex-row gap-3 sm:gap-4">
              {/* Search input */}
              <div className="flex-1 relative">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-[#71809D]" size={20} />
                <input 
                  type="text" 
                  name="search"
                  defaultValue={search || ''}
                  placeholder={L('ابحث باسم المعرض...', 'Search by exhibition name…')}
                  aria-label={L('ابحث باسم المعرض', 'Search by exhibition name')} 
                  className="w-full pl-4 pr-12 py-3.5 bg-white/90 border border-[#E2E8F0] rounded-xl sm:rounded-2xl text-sm focus:outline-none focus:border-[#0868E9] focus:bg-white focus:ring-2 focus:ring-[#0868E9]/15 transition-all text-start font-medium text-[#102E70] placeholder:text-[#94A3B8]"
                />
              </div>

              {/* Select filters & Button */}
              <div className="flex flex-wrap sm:flex-nowrap gap-3">
                <select 
                  name="city"
                  aria-label={L('المدينة أو المنطقة', 'City or region')}
                  defaultValue={city || 'المدينة'}
                  className="px-4 py-3.5 bg-white/90 border border-[#E2E8F0] rounded-xl sm:rounded-2xl text-sm focus:outline-none focus:border-[#0868E9] focus:bg-white focus:ring-2 focus:ring-[#0868E9]/15 transition-all min-w-[140px] font-semibold text-[#102E70] cursor-pointer"
                >
                  <option value="المدينة">{L('كل المدن والمناطق', 'All cities')}</option>
                  <optgroup label={L('المدن والمناطق الشائعة', 'Popular cities and regions')}>
                    <option value="القصيم">{L('القصيم (المنطقة كاملة)', 'Qassim (whole region)')}</option>
                    {['بريدة', 'عنيزة', 'الرياض', 'جدة', 'الدمام', 'مكة المكرمة', 'المدينة المنورة', 'الخبر', 'الأحساء', 'أبها', 'تبوك', 'حائل', 'جازان', 'نجران'].map(c => (
                      <option key={c} value={c}>{L(c, CITY_EN[c] || c)}</option>
                    ))}
                  </optgroup>
                  {SAUDI_REGIONS.map((region) => (
                    <optgroup key={region.id} label={L(region.name, `${REGION_EN[region.id] || region.shortName} region`)}>
                      <option value={region.shortName}>{L(`${region.shortName} (المنطقة كاملة)`, `${REGION_EN[region.id] || region.shortName} (whole region)`)}</option>
                      {region.cities.map((c) => (
                        <option key={c} value={c}>
                          {L(c, CITY_EN[c] || c)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                <select 
                  name="category"
                  aria-label={L('تصنيف المعرض', 'Exhibition category')}
                  defaultValue={category || 'النوع'}
                  className="px-4 py-3.5 bg-white/90 border border-[#E2E8F0] rounded-xl sm:rounded-2xl text-sm focus:outline-none focus:border-[#0868E9] focus:bg-white focus:ring-2 focus:ring-[#0868E9]/15 transition-all min-w-[130px] font-semibold text-[#102E70] cursor-pointer"
                >
                  <option value="النوع">{L('كل التصنيفات', 'All categories')}</option>
                  {EXHIBITION_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {categoryLabel(cat.name, lang)}
                    </option>
                  ))}
                </select>

                <button 
                  type="submit" 
                  className="px-8 py-3.5 bg-[#0868E9] hover:bg-[#0759c9] text-white rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 transition-all duration-200 font-bold text-sm shadow-md shadow-[#0868E9]/25 hover:shadow-lg hover:shadow-[#0868E9]/35 active:scale-[0.98] shrink-0"
                >
                  <Filter size={18} />
                  <span>{L('تصفية', 'Filter')}</span>
                </button>
              </div>
            </form>
          </div>

          {/* AI Assistant Banner Card. The assistant is Arabic only for now, so English visitors don't see it */}
          {lang !== 'en' && (
          <div className="mb-12 max-w-5xl mx-auto bg-gradient-to-r from-white/95 via-[#EFF6FF]/95 to-[#EAF3FF]/90 backdrop-blur-md p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#0868E9]/25 flex flex-col md:flex-row items-center justify-between gap-5 shadow-lg shadow-[#0868E9]/[0.06] hover:shadow-xl hover:shadow-[#0868E9]/[0.1] transition-all duration-300 relative overflow-hidden group/ai">
            {/* Subtle brand geometric corner motif */}
            <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-[#0868E9]/10 to-transparent rounded-br-full pointer-events-none -z-0"></div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-[#FF6B61]/[0.06] rounded-full blur-xl pointer-events-none -z-0"></div>

            <div className="flex items-center gap-4 text-start relative z-10">
              {/* Icon container with soft radiant glow */}
              <div className="relative shrink-0">
                <div className="w-12 h-12 rounded-2xl bg-[#0868E9] text-white flex items-center justify-center shadow-md shadow-[#0868E9]/30 shrink-0">
                  <MessageCircle size={22} className="text-white" />
                </div>
              </div>

              <div>
                <h3 className="font-bold text-[#102E70] text-base sm:text-lg mb-1">
                  {L('تحتاج مساعدة في اختيار المعرض المناسب؟', 'Not sure which exhibition fits?')}
                </h3>
                <p className="text-[#71809D] text-xs sm:text-sm font-medium leading-relaxed">
                  {L('يساعدك مساعد بوث هب الذكي في اكتشاف المعارض والمساحات التي تناسب نشاطك التجاري.', 'The Booth Hub assistant suggests exhibitions and spaces that match your business.')}
                </p>
              </div>
            </div>

            <Link 
              href="/ai-assistant" 
              className="px-6 py-3 bg-[#0868E9] hover:bg-[#0759c9] text-white rounded-xl sm:rounded-2xl text-sm font-bold shadow-md shadow-[#0868E9]/20 hover:shadow-lg hover:shadow-[#0868E9]/30 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center gap-2.5 shrink-0 group relative z-10"
            >
              <MessageCircle size={16} className="text-[#FF6D5C]" />
              <span>{L('تحدث مع المساعد', 'Ask the assistant')}</span>
            </Link>
          </div>
          )}

          {/* Results Grid - 3 cards in one row on large screens */}
          {exhibitions.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm max-w-lg mx-auto">
              <Store size={48} className="mx-auto text-[#71809D] mb-4 opacity-50" />
              <h3 className="font-bold text-xl text-[#102E70] mb-2">{L('لا توجد معارض مطابقة', 'No matching exhibitions')}</h3>
              <p className="text-[#71809D] text-sm mb-6">{L('جرب تغيير معايير البحث أو اختيار مدينة وتصنيف مختلفين.', 'Try another search, city or category.')}</p>
              <Link href={localePath(lang, '/explore')} className="px-6 py-3 bg-[#0868E9] text-white rounded-xl text-sm font-bold shadow-sm inline-block">
                {L('إعادة ضبط البحث', 'Clear filters')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
              {exhibitions.map((ex, index) => {
                const imageSrc = getExhibitionImage(ex, index);
                const available = ex.available_booths ?? 0;
                const bookingClosed = isBookingClosed(ex);
                const isSoldOut = bookingClosed || available === 0;
                const unavailableLabel = bookingClosed ? L('الحجز مغلق', 'Booking closed') : L('مكتمل الحجز', 'Fully booked');

                return (
                  <div 
                    key={ex.id} 
                    className="bg-white border border-[#E2E8F0] rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl hover:shadow-[#0868E9]/10 hover:-translate-y-2 transition-all duration-300 group flex flex-col h-full text-start"
                  >
                    {/* Top Image Section (250px height) */}
                    <div className="relative h-[250px] w-full overflow-hidden bg-slate-100">
                      <Image
                        src={imageSrc}
                        alt={ex.title}
                        fill
                        className="object-cover object-center transform group-hover:scale-105 transition-transform duration-700 ease-out"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />

                      {/* Gradient shade overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/5 to-transparent pointer-events-none"></div>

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
                    <div className="p-6 sm:p-7 flex flex-col flex-grow">
                      
                      {/* Exhibition Title */}
                      <h3 className="text-xl sm:text-[22px] font-bold text-[#102E70] mb-5 tracking-tight group-hover:text-[#0868E9] transition-colors line-clamp-1">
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
                        className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 bg-[#0868E9] text-white font-bold rounded-2xl text-sm sm:text-base hover:bg-[#0759c9] hover:shadow-lg hover:shadow-[#0868E9]/30 active:translate-y-0 hover:-translate-y-0.5 transition-all duration-200 group/btn mt-auto"
                      >
                        <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center shrink-0 group-hover/btn:bg-white/25 transition-colors">
                          <ArrowLeft size={14} className="transform group-hover/btn:-translate-x-0.5 ltr:-scale-x-100 ltr:group-hover/btn:translate-x-0.5 transition-transform" />
                        </span>
                        <span>{L('استعراض المخطط والتفاصيل', 'View plan and details')}</span>
                      </Link>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
