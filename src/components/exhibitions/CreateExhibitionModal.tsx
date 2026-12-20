"use client"

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Plus, 
  X, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  MapPin, 
  Layers, 
  LayoutList, 
  ArrowLeft, 
  ArrowRight,
  Sparkles,
  Check,
  ScanSearch,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createExhibition, updateExhibition, resubmitExhibitionDocuments } from '@/app/actions/exhibitions';
import { todayInRiyadh } from '@/lib/exhibition-dates';
import ExhibitionDocumentsFields from '@/components/exhibitions/ExhibitionDocumentsFields';
import { registerExhibitionPlanMode } from '@/app/actions/floorplan';
import { SAUDI_REGIONS, REGION_EN, cityLabel } from '@/lib/saudi-regions';
import { EXHIBITION_CATEGORIES, checkCategoryDescriptionConflict, categoryLabel } from '@/lib/categories';
import HallDesigner from '@/components/hall/HallDesigner';
import { normalizeLayout } from '@/lib/hall-layout';
import BoothsListEditor from '@/components/hall/BoothsListEditor';
import ImageUploadArea from '@/components/forms/ImageUploadArea';
import { dirOf, tr } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';

type WizardStep = 'basic' | 'choose_method' | 'interactive_floorplan' | 'list_booths';

/** onBlocked: set while the organizer's profile is incomplete; the button then sends them to complete it. */
export default function CreateExhibitionModal({ onBlocked }: { onBlocked?: () => void } = {}) {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [startDate, setStartDate] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  // Wizard Step: 'basic' -> 'choose_method' -> 'interactive_floorplan' OR 'list_booths'
  const [step, setStep] = useState<WizardStep>('basic');
  const [management, setManagement] = useState<'organizer' | 'platform'>('organizer');
  const [selectedMethod, setSelectedMethod] = useState<'floorplan' | 'list' | 'image'>('floorplan');
  const [createdExhibitionId, setCreatedExhibitionId] = useState<string | null>(null);
  const [createdExhibitionTitle, setCreatedExhibitionTitle] = useState<string>('');
  const [categoryWarning, setCategoryWarning] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('تقنية');

  // Region and City States
  const [selectedRegionId, setSelectedRegionId] = useState<string>('qassim');
  const currentRegion = SAUDI_REGIONS.find((r) => r.id === selectedRegionId) || SAUDI_REGIONS[0];
  const [selectedCity, setSelectedCity] = useState<string>('بريدة');

  const handleRegionChange = (newRegionId: string) => {
    setSelectedRegionId(newRegionId);
    const reg = SAUDI_REGIONS.find((r) => r.id === newRegionId);
    if (reg && reg.cities.length > 0) {
      setSelectedCity(reg.cities[0]);
    }
  };

  const handleBasicSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set('city', selectedCity);
    formData.set('region', currentRegion.shortName);

    const titleVal = (formData.get('title') as string) || L('معرض جديد', 'New exhibition');
    const descVal = (formData.get('description') as string) || '';
    const catVal = (formData.get('category') as string) || selectedCategory;

    const conflict = checkCategoryDescriptionConflict(catVal, titleVal, descVal);
    if (conflict.hasConflict && conflict.message) {
      setCategoryWarning(lang === 'en'
        ? `Heads up: the description seems to focus on "${categoryLabel(conflict.suggestedCategory, 'en')}" while the chosen category is "${categoryLabel(catVal, 'en')}". Picking the closer category improves AI suggestions and search results.`
        : conflict.message);
    } else {
      setCategoryWarning(null);
    }

    try {
      if (createdExhibitionId) {
        formData.set('id', createdExhibitionId);
        const upd = await updateExhibition(formData);
        const docs = upd.success ? await resubmitExhibitionDocuments(createdExhibitionId, formData) : upd;
        if (!docs.success) setError(docs.error || L('تعذّر حفظ التعديلات', 'Could not save the changes'));
        else { setCreatedExhibitionTitle(titleVal); setStep('choose_method'); }
        return;
      }
      const res = await createExhibition(formData);
      if (!res.success) {
        setError(res.error || L('فشل حفظ بيانات المعرض الأساسية', 'Could not save the exhibition details'));
      } else if (res.exhibitionId) {
        setCreatedExhibitionId(res.exhibitionId);
        setCreatedExhibitionTitle(titleVal);
        // Advance to Step 2: Choose Floorplan Method
        setStep('choose_method');
      }
    } catch (err: any) {
      setError(err.message || L('حدث خطأ غير متوقع', 'Something went wrong'));
    } finally {
      setLoading(false);
    }
  };

  const resetWizard = () => {
    setIsOpen(false);
    setStep('basic');
    setCreatedExhibitionId(null);
    setError(null);
  };

  // Step 1 already saved the exhibition as a draft. Closing later must not look like nothing was saved,
  // or the organizer creates it again: say so and reload so the draft shows in the list.
  const handleClose = () => {
    const savedDraft = Boolean(createdExhibitionId);
    resetWizard();
    if (!savedDraft) { setNotice(null); return; }
    setNotice({ ok: false, text: L('انحفظ المعرض كمسودة ووصلت وثائقه للإدارة. تقدر تضيف البوثات لاحقاً من «إدارة البوثات» في بطاقة المعرض.', 'The exhibition was saved as a draft and its documents sent for review. You can add booths later from “Booths” on its card.') });
    setTimeout(() => window.location.reload(), 2500);
  };

  // The exhibition was saved as a draft in step 1 together with its documents.
  const handleSaved = async () => {
    // New exhibitions wait for the admin to review their documents; approval publishes them.
    resetWizard();
    setNotice({ ok: true, text: L('وصلت وثائق المعرض لإدارة المنصة. ويُنشر تلقائياً بعد الاعتماد، ويصلك إشعار بذلك.', 'Booth Hub has your exhibition documents. It will be published automatically once approved, and we’ll notify you.') });
    setTimeout(() => window.location.reload(), 2500);
  };

  const isFullScreenStep = step === 'interactive_floorplan' || step === 'list_booths';

  return (
    <>
      <button 
        onClick={() => {
          if (onBlocked) { onBlocked(); return; }
          setIsOpen(true);
          setStep('basic');
          setManagement('organizer');
        }}
        title={onBlocked ? L('أكمل ملف جهتك أولاً', 'Complete your organization profile first') : undefined}
        className="flex items-center gap-2 bg-[#0868E9] text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#0868E9]/90 transition-all shadow-md shadow-[#0868E9]/20"
      >
        <Plus size={16} />
        <span>{L('إنشاء معرض جديد', 'New exhibition')}</span>
      </button>

      {notice && mounted && createPortal(
        <div role="status" className={`fixed bottom-6 left-1/2 z-[120] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl px-5 py-4 text-center text-sm font-bold text-white shadow-2xl ${notice.ok ? 'bg-emerald-600' : 'bg-[#102E70]'}`} dir={dirOf(lang)}>
          {notice.text}
        </div>,
        document.body
      )}

      {mounted && isOpen && createPortal(
        <div className={`fixed inset-0 z-[100] bg-black/70 backdrop-blur-xs flex items-center justify-center ${isFullScreenStep ? 'p-2 sm:p-4 overflow-hidden' : 'p-3 sm:p-5 overflow-y-auto'}`}>
          {/* Step 1 stays mounted (hidden) so going back keeps the typed values and uploaded files */}
          <div className={step === 'basic' ? 'contents' : 'hidden'}>
            {/* STEP 1: Basic Exhibition Information */}
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-[#E2E8F0] relative animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto text-start my-auto" dir={dirOf(lang)}>
              <button 
                onClick={handleClose}
                className="absolute top-6 end-6 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X size={20} />
              </button>

              {/* Progress Steps Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 rounded-full bg-[#0868E9] text-white font-bold flex items-center justify-center text-sm shadow-sm">
                  1
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">{L('الخطوة 1: البيانات الأساسية للمعرض', 'Step 1: Exhibition details')}</h2>
                  <p className="text-xs text-[#65789A]">{L('أدخل تفاصيل المعرض أولاً، ثم سنختار طريقة تجهيز المخطط والبوثات.', 'Enter the exhibition details first, then choose how to set up the plan and booths.')}</p>
                </div>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleBasicSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-[#102E70] block mb-1">{L('اسم المعرض *', 'Exhibition name *')}</label>
                  <input 
                    type="text" 
                    name="title" 
                    required 
                    placeholder={L('مثال: معرض الابتكار والذكاء الاصطناعي 2026', 'e.g. Innovation & AI Expo 2026')}
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102E70] block mb-1">{L('وصف المعرض *', 'Description *')}</label>
                  <textarea 
                    name="description" 
                    rows={3}
                    required 
                    placeholder={L('نبذة شاملة عن أهداف المعرض والفئات المستهدفة للمستأجرين والزوار...', 'What the exhibition is about and who it’s for, exhibitors and visitors...')}
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] resize-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#102E70] block">{L('التصنيف *', 'Category *')}</label>
                    
                  </div>
                  <select 
                    name="category" 
                    required
                    value={selectedCategory}
                    onChange={(e) => {
                      setSelectedCategory(e.target.value);
                      setCategoryWarning(null);
                    }}
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] font-medium text-[#102E70]"
                  >
                    {EXHIBITION_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {categoryLabel(cat.name, lang)}
                      </option>
                    ))}
                  </select>
                  {categoryWarning && (
                    <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                      <AlertCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                      <span>{categoryWarning}</span>
                    </div>
                  )}
                </div>

                {/* Saudi Region & City */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl">
                  <div>
                    <label className="text-xs font-bold text-[#102E70] flex items-center gap-1.5 mb-1">
                      <MapPin size={14} className="text-[#0868E9]" />
                      <span>{L('المنطقة *', 'Region *')}</span>
                    </label>
                    <select 
                      value={selectedRegionId} 
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] font-medium text-[#102E70]"
                    >
                      {SAUDI_REGIONS.map((region) => (
                        <option key={region.id} value={region.id}>
                          {lang === 'en' ? REGION_EN[region.id] || region.name : region.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#102E70] flex items-center gap-1.5 mb-1">
                      <MapPin size={14} className="text-[#FF6D5C]" />
                      <span>{L('المدينة / المحافظة *', 'City / governorate *')}</span>
                    </label>
                    <select 
                      name="city"
                      value={selectedCity} 
                      onChange={(e) => setSelectedCity(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] font-medium text-[#102E70]"
                    >
                      <optgroup label={currentRegion.name}>
                        {currentRegion.cities.map((city) => (
                          <option key={city} value={city}>
                            {cityLabel(city, lang)}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102E70] block mb-1">{L('موقع القاعة أو المركز *', 'Hall or venue *')}</label>
                  <input 
                    type="text" 
                    name="venue" 
                    required 
                    placeholder={L('مثال: مركز القصيم الدولي للمؤتمرات والمعارض - بريدة', 'e.g. Qassim International Convention & Exhibition Center, Buraydah')}
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-[#102E70] block mb-1">{L('تاريخ البداية *', 'Start date *')}</label>
                    <input 
                      type="date" 
                      name="startDate" 
                      required
                      min={todayInRiyadh()}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#102E70] block mb-1">{L('تاريخ النهاية *', 'End date *')}</label>
                    <input 
                      type="date" 
                      name="endDate" 
                      required
                      min={startDate || todayInRiyadh()}
                      className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>
                </div>

                {/* Cover Image Upload */}
                <ImageUploadArea name="cover_image" />

                <fieldset className="space-y-2">
                  <legend className="mb-1 text-sm font-extrabold text-[#102E70]">{L('مين يدير الحجوزات؟', 'Who manages bookings?')}</legend>
                  {[
                    { v: 'organizer', t: L('أديرها بنفسي', 'I manage bookings'), d: L('تستقبل طلبات العارضين وتقبلها أو ترفضها من لوحتك.', 'You receive exhibitor requests and accept or reject them from your dashboard.') },
                    { v: 'platform', t: L('فريق بوث هب يديرها عنك', 'Booth Hub manages bookings (extra fees)'), d: L('نراجع الطلبات ونتواصل مع العارضين نيابة عنك. الخدمة عليها رسوم إضافية، ويتواصل معك فريقنا لتحديدها.', 'We review requests and contact exhibitors for you. This service has extra fees; our team will contact you to set them.') },
                  ].map((o, i) => (
                    <label key={o.v} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E2E8F0] p-3 has-[:checked]:border-[#0868E9] has-[:checked]:bg-[#EDF5FF]">
                      <input type="radio" name="bookingManagement" value={o.v} defaultChecked={i === 0} onChange={() => setManagement(o.v as 'organizer' | 'platform')} className="mt-1 accent-[#0868E9]" />
                      <span>
                        <span className="block text-sm font-bold text-[#102E70]">{o.t}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{o.d}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                {management === 'organizer' && (
                  <div>
                    <label htmlFor="depositPercent" className="mb-1 block text-sm font-extrabold text-[#102E70]">{L('نسبة العربون من سعر البوث *', 'Deposit (% of the booth price) *')}</label>
                    <div className="flex items-center gap-2">
                      <input id="depositPercent" name="depositPercent" type="number" inputMode="numeric" min={10} max={100} step={1} defaultValue={30} required
                        className="w-28 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-base sm:text-sm focus:border-[#0868E9] focus:outline-none" dir="ltr" />
                      <span className="text-sm font-bold text-slate-500">%</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{L('من 10% إلى 100%. العارض يحوّلها لحسابك ويرفع الإيصال مع طلب الحجز، والباقي قبل المعرض بأسبوع.', 'From 10% to 100%. The exhibitor transfers it to your account and uploads the receipt with the request; the rest is due a week before the exhibition.')}</p>
                  </div>
                )}

                <ExhibitionDocumentsFields />

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-[#0868E9] text-white rounded-xl font-bold hover:bg-[#0868E9]/90 transition-all shadow-lg shadow-[#0868E9]/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50 mt-4"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{L('جاري حفظ البيانات الأساسية...', 'Saving details...')}</span>
                    </>
                  ) : (
                    <>
                      <span>{L('التالي: اختيار طريقة تجهيز مخطط المعرض', 'Next: choose how to set up the hall plan')}</span>
                      <ArrowLeft size={16} className="ltr:-scale-x-100" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
          {step === 'basic' ? null : step === 'choose_method' ? (
            /* STEP 2: Choose Floorplan Method */
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-[#E2E8F0] relative animate-in fade-in zoom-in-95 duration-200 text-start my-auto" dir={dirOf(lang)}>
              <button 
                onClick={handleClose}
                className="absolute top-6 end-6 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X size={20} />
              </button>

              {/* Progress Steps Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 rounded-full bg-[#0868E9] text-white font-bold flex items-center justify-center text-sm shadow-sm">
                  2
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">{L('كيف ترغب في تجهيز مخطط معرضك؟', 'How do you want to set up your exhibition plan?')}</h2>
                  <p className="text-xs text-[#65789A]">{L('اختر الطريقة الأنسب لطبيعة معرضك، ويمكنك دائماً تعديل البوثات لاحقاً.', 'Pick what suits your exhibition. You can always edit booths later.')}</p>
                </div>
              </div>

              {/* Three ways: draw the plan (or let the system draw it from an image), list from a plan image, or a plain list */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {/* OPTION 1: Interactive Floorplan */}
                <div
                  onClick={() => setSelectedMethod('floorplan')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                    selectedMethod === 'floorplan'
                      ? 'border-[#0868E9] bg-[#EDF5FF]/40 shadow-md ring-2 ring-[#0868E9]/20'
                      : 'border-[#E2E8F0] bg-white hover:border-gray-300 hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                        selectedMethod === 'floorplan' ? 'bg-[#0868E9] text-white shadow-sm' : 'bg-gray-100 text-gray-600'
                      }`}>
                        <Layers size={22} />
                      </div>
                      {selectedMethod === 'floorplan' && (
                        <div className="w-6 h-6 rounded-full bg-[#0868E9] text-white flex items-center justify-center">
                          <Check size={14} />
                        </div>
                      )}
                    </div>

                    <h3 className="font-bold text-base text-[#102E70] mb-1.5">
                      {L('إنشاء مخطط تفاعلي', 'Create an interactive plan')}
                    </h3>
                    <p className="text-xs text-[#65789A] leading-relaxed mb-4">
                      {L('ترسم القاعة وتوزّع البوثات والمداخل والممرات عليها.', 'Draw the hall and place booths, entrances and aisles on it.')}
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-[11px] text-[#102E70]/80 pt-3 border-t border-[#E2E8F0]/70">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('تحديد مساحة القاعة والممرات', 'Set the hall size and aisles')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('توزيع البوثات وأبعادها بصرياً', 'Place booths and size them visually')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('عرض خريطة تفاعلية وثلاثية الأبعاد للعارضين', 'Show exhibitors an interactive, 3D map')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('أو ارفع صورة المخطط ويرسمه النظام لك', 'Or upload the plan image and the system draws it')}</span>
                    </li>
                  </ul>
                </div>

                {/* OPTION 2: Booth list read from the plan image */}
                <div
                  onClick={() => setSelectedMethod('image')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                    selectedMethod === 'image'
                      ? 'border-[#0868E9] bg-[#EDF5FF]/40 shadow-md ring-2 ring-[#0868E9]/20'
                      : 'border-[#E2E8F0] bg-white hover:border-gray-300 hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                        selectedMethod === 'image' ? 'bg-[#0868E9] text-white shadow-sm' : 'bg-gray-100 text-gray-600'
                      }`}>
                        <ScanSearch size={22} />
                      </div>
                      {selectedMethod === 'image' && (
                        <div className="w-6 h-6 rounded-full bg-[#0868E9] text-white flex items-center justify-center">
                          <Check size={14} />
                        </div>
                      )}
                    </div>
                    <h3 className="font-bold text-base text-[#102E70] mb-1.5">
                      {L('قائمة من صورة المخطط', 'List from the plan image')}
                    </h3>
                    <p className="text-xs text-[#65789A] leading-relaxed mb-4">
                      {L('ترفع صورة المخطط، ويقرأ النظام منها أرقام البوثات ومساحاتها وأسعارها ويعبّي القائمة.', 'Upload the plan image and the system reads the booth numbers, sizes and prices into the list.')}
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-[#102E70]/80 pt-3 border-t border-[#E2E8F0]/70">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('بدون كتابة يدوية، تراجع النتيجة فقط', 'No typing: just review the result')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('العميل يشوف صورة المخطط مع قائمة البوثات', 'Customers see the plan image with the booth list')}</span>
                    </li>
                  </ul>
                </div>

                {/* OPTION 3: List-Based Without Floorplan */}
                <div
                  onClick={() => setSelectedMethod('list')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                    selectedMethod === 'list'
                      ? 'border-[#0868E9] bg-[#EDF5FF]/40 shadow-md ring-2 ring-[#0868E9]/20'
                      : 'border-[#E2E8F0] bg-white hover:border-gray-300 hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                        selectedMethod === 'list' ? 'bg-[#0868E9] text-white shadow-sm' : 'bg-gray-100 text-gray-600'
                      }`}>
                        <LayoutList size={22} />
                      </div>
                      {selectedMethod === 'list' && (
                        <div className="w-6 h-6 rounded-full bg-[#0868E9] text-white flex items-center justify-center">
                          <Check size={14} />
                        </div>
                      )}
                    </div>

                    <h3 className="font-bold text-base text-[#102E70] mb-1.5">
                      {L('قائمة يدوية بدون مخطط', 'Manual list, no plan')}
                    </h3>
                    <p className="text-xs text-[#65789A] leading-relaxed mb-4">
                      {L('يختاره المنظم إذا لم يكن لديه مخطط أو لا يحتاج إلى عرض بصري، لإدارة البوثات عبر جدول منظم.', 'For organizers without a plan or who don’t need a visual one: manage booths in a table.')}
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-[11px] text-[#102E70]/80 pt-3 border-t border-[#E2E8F0]/70">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('إدارة البوثات من خلال قائمة منظمة', 'Manage booths in a simple list')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('تحديد المساحات والأسعار والمواصفات', 'Set sizes, prices and specs')}</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>{L('عرض بطاقات واضحة للعارضين', 'Show exhibitors clear booth cards')}</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (createdExhibitionId) {
                      registerExhibitionPlanMode(createdExhibitionId, selectedMethod === 'floorplan' ? 'floorplan' : 'list');
                    }
                    if (selectedMethod === 'floorplan') {
                      setStep('interactive_floorplan');
                    } else {
                      setStep('list_booths');
                    }
                  }}
                  className="flex-1 py-3.5 bg-[#0868E9] hover:bg-[#0868E9]/90 text-white font-bold rounded-xl text-sm transition-all shadow-md shadow-[#0868E9]/20 flex items-center justify-center gap-2"
                >
                  <span>
                    {selectedMethod === 'floorplan'
                      ? L('متابعة إلى محرر المخطط التفاعلي', 'Continue to the plan editor')
                      : selectedMethod === 'image'
                      ? L('متابعة إلى رفع صورة المخطط', 'Continue to upload the plan image')
                      : L('متابعة إلى قائمة البوثات', 'Continue to the booth list')}
                  </span>
                  <ArrowLeft size={16} className="ltr:-scale-x-100" />
                </button>

                <button
                  type="button"
                  onClick={() => setStep('basic')}
                  className="px-5 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-all"
                >
                  {L('العودة للبيانات', 'Back to details')}
                </button>
              </div>
            </div>
          ) : step === 'interactive_floorplan' ? (
            /* STEP 3A: Interactive Floor Plan Designer (Embedded full modal view) */
            <div className="bg-white rounded-3xl w-full max-w-[96vw] xl:max-w-7xl h-[92vh] max-h-[92vh] shadow-2xl border border-[#E2E8F0] relative overflow-hidden flex flex-col text-start animate-in fade-in duration-200" dir={dirOf(lang)}>
              <HallDesigner
                exhibitionId={createdExhibitionId!}
                initialHall={{ width_m: 40, height_m: 30, total_area_sqm: 1200 }}
                initialBooths={[]}
                initialLayout={normalizeLayout({}, 40, lang)}
                initialBackground={{ url: null, opacity: 0.55 }}
                onSaved={handleSaved}
                onCancel={handleClose}
              />
            </div>
          ) : (
            /* STEP 3B: List-Based Booths Editor */
            <div className="bg-white rounded-3xl w-full max-w-[96vw] xl:max-w-7xl h-[92vh] max-h-[92vh] shadow-2xl border border-[#E2E8F0] relative overflow-hidden flex flex-col text-start animate-in fade-in duration-200" dir={dirOf(lang)}>
              <BoothsListEditor
                exhibitionId={createdExhibitionId!}
                exhibitionTitle={createdExhibitionTitle}
                autoOpenImport={selectedMethod === 'image'}
                onSaved={handleSaved}
                onCancel={handleClose}
                onSwitchToFloorplan={() => setStep('interactive_floorplan')}
              />
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}