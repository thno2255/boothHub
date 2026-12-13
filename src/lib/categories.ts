/**
 * Centralized Taxonomy for Exhibition Categories in Booth Hub
 * 
 * Supports the 10 official categories:
 * 1. تقنية (Technology)
 * 2. عقارات (Real Estate)
 * 3. أغذية (Food)
 * 4. تراث وثقافة (Heritage & Culture)
 * 5. ثقافة وكتب (Culture & Books)
 * 6. صحة (Health)
 * 7. عطور وتجميل (Perfumes & Cosmetics)
 * 8. قهوة ومشروبات (Coffee & Beverages)
 * 9. أزياء وملابس (Fashion & Apparel)
 * 10. علامات تجارية ومنتجات متنوعة (Brands & General Merchandise)
 */

export interface ExhibitionCategoryItem {
  id: string
  name: string
  description: string
  keywords: string[]
  iconName: string
}

export const EXHIBITION_CATEGORIES: ExhibitionCategoryItem[] = [
  {
    id: 'tech',
    name: 'تقنية',
    description: 'معارض التكنولوجيا، الاتصالات، الذكاء الاصطناعي، والحلول الرقمية والإلكترونيات.',
    keywords: ['تقنية', 'تكنولوجيا', 'ذكاء اصطناعي', 'برمجة', 'تطبيقات', 'إلكترونيات', 'حواسيب', 'اتصالات', 'أمن سيبراني', 'حلول رقمية', 'روبوت'],
    iconName: 'Settings'
  },
  {
    id: 'real_estate',
    name: 'عقارات',
    description: 'معارض التطوير العقاري، الإسكان، المقاولات، الهندسة المعمارية، ومواد البناء.',
    keywords: ['عقار', 'عقارات', 'تطوير عقاري', 'إسكان', 'فلل', 'شقق', 'أراضي', 'بناء', 'مقاولات', 'معماري', 'ديكور', 'أثاث'],
    iconName: 'Building2'
  },
  {
    id: 'food',
    name: 'أغذية',
    description: 'معارض المنتجات الغذائية، الصناعات الغذائية، المطاعم، الحلويات، والتمور.',
    keywords: ['أغذية', 'مأكولات', 'مطاعم', 'حلويات', 'تمور', 'كليجا', 'عسل', 'مخبوزات', 'طبخ', 'أطعمة', 'تموين'],
    iconName: 'UtensilsCrossed'
  },
  {
    id: 'heritage_culture',
    name: 'تراث وثقافة',
    description: 'معارض التراث الوطني، الحرف اليدوية، الفلكلور، المقتنيات التاريخية، والمهرجانات التراثية.',
    keywords: ['تراث', 'حرف يدوية', 'فلكلور', 'شعبي', 'تاريخ', 'مقتنيات', 'أصالة', 'تراثية', 'فنون شعبية'],
    iconName: 'Landmark'
  },
  {
    id: 'culture_books',
    name: 'ثقافة وكتب',
    description: 'معارض الكتاب، دور النشر، التعليم، الأدب، الجامعات، والمكتبات والوسائط الثقافية.',
    keywords: ['كتب', 'كتاب', 'نشر', 'دور نشر', 'مؤلفين', 'أدب', 'ثقافة', 'قراءة', 'تعليم', 'مكتبات', 'روايات'],
    iconName: 'BookOpen'
  },
  {
    id: 'health',
    name: 'صحة',
    description: 'معارض الرعاية الصحية، الأجهزة والمستلزمات الطبية، الصيدلة، والتغذية العلاجية واللياقة.',
    keywords: ['صحة', 'طب', 'طبي', 'مستشفيات', 'صيدلة', 'أدوية', 'علاج', 'رعاية صحية', 'عيادات', 'أجهزة طبية', 'لياقة'],
    iconName: 'HeartPulse'
  },
  {
    id: 'perfumes_beauty',
    name: 'عطور وتجميل',
    description: 'معارض العطور الشرقية والفرنسية، العود والبخور، مستحضرات التجميل، والعناية بالبشرة والشعر.',
    keywords: ['عطور', 'عطر', 'عود', 'بخور', 'تجميل', 'مستحضرات تجميل', 'عناية', 'مكياج', 'ميك أب', 'بشرة', 'زيوت عطرية', 'دهن عود'],
    iconName: 'Sparkles'
  },
  {
    id: 'coffee_beverages',
    name: 'قهوة ومشروبات',
    description: 'معارض القهوة المختصة، المحامص، الشاي والمشروبات، وتجهيزات ومكائن المقاهي والضيافة.',
    keywords: ['قهوة', 'مشروبات', 'محامص', 'محمصة', 'كافيه', 'مقاهي', 'باريستا', 'شاي', 'عصائر', 'شوكولاتة', 'ضيافة'],
    iconName: 'Coffee'
  },
  {
    id: 'fashion_apparel',
    name: 'أزياء وملابس',
    description: 'معارض الأزياء والموضة، الملابس والعبايات، المنسوجات والأقمشة، والأحذية والإكسسوارات.',
    keywords: ['أزياء', 'ملابس', 'فساتين', 'عبايات', 'جلابيات', 'أقمشة', 'خياطة', 'منسوجات', 'موضة', 'أحذية', 'حقائب', 'إكسسوارات'],
    iconName: 'Shirt'
  },
  {
    id: 'brands_general',
    name: 'علامات تجارية ومنتجات متنوعة',
    description: 'معارض العلامات التجارية الشاملة، المنتجات الاستهلاكية المتنوعة، الأسواق التجارية، ومشاريع رواد الأعمال.',
    keywords: ['علامات تجارية', 'منتجات متنوعة', 'ماركات', 'تسوق', 'تجزئة', 'معرض عام', 'منتجات استهلاكية', 'مشاريع صغيرة', 'أسر منتجة', 'بضائع'],
    iconName: 'Tag'
  }
]

