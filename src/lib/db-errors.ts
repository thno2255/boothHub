import type { Lang } from '@/lib/i18n'

/**
 * The database raises its errors in Arabic (RAISE EXCEPTION in supabase/migrations). Arabic readers see
 * them as they are; for English readers the known ones are translated here, and any other Arabic text
 * becomes the action's own English fallback, so the English interface never shows Arabic errors.
 * Keep this list in step with the migrations when an error message is added or reworded.
 */
const EXACT: Record<string, string> = {
  // Signing in and accounts
  'المستخدم غير مسجل الدخول': 'Please sign in first.',
  'غير مصرح: يجب تسجيل الدخول أولاً': 'Please sign in first.',
  'غير مصرح: هذه العملية مخصصة لحسابات المنظمين فقط': 'This is for organizer accounts only.',
  'حسابك موقوف من إدارة المنصة': 'Your account has been suspended by the platform.',
  'المستخدم غير موجود': 'User not found.',
  'لا يمكنك إيقاف حسابك': 'You can’t suspend your own account.',
  'لا يمكن إيقاف حساب أدمن': 'A Booth Hub team account can’t be suspended.',
  'اكتب سبب الإيقاف': 'Write the reason for the suspension.',
  // Booking a booth
  'اختر نوع الوثيقة: سجل تجاري، أو وثيقة عمل حر، أو شهادة أسر منتجة': 'Choose a document type: commercial registration, freelance document, or productive family certificate.',
  'ارفع ملف الوثيقة قبل إرسال الطلب': 'Upload your document before sending the request.',
  'ملف الشهادة الضريبية غير صالح': 'The tax certificate file isn’t valid.',
  'ملف وثيقة غير صالح. ارفع الملف من جديد': 'The document file isn’t valid. Please upload it again.',
  'هذا المعرض غير متاح للحجز حالياً': 'This exhibition isn’t open for booking right now.',
  'البوث غير موجود في هذا المعرض': 'This booth isn’t part of this exhibition.',
  'البوث غير متاح حالياً للحجز (تحت الصيانة أو مغلق)': 'This booth isn’t available for booking right now (under maintenance or closed).',
  'عذراً، هذا البوث محجوز بالفعل أو قيد المراجعة': 'Sorry, this booth is already booked or has a request under review.',
  'لا يمكنك حجز بوث في معرض تديره. يمكنك إدارة البوثات والحجوزات من لوحة تحكم المنظم.': 'You can’t book a booth in an exhibition you manage. You can manage booths and bookings from the organizer dashboard.',
  'انتهى وقت الحجز لأن المعرض بدأ': 'Booking has closed because the exhibition has started.',
  // Exhibitions
  'المعرض غير موجود': 'Exhibition not found.',
  'المعرض غير موجود أو محذوف مسبقاً': 'The exhibition doesn’t exist or was already deleted.',
  'ليس لديك صلاحية لحذف هذا المعرض': 'You don’t have permission to delete this exhibition.',
  'لا يمكن نشر المعرض قبل اعتماد جهتك من إدارة المنصة': 'You can publish once the platform approves your organization.',
  'المعرض بانتظار مراجعة إدارة المنصة لوثائقه، ويُنشر بعد الاعتماد': 'The platform is reviewing this exhibition’s documents. It can be published once approved.',
  'أخفت إدارة المنصة هذا المعرض. تواصل معها لإعادة نشره': 'The platform hid this exhibition. Contact us to publish it again.',
  'الإخفاء الإداري تغيّره إدارة المنصة فقط': 'Only the platform can change an administrative hide.',
  'تاريخ بداية المعرض لا يكون في الماضي': 'The start date can’t be in the past.',
  'جهة إدارة الحجوزات لا تتغير بعد اعتماد المعرض. تواصل مع إدارة المنصة': 'Who manages bookings can’t change after the exhibition is approved. Contact the platform.',
  'اسم الجهة المعتمدة يتغير عن طريق إدارة المنصة. راسلنا من صفحة التواصل': 'An approved organization’s name is changed by the platform. Write to us from the contact page.',
  'المعرض ما فيه وثائق مرفوعة': 'This exhibition has no uploaded documents.',
  // Platform decisions
  'الجهة غير موجودة': 'Organization not found.',
  'حالة غير معروفة': 'Unknown status.',
  'حالة اعتماد الجهة تغيّرها إدارة المنصة فقط': 'Only the platform can change an organization’s approval.',
  'مراجعة المعرض من صلاحية إدارة المنصة فقط': 'Only the platform reviews exhibitions.',
  'إيقاف الحسابات من صلاحية إدارة المنصة فقط': 'Only the platform can suspend accounts.',
  'هذا الإجراء لإدارة المنصة فقط': 'This action is for the platform team only.',
  'اكتب سبب الرفض، لأنه يصل للمنظم': 'Write the reason. It is sent to the organizer.',
  'اكتب سبب الرفض أو الإيقاف، لأنه يصل للمنظم': 'Write the reason. It is sent to the organizer.',
  'اكتب سبب الإخفاء، لأنه يصل للمنظم': 'Write the reason for hiding. It is sent to the organizer.',
}

