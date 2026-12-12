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
  Check
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createExhibition, updateExhibition, resubmitExhibitionDocuments } from '@/app/actions/exhibitions';
import { todayInRiyadh } from '@/lib/validation';
import ExhibitionDocumentsFields from '@/components/ExhibitionDocumentsFields';
import { registerExhibitionPlanMode } from '@/app/actions/floorplan';
import { SAUDI_REGIONS } from '@/lib/saudi-regions';
import { EXHIBITION_CATEGORIES, checkCategoryDescriptionConflict } from '@/lib/categories';
import HallDesigner from '@/components/HallDesigner';
import { normalizeLayout } from '@/lib/hall-layout';
import BoothsListEditor from '@/components/BoothsListEditor';
import ImageUploadArea from '@/components/ImageUploadArea';

type WizardStep = 'basic' | 'choose_method' | 'interactive_floorplan' | 'list_booths';

export default function CreateExhibitionModal() {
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
  const [selectedMethod, setSelectedMethod] = useState<'floorplan' | 'list'>('floorplan');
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

    const titleVal = (formData.get('title') as string) || 'معرض جديد';
    const descVal = (formData.get('description') as string) || '';
    const catVal = (formData.get('category') as string) || selectedCategory;

    const conflict = checkCategoryDescriptionConflict(catVal, titleVal, descVal);
    if (conflict.hasConflict && conflict.message) {
      setCategoryWarning(conflict.message);
    } else {
      setCategoryWarning(null);
    }

    try {
      if (createdExhibitionId) {
        formData.set('id', createdExhibitionId);
        const upd = await updateExhibition(formData);
        const docs = upd.success ? await resubmitExhibitionDocuments(createdExhibitionId, formData) : upd;
        if (!docs.success) setError(docs.error || 'تعذّر حفظ التعديلات');
        else { setCreatedExhibitionTitle(titleVal); setStep('choose_method'); }
        return;
      }
      const res = await createExhibition(formData);
      if (!res.success) {
        setError(res.error || 'فشل حفظ بيانات المعرض الأساسية');
      } else if (res.exhibitionId) {
        setCreatedExhibitionId(res.exhibitionId);
        setCreatedExhibitionTitle(titleVal);
        // Advance to Step 2: Choose Floorplan Method
        setStep('choose_method');
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ غير متوقع');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setStep('basic');
    setCreatedExhibitionId(null);
    setError(null);
    setNotice(null);
  };

  // The exhibition was saved as a draft in step 1 together with its documents.
  const handleSaved = async () => {
    // New exhibitions wait for the admin to review their documents; approval publishes them.
    setNotice({ ok: true, text: 'وصلت وثائق المعرض لإدارة المنصة. ويُنشر تلقائياً بعد الاعتماد، ويصلك إشعار بذلك.' });
    setTimeout(() => {
      handleClose();
      window.location.reload();
    }, 2500);
  };

  const isFullScreenStep = step === 'interactive_floorplan' || step === 'list_booths';

  return (
    <>
      <button 
        onClick={() => {
          setIsOpen(true);
          setStep('basic');
        }}
        className="flex items-center gap-2 bg-[#0868E9] text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#0868E9]/90 transition-all shadow-md shadow-[#0868E9]/20"
      >
        <Plus size={16} />
        <span>إنشاء معرض جديد</span>
      </button>

      {notice && mounted && createPortal(
        <div role="status" className={`fixed bottom-6 left-1/2 z-[120] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl px-5 py-4 text-center text-sm font-bold text-white shadow-2xl ${notice.ok ? 'bg-emerald-600' : 'bg-[#102E70]'}`} dir="rtl">
          {notice.text}
        </div>,
        document.body
      )}

      {mounted && isOpen && createPortal(
        <div className={`fixed inset-0 z-[100] bg-black/70 backdrop-blur-xs flex items-center justify-center ${isFullScreenStep ? 'p-2 sm:p-4 overflow-hidden' : 'p-3 sm:p-5 overflow-y-auto'}`}>
          {/* Step 1 stays mounted (hidden) so going back keeps the typed values and uploaded files */}
          <div className={step === 'basic' ? 'contents' : 'hidden'}>
            {/* STEP 1: Basic Exhibition Information */}
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-[#E2E8F0] relative animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto text-right my-auto" dir="rtl">
              <button 
                onClick={handleClose}
                className="absolute top-6 left-6 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X size={20} />
              </button>

              {/* Progress Steps Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 rounded-full bg-[#0868E9] text-white font-bold flex items-center justify-center text-sm shadow-sm">
                  1
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">الخطوة 1: البيانات الأساسية للمعرض</h2>
                  <p className="text-xs text-[#65789A]">أدخل تفاصيل المعرض أولاً، ثم سنختار طريقة تجهيز المخطط والبوثات.</p>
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
                  <label className="text-xs font-bold text-[#102E70] block mb-1">اسم المعرض *</label>
                  <input 
                    type="text" 
                    name="title" 
                    required 
                    placeholder="مثال: معرض الابتكار والذكاء الاصطناعي 2026"
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102E70] block mb-1">وصف المعرض *</label>
                  <textarea 
                    name="description" 
                    rows={3}
                    required 
                    placeholder="نبذة شاملة عن أهداف المعرض والفئات المستهدفة للمستأجرين والزوار..."
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] resize-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#102E70] block">التصنيف *</label>
                    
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
                        {cat.name}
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
                      <span>المنطقة *</span>
                    </label>
                    <select 
                      value={selectedRegionId} 
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9] font-medium text-[#102E70]"
                    >
                      {SAUDI_REGIONS.map((region) => (
                        <option key={region.id} value={region.id}>
                          {region.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#102E70] flex items-center gap-1.5 mb-1">
                      <MapPin size={14} className="text-[#FF6D5C]" />
                      <span>المدينة / المحافظة *</span>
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
                            {city}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102E70] block mb-1">موقع القاعة أو المركز *</label>
                  <input 
                    type="text" 
                    name="venue" 
                    required 
                    placeholder="مثال: مركز القصيم الدولي للمؤتمرات والمعارض - بريدة"
                    className="w-full px-4 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0868E9]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-[#102E70] block mb-1">تاريخ البداية *</label>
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
                    <label className="text-xs font-bold text-[#102E70] block mb-1">تاريخ النهاية *</label>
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
                  <legend className="mb-1 text-sm font-extrabold text-[#102E70]">مين يدير الحجوزات؟</legend>
                  {[
                    { v: 'organizer', t: 'أديرها بنفسي', d: 'تستقبل طلبات العارضين وتقبلها أو ترفضها من لوحتك.' },
                    { v: 'platform', t: 'فريق بوث هب يديرها عنك', d: 'نراجع الطلبات ونتواصل مع العارضين نيابة عنك. الخدمة عليها رسوم إضافية، ويتواصل معك فريقنا لتحديدها.' },
                  ].map((o, i) => (
                    <label key={o.v} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E2E8F0] p-3 has-[:checked]:border-[#0868E9] has-[:checked]:bg-[#EDF5FF]">
                      <input type="radio" name="bookingManagement" value={o.v} defaultChecked={i === 0} className="mt-1 accent-[#0868E9]" />
                      <span>
                        <span className="block text-sm font-bold text-[#102E70]">{o.t}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{o.d}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                <ExhibitionDocumentsFields />

                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-[#0868E9] text-white rounded-xl font-bold hover:bg-[#0868E9]/90 transition-all shadow-lg shadow-[#0868E9]/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50 mt-4"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>جاري حفظ البيانات الأساسية...</span>
                    </>
                  ) : (
                    <>
                      <span>التالي: اختيار طريقة تجهيز مخطط المعرض</span>
                      <ArrowLeft size={16} />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
          {step === 'basic' ? null : step === 'choose_method' ? (
            /* STEP 2: Choose Floorplan Method */
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-[#E2E8F0] relative animate-in fade-in zoom-in-95 duration-200 text-right my-auto" dir="rtl">
              <button 
                onClick={handleClose}
                className="absolute top-6 left-6 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X size={20} />
              </button>

              {/* Progress Steps Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 rounded-full bg-[#0868E9] text-white font-bold flex items-center justify-center text-sm shadow-sm">
                  2
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#102E70]">كيف ترغب في تجهيز مخطط معرضك؟</h2>
                  <p className="text-xs text-[#65789A]">اختر الطريقة الأنسب لطبيعة معرضك، ويمكنك دائماً تعديل البوثات لاحقاً.</p>
                </div>
              </div>

              {/* Two Prominent Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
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
                      إنشاء مخطط تفاعلي
                    </h3>
                    <p className="text-xs text-[#65789A] leading-relaxed mb-4">
                      ترسم القاعة وتوزّع البوثات والمداخل والممرات عليها.
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-[11px] text-[#102E70]/80 pt-3 border-t border-[#E2E8F0]/70">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>تحديد مساحة القاعة والممرات</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>توزيع البوثات وأبعادها بصرياً</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>عرض خريطة تفاعلية للعارضين</span>
                    </li>
                  </ul>
                </div>

                {/* OPTION 2: List-Based Without Floorplan */}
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
                      إنشاء معرض بدون مخطط
                    </h3>
                    <p className="text-xs text-[#65789A] leading-relaxed mb-4">
                      يختاره المنظم إذا لم يكن لديه مخطط أو لا يحتاج إلى عرض بصري، لإدارة البوثات عبر جدول منظم.
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-[11px] text-[#102E70]/80 pt-3 border-t border-[#E2E8F0]/70">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>إدارة البوثات من خلال قائمة منظمة</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>تحديد المساحات والأسعار والمواصفات</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                      <span>عرض بطاقات واضحة للعارضين</span>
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
                      ? 'متابعة إلى محرر المخطط التفاعلي' 
                      : 'متابعة إلى قائمة البوثات'}
                  </span>
                  <ArrowLeft size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => setStep('basic')}
                  className="px-5 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-all"
                >
                  العودة للبيانات
                </button>
              </div>
            </div>
          ) : step === 'interactive_floorplan' ? (
            /* STEP 3A: Interactive Floor Plan Designer (Embedded full modal view) */
            <div className="bg-white rounded-3xl w-full max-w-[96vw] xl:max-w-7xl h-[92vh] max-h-[92vh] shadow-2xl border border-[#E2E8F0] relative overflow-hidden flex flex-col text-right animate-in fade-in duration-200" dir="rtl">
              <HallDesigner
                exhibitionId={createdExhibitionId!}
                initialHall={{ width_m: 40, height_m: 30, total_area_sqm: 1200 }}
                initialBooths={[]}
                initialLayout={normalizeLayout({}, 40)}
                initialBackground={{ url: null, opacity: 0.55 }}
                onSaved={handleSaved}
                onCancel={handleClose}
              />
            </div>
          ) : (
            /* STEP 3B: List-Based Booths Editor */
            <div className="bg-white rounded-3xl w-full max-w-[96vw] xl:max-w-7xl h-[92vh] max-h-[92vh] shadow-2xl border border-[#E2E8F0] relative overflow-hidden flex flex-col text-right animate-in fade-in duration-200" dir="rtl">
              <BoothsListEditor
                exhibitionId={createdExhibitionId!}
                exhibitionTitle={createdExhibitionTitle}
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