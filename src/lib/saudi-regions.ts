/**
 * قائمة المناطق والمدن السعودية المعتمدة - بوث هب | Booth Hub
 * تغطي كافة المناطق الإدارية الـ 13 وكافة المدن والمحافظات السعودية
 */

export interface SaudiRegion {
  id: string;
  name: string;
  shortName: string;
  cities: string[];
}

export const SAUDI_REGIONS: SaudiRegion[] = [
  {
    id: 'qassim',
    name: 'منطقة القصيم',
    shortName: 'القصيم',
    cities: [
      'بريدة',
      'عنيزة',
      'الرس',
      'المذنب',
      'البكيرية',
      'البدائع',
      'الأسياح',
      'رياض الخبراء',
      'عيون الجواء',
      'الشماسية',
      'النبهانية',
      'عقلة الصقور',
      'ضرية',
    ],
  },
  {
    id: 'riyadh',
    name: 'منطقة الرياض',
    shortName: 'الرياض',
    cities: [
      'الرياض',
      'الخرج',
      'الدرعية',
      'المجمعة',
      'الدوادمي',
      'وادي الدواسر',
      'الزلفي',
      'شقراء',
      'حوطة بني تميم',
      'الأفلاج',
      'الغاط',
      'عفيف',
      'القويعية',
      'رماح',
      'ثادق',
      'حريملاء',
      'الحريق',
      'مرات',
      'السليل',
      'الرين',
    ],
  },
  {
    id: 'makkah',
    name: 'منطقة مكة المكرمة',
    shortName: 'مكة المكرمة',
    cities: [
      'مكة المكرمة',
      'جدة',
      'الطائف',
      'القنفذة',
      'رابغ',
      'الليث',
      'خليص',
      'الجموم',
      'تربة',
      'رنية',
      'الخرمة',
      'أضم',
      'العرضيات',
      'الكامل',
      'ميسان',
      'بحرة',
    ],
  },
  {
    id: 'eastern',
    name: 'المنطقة الشرقية',
    shortName: 'المنطقة الشرقية',
    cities: [
      'الدمام',
      'الخبر',
      'الظهران',
      'الأحساء',
      'الجبيل',
      'القطيف',
      'حفر الباطن',
      'الخفجي',
      'رأس تنورة',
      'بقيق',
      'النعيرية',
      'قرية العليا',
      'العديد',
    ],
  },
  {
    id: 'madinah',
    name: 'منطقة المدينة المنورة',
    shortName: 'المدينة المنورة',
    cities: [
      'المدينة المنورة',
      'ينبع',
      'العلا',
      'بدر',
      'الحناكية',
      'مهد الذهب',
      'خيبر',
      'العيص',
      'وادي الفرع',
    ],
  },
  {
    id: 'asir',
    name: 'منطقة عسير',
    shortName: 'عسير',
    cities: [
      'أبها',
      'خميس مشيط',
      'أحد رفيدة',
      'محايل عسير',
      'بيشة',
      'النماص',
      'تنومة',
      'بارق',
      'رجال ألمع',
      'سراة عبيدة',
      'ظهران الجنوب',
      'بلقرن',
      'المجاردة',
      'طريب',
      'البرك',
      'تثليث',
    ],
  },
  {
    id: 'tabuk',
    name: 'منطقة تبوك',
    shortName: 'تبوك',
    cities: [
      'تبوك',
      'ضباء',
      'الوجه',
      'تيماء',
      'أملج',
      'حقل',
      'البدع',
    ],
  },
  {
    id: 'hail',
    name: 'منطقة حائل',
    shortName: 'حائل',
    cities: [
      'حائل',
      'بقعاء',
      'الغزالة',
      'الشنان',
      'الشملي',
      'سميراء',
      'موقق',
      'الحائط',
      'السليمي',
    ],
  },
  {
    id: 'northern_borders',
    name: 'منطقة الحدود الشمالية',
    shortName: 'الحدود الشمالية',
    cities: [
      'عرعر',
      'رفحاء',
      'طريف',
      'العويقيلة',
    ],
  },
  {
    id: 'jazan',
    name: 'منطقة جازان',
    shortName: 'جازان',
    cities: [
      'جازان',
      'صبيا',
      'أبو عريش',
      'صامطة',
      'بيش',
      'الدرب',
      'فيفا',
      'فرسان',
      'الدائر',
      'العارضة',
      'ضمد',
      'أحد المسارحة',
      'الطوال',
      'هروب',
      'الريث',
      'العيدابي',
    ],
  },
  {
    id: 'najran',
    name: 'منطقة نجران',
    shortName: 'نجران',
    cities: [
      'نجران',
      'شرورة',
      'حبونا',
      'بدر الجنوب',
      'يدمة',
      'ثار',
      'خباش',
    ],
  },
  {
    id: 'baha',
    name: 'منطقة الباحة',
    shortName: 'الباحة',
    cities: [
      'الباحة',
      'بلجرشي',
      'المندق',
      'المخواة',
      'قلوة',
      'العقيق',
      'الحجرة',
      'غامد الزناد',
      'بني حسن',
    ],
  },
  {
    id: 'jawf',
    name: 'منطقة الجوف',
    shortName: 'الجوف',
    cities: [
      'سكاكا',
      'القريات',
      'دومة الجندل',
      'طبرجل',
    ],
  },
];

/**
 * قائمة المدن الأكثر طلباً لعرضها في مقدمة القوائم السريعة
 */
export const POPULAR_CITIES = [
  'الرياض',
  'جدة',
  'بريدة',
  'الدمام',
  'مكة المكرمة',
  'المدينة المنورة',
  'الخبر',
  'الأحساء',
  'عنيزة',
  'أبها',
  'تبوك',
  'حائل',
  'جازان',
  'نجران',
  'سكاكا',
  'عرعر',
  'الباحة',
];

/**
 * قائمة فريدة لجميع المدن مرتبة أبجدياً
 */
export const ALL_SAUDI_CITIES: string[] = Array.from(
  new Set(SAUDI_REGIONS.flatMap((region) => region.cities))
).sort((a, b) => a.localeCompare(b, 'ar'));

/** English names for the explore filter. Stored values stay Arabic. */
export const REGION_EN: Record<string, string> = {
  qassim: 'Qassim', riyadh: 'Riyadh', makkah: 'Makkah', eastern: 'Eastern Province', madinah: 'Madinah',
  asir: 'Asir', tabuk: 'Tabuk', hail: 'Hail', northern_borders: 'Northern Borders', jazan: 'Jazan',
  najran: 'Najran', baha: 'Al Baha', jawf: 'Al Jouf',
}
export const CITY_EN: Record<string, string> = {
  'بريدة': 'Buraydah', 'عنيزة': 'Unaizah', 'الرياض': 'Riyadh', 'جدة': 'Jeddah', 'الدمام': 'Dammam',
  'مكة المكرمة': 'Makkah', 'المدينة المنورة': 'Madinah', 'الخبر': 'Khobar', 'الأحساء': 'Al Ahsa',
  'أبها': 'Abha', 'تبوك': 'Tabuk', 'حائل': 'Hail', 'جازان': 'Jazan', 'نجران': 'Najran',
}

/** A city or region name for display: English when known, else as stored. */
export function cityLabel(city: string | null | undefined, lang: 'ar' | 'en'): string {
  const c = city || ''
  if (lang !== 'en') return c
  if (CITY_EN[c]) return CITY_EN[c]
  const region = SAUDI_REGIONS.find(r => r.shortName === c)
  return (region && REGION_EN[region.id]) || c
}