const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^not allowed\b/i, () => 'You don’t have permission for this. Ask the platform owner.'],
  [/^PAYMENT_TERMS\b/, () => 'Payment terms are set by the Booth Hub team.'],
  [/^CANCEL_CUTOFF\b/, () => 'You can cancel up to 7 days before the exhibition starts. Contact the organizer to cancel.'],
  [/^لا يمكن تغيير حالة هذا الحجز من «(.*)» إلى «(.*)»$/, m => `This booking can’t move from “${m[1]}” to “${m[2]}”.`],
  [/^المعرض (.*) ولا يعود للنشر\. أنشئ معرضاً جديداً$/, () => 'This exhibition can’t be published again. Create a new exhibition.'],
  [/^الترخيص ينتهي قبل نهاية المعرض\. ارفع ترخيصاً سارياً حتى (.*)$/, m => `The license expires before the exhibition ends. Upload a license valid until ${m[1]}.`],
  [/^الترخيص ينتهي في (.*) قبل نهاية المعرض الجديدة\. حدّث وثيقة الترخيص أولاً$/, m => `The license expires on ${m[1]}, before the new end date. Update the license document first.`],
]

const ARABIC = /[؀-ۿ]/

/** The database error for this reader: unchanged in Arabic, translated (or the fallback) in English. */
/** Errors the database raises as codes (in English), with the text for each language. */
const CODES: [string, string, string][] = [
  ['confirm after the deposit', 'لا يتأكد هذا الحجز إلا بعد قبول إيصال العربون أو المبلغ كاملاً.', 'This booking is confirmed only once the deposit or full-payment receipt is accepted.'],
  ['PROFILE_INCOMPLETE', 'أكمل ملف جهتك أولاً: جوال التواصل والحساب البنكي والآيبان، من «الإعدادات» في لوحتك.', 'Complete your organization profile first (contact mobile, bank account and IBAN) from Settings in your dashboard.'],
  ['DEPOSIT_PERCENT', 'نسبة العربون من 10% إلى 100%.', 'The deposit must be between 10% and 100%.'],
  ['organizer bank account missing', 'المنظم لم يضف حسابه البنكي بعد، فما يستقبل طلبات حجز الحين. جرّب لاحقاً.', 'The organizer hasn’t added their bank account yet, so requests are closed for now. Please try later.'],
  ['receipt not uploaded', 'ارفع إيصال تحويل العربون قبل إرسال الطلب.', 'Upload the deposit transfer receipt before sending the request.'],
]

export function dbErrorText(message: string | null | undefined, lang: Lang, fallbackEn: string): string {
  const msg = (message || '').trim()
  const code = CODES.find(([key]) => msg.includes(key))
  if (code) return lang === 'en' ? code[2] : code[1]
  if (lang !== 'en') return msg
  if (!msg) return fallbackEn
  if (EXACT[msg]) return EXACT[msg]
  for (const [re, fn] of PATTERNS) {
    const m = msg.match(re)
    if (m) return fn(m)
  }
  return ARABIC.test(msg) ? fallbackEn : msg
}