/**
 * Normalizes legacy category values to standard 10 categories
 * e.g. "ثقافة" -> "ثقافة وكتب"
 */
export function normalizeCategoryName(rawCategory?: string | null): string {
  if (!rawCategory) return 'علامات تجارية ومنتجات متنوعة'
  const trimmed = rawCategory.trim()
  if (trimmed === 'ثقافة') return 'ثقافة وكتب'
  if (trimmed === 'قهوة') return 'قهوة ومشروبات'
  if (trimmed === 'عطور') return 'عطور وتجميل'
  if (trimmed === 'ملابس' || trimmed === 'أزياء') return 'أزياء وملابس'
  if (trimmed === 'تراث') return 'تراث وثقافة'
  if (trimmed === 'عام') return 'علامات تجارية ومنتجات متنوعة'
  
  // Return matched standard name if exact
  const found = EXHIBITION_CATEGORIES.find(c => c.name === trimmed)
  if (found) return found.name

  return trimmed
}

/**
 * Checks if a category name is one of the valid official categories
 */
export function isValidExhibitionCategory(cat: string): boolean {
  return EXHIBITION_CATEGORIES.some(c => c.name === cat) || cat === 'ثقافة'
}

/**
 * Validates that the chosen category does not severely conflict with the exhibition description
 */
export function checkCategoryDescriptionConflict(
  category: string, 
  title: string, 
  description: string
): { hasConflict: boolean; message?: string; suggestedCategory?: string } {
  if (!description || description.trim().length < 15) {
    return { hasConflict: false }
  }

  const textToAnalyze = `${title} ${description}`.toLowerCase()
  const currentCat = normalizeCategoryName(category)

  // Calculate score for each category based on keyword occurrence
  const scores = EXHIBITION_CATEGORIES.map(cat => {
    let score = 0
    for (const kw of cat.keywords) {
      if (textToAnalyze.includes(kw.toLowerCase())) {
        score += kw.length > 4 ? 2 : 1
      }
    }
    return { category: cat.name, score }
  })

  scores.sort((a, b) => b.score - a.score)
  const topMatch = scores[0]
  const currentScore = scores.find(s => s.category === currentCat)?.score || 0

  // If another category has strong keyword presence (score >= 4) and current category has 0 presence, alert user
  if (topMatch && topMatch.score >= 4 && currentScore === 0 && topMatch.category !== currentCat) {
    return {
      hasConflict: true,
      message: `تنبيه: يبدو أن وصف المعرض يركز بشكل كبير على مجال "${topMatch.category}" بينما التصنيف المختار هو "${currentCat}". يُفضل اختيار التصنيف الأنسب لتحسين ترشيحات المساعد الذكي ونتائج البحث.`,
      suggestedCategory: topMatch.category
    }
  }

  return { hasConflict: false }
}

/** English name of a category (falls back to the stored name). */
const CATEGORY_EN: Record<string, string> = {"تقنية": "Technology", "عقارات": "Real estate", "أغذية": "Food", "تراث وثقافة": "Heritage & culture", "ثقافة وكتب": "Culture & books", "صحة": "Health", "عطور وتجميل": "Perfumes & cosmetics", "قهوة ومشروبات": "Coffee & beverages", "أزياء وملابس": "Fashion & apparel", "علامات تجارية ومنتجات متنوعة": "Brands & general merchandise"}
export const categoryLabel = (name: string | null | undefined, lang: 'ar' | 'en') => (lang === 'en' ? CATEGORY_EN[name || ''] || name || '' : name || '')
