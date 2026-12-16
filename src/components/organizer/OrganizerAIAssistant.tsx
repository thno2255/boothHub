"use client"

import React, { useState } from 'react';
import { 
  Sparkles, 
  FileText, 
  DollarSign, 
  ShieldCheck, 
  Lightbulb, 
  Store, 
  Maximize2, 
  MessageSquare, 
  Copy, 
  Check, 
  Loader2, 
  Send, 
  Bot, 
  User, 
  ChevronDown, 
  Info,
  Calendar,
  MapPin,
  Tag
} from 'lucide-react';
import { Exhibition } from '@/app/actions/exhibitions';
import { SAUDI_REGIONS } from '@/lib/saudi-regions';
import { tr } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';
import { categoryLabel } from '@/lib/categories';

interface OrganizerAIAssistantProps {
  exhibitions: Exhibition[];
  profile?: any;
}

type ToolId = 
  | 'description'
  | 'pricing'
  | 'terms'
  | 'naming'
  | 'booth_descriptions'
  | 'layout_advice'
  | 'chat';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
}

export default function OrganizerAIAssistant({ exhibitions, profile }: OrganizerAIAssistantProps) {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  // Selected Exhibition Context
  const [selectedExhibitionId, setSelectedExhibitionId] = useState<string>(
    exhibitions.length > 0 ? exhibitions[0].id : ''
  );

  const selectedExhibition = exhibitions.find(e => e.id === selectedExhibitionId);

  // Active Tool
  const [activeTool, setActiveTool] = useState<ToolId>('description');

  // Tool 1: Description Generator State
  const [descTopic, setDescTopic] = useState('');
  const [descTone, setDescTone] = useState('تسويقي حماسي');
  const [descAudience, setDescAudience] = useState('');
  const [descResult, setDescResult] = useState('');
  const [descLoading, setDescLoading] = useState(false);

  // Tool 2: Pricing Advisor State
  const [pricingCity, setPricingCity] = useState(selectedExhibition?.city || L('الرياض', 'Riyadh'));
  const [pricingCategory, setPricingCategory] = useState(selectedExhibition?.category || L('عام', 'General'));
  const [pricingSizes, setPricingSizes] = useState(() => L('9م² (3×3), 18م² (6×3), 36م² (جزيرة)', '9 m² (3×3), 18 m² (6×3), 36 m² (island)'));
  const [pricingTier, setPricingTier] = useState('معرض تجاري تخصصي');
  const [pricingNotes, setPricingNotes] = useState('');
  const [pricingResult, setPricingResult] = useState('');
  const [pricingLoading, setPricingLoading] = useState(false);

  // Tool 3: Terms Generator State
  const [termsExhTitle, setTermsExhTitle] = useState(selectedExhibition?.title || '');
  const [termsCity, setTermsCity] = useState(selectedExhibition?.city || L('الرياض', 'Riyadh'));
  const [termsNotes, setTermsNotes] = useState('');
  const [termsResult, setTermsResult] = useState('');
  const [termsLoading, setTermsLoading] = useState(false);

  // Tool 4: Naming Generator State
  const [namingCategory, setNamingCategory] = useState('');
  const [namingCity, setNamingCity] = useState(() => L('الرياض', 'Riyadh'));
  const [namingAudience, setNamingAudience] = useState('');
  const [namingTone, setNamingTone] = useState('عصري ومبتكر');
  const [namingNotes, setNamingNotes] = useState('');
  const [namingResult, setNamingResult] = useState('');
  const [namingLoading, setNamingLoading] = useState(false);

  // Tool 5: Booth Marketing Descriptions State
  const [boothSizes, setBoothSizes] = useState(() => L('9م² (قياسي)، 18م² (زاوية)، 36م² (رعاة/جزيرة)', '9 m² (standard), 18 m² (corner), 36 m² (sponsor/island)'));
  const [boothNotes, setBoothNotes] = useState('');
  const [boothResult, setBoothResult] = useState('');
  const [boothLoading, setBoothLoading] = useState(false);

  // Tool 6: Hall Layout Advice State
  const [layoutDimensions, setLayoutDimensions] = useState(() => L('40م × 30م (1200م²)', '40 m × 30 m (1200 m²)'));
  const [layoutBoothsCount, setLayoutBoothsCount] = useState(() => L('40 إلى 60 بوث', '40 to 60 booths'));
  const [layoutNotes, setLayoutNotes] = useState('');
  const [layoutResult, setLayoutResult] = useState('');
  const [layoutLoading, setLayoutLoading] = useState(false);

  // Tool 7: Advisor Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: L(
        `مرحباً بك ${profile?.organization_name || profile?.full_name || 'يا منظّم المعارض'}! أنا مستشارك الذكي المخصص لإدارة المعارض وتطوير أعمالك في منصة بوث هب. كيف يمكنني دعمك اليوم في معارضك وبوثاتك؟`,
        `Welcome, ${profile?.organization_name || profile?.full_name || 'organizer'}! I am your exhibition management advisor on Booth Hub. How can I help with your exhibitions and booths today?`
      )
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Sync inputs when exhibition selection changes
  const handleExhibitionChange = (id: string) => {
    setSelectedExhibitionId(id);
    const exh = exhibitions.find(e => e.id === id);
    if (exh) {
      setTermsExhTitle(exh.title);
      setTermsCity(exh.city);
      setPricingCity(exh.city);
      setPricingCategory(exh.category);
    }
  };

  // Generic tool execution
  const executeTool = async (task: ToolId, params: any, setResult: (val: string) => void, setLoading: (b: boolean) => void) => {
    setLoading(true);
    setResult('');
    try {
      const res = await fetch('/api/ai/organizer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate',
          task,
          params
        })
      });
      const data = await res.json();
      if (data.success && data.result) {
        setResult(data.result);
      } else {
        setResult(L(`⚠️ تعذر توليد النتيجة: ${data.error || 'يرجى التحقق من المدخلات والمحاولة لاحقاً.'}`, `⚠️ Could not generate a result: ${data.error || 'Check your inputs and try again later.'}`));
      }
    } catch (err: any) {
      setResult(L(`⚠️ خطأ في الاتصال: ${err.message || 'حدث خطأ أثناء الاتصال بالخادم.'}`, `⚠️ Connection error: ${err.message || 'Could not reach the server.'}`));
    } finally {
      setLoading(false);
    }
  };

  // Chat Execution
  const handleSendChat = async (textToSend?: string) => {
    const q = textToSend || chatInput;
    if (!q.trim() || chatLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: q
    };

    setChatMessages(prev => [...prev, userMsg]);
    if (!textToSend) setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/organizer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chat',
          question: q
        })
      });
      const data = await res.json();

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: data.text || L('حدث خطأ أثناء معالجة السؤال، يرجى المحاولة مرة أخرى.', 'Something went wrong with your question. Please try again.')
      };
      setChatMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      setChatMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: L('تعذر الاتصال بالمستشار الذكي حالياً.', 'Cannot reach the advisor right now.')
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const toolsList = [
    {
      id: 'description' as ToolId,
      name: L('صياغة وصف المعرض', 'Exhibition description'),
      desc: L('3 صيغ لوصف معرضك', '3 versions of your description'),
      icon: FileText
    },
    {
      id: 'pricing' as ToolId,
      name: L('اقتراح أسعار البوثات', 'Booth pricing'),
      desc: L('تسعير عادل بالريال حسب السوق والموقع', 'Fair SAR prices for the market and location'),
      icon: DollarSign
    },
    {
      id: 'terms' as ToolId,
      name: L('شروط وأحكام المشاركة', 'Participation terms'),
      desc: L('لوائح نظامية متوافقة مع الأنظمة السعودية', 'Rules in line with Saudi regulations'),
      icon: ShieldCheck
    },
    {
      id: 'naming' as ToolId,
      name: L('اقتراح أسماء المعارض', 'Exhibition names'),
      desc: L('5 اقتراحات لاسم المعرض', '5 name ideas'),
      icon: Lightbulb
    },
    {
      id: 'booth_descriptions' as ToolId,
      name: L('تسويق الأجنحة', 'Booth marketing'),
      desc: L('نصوص ترويجية للبوثات الزاوية والرئيسية', 'Promo copy for corner and main booths'),
      icon: Store
    },
    {
      id: 'layout_advice' as ToolId,
      name: L('توزيع وتجهيزات القاعة', 'Hall layout'),
      desc: L('إرشادات الممرات والدفاع المدني والطاقة', 'Aisles, civil defense and power'),
      icon: Maximize2
    },
    {
      id: 'chat' as ToolId,
      name: L('مستشار إدارة المعارض', 'Exhibition advisor'),
      desc: L('محادثة تفاعلية فورية مخصصة للمنظم', 'Live chat for organizers'),
      icon: MessageSquare
    }
  ];

  return (
    <div className="space-y-6">
      {/* ━━━━━━━━━━━━━━━━━━━━ Studio Hero Header ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="bg-gradient-to-r from-[#102E70] via-[#0b3d88] to-[#0868E9] rounded-3xl p-6 md:p-8 text-white relative overflow-hidden shadow-sm">
        <div className="absolute top-0 left-0 w-64 h-64 bg-white/5 rounded-full -translate-x-16 -translate-y-16 blur-2xl pointer-events-none"></div>
        <div className="absolute bottom-0 right-0 w-48 h-48 bg-[#FF6D5C]/10 rounded-full translate-x-12 translate-y-12 blur-xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold text-blue-100">
              <Sparkles size={14} className="text-[#FF6D5C]" />
              <span>{L('أدوات كتابة للمنظمين', 'Writing tools for organizers')}</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
              {L('مساعد الكتابة لمعرضك', 'Writing assistant for your exhibition')}
            </h2>
            <p className="text-xs md:text-sm text-blue-100/90 max-w-2xl leading-relaxed">
              {L('مسودات لوصف المعرض، واقتراحات لأسعار البوثات، وشروط للمشاركة. راجع أي نص قبل نشره.', 'Drafts for your description, booth price ideas and participation terms. Review any text before you publish it.')}
            </p>
          </div>

          {/* Exhibition Quick Selector Context */}
          {exhibitions.length > 0 && (
            <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl min-w-[280px]">
              <label className="block text-[11px] font-bold text-blue-100 mb-2">
                {L('اختر معرضاً لتطبيق سياقه تلقائياً:', 'Pick an exhibition to use its details:')}
              </label>
              <div className="relative">
                <select
                  value={selectedExhibitionId}
                  onChange={(e) => handleExhibitionChange(e.target.value)}
                  className="w-full bg-white text-[#102E70] text-xs font-bold py-2.5 px-3 rounded-xl appearance-none outline-none focus:ring-2 focus:ring-[#FF6D5C] cursor-pointer"
                >
                  <option value="">{L('معرض عام / جديد (بدون تحديد)', 'General / new exhibition (none selected)')}</option>
                  {exhibitions.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title} ({e.city})
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute end-3 top-3 text-slate-500 pointer-events-none" />
              </div>
              {selectedExhibition && (
                <div className="flex items-center gap-3 mt-2.5 text-[10px] text-blue-100">
                  <span className="flex items-center gap-1">
                    <MapPin size={11} /> {selectedExhibition.city}
                  </span>
                  <span className="flex items-center gap-1">
                    <Tag size={11} /> {categoryLabel(selectedExhibition.category, lang)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={11} /> {selectedExhibition.start_date}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ 7 Tools Navigation Bar ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
        {toolsList.map(t => {
          const Icon = t.icon;
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTool(t.id)}
              className={`
                p-3.5 rounded-2xl border text-start transition-all flex flex-col justify-between min-h-[96px]
                ${isActive
                  ? 'bg-[#102E70] border-[#102E70] text-white shadow-md'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:border-[#0868E9]/50 hover:bg-[#EDF5FF]/40'}
              `}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${isActive ? 'bg-white/10 text-[#FF6D5C]' : 'bg-[#EDF5FF] text-[#0868E9]'}`}>
                  <Icon size={16} />
                </span>
                {isActive && (
                  <span className="w-2 h-2 rounded-full bg-[#FF6D5C]"></span>
                )}
              </div>
              <div>
                <h4 className="font-bold text-xs leading-snug line-clamp-1">{t.name}</h4>
                <p className={`text-[10px] mt-0.5 line-clamp-1 ${isActive ? 'text-blue-200' : 'text-slate-400'}`}>
                  {t.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ Active Tool Work Area ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 md:p-8 shadow-xs">

        {/* ─── TOOL 1: صياغة وصف المعرض ─── */}
        {activeTool === 'description' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center">
                <FileText size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('صياغة وصف احترافي للمعرض', 'Write a professional exhibition description')}</h3>
                <p className="text-xs text-slate-400">{L('توليد 3 خيارات متكاملة: تسويقي حماسي، رسمي للمؤسسات والرعاة، ونقاط قوة جاذبة للعارضين.', 'Get 3 versions: upbeat marketing, formal for sponsors, and key selling points for exhibitors.')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('اسم المعرض المستهدف', 'Exhibition name')}</label>
                <input
                  type="text"
                  value={selectedExhibition?.title || descTopic}
                  onChange={(e) => setDescTopic(e.target.value)}
                  placeholder={L('مثال: معرض الشرق الأوسط للقهوة المختصة 2026', 'e.g. Middle East Specialty Coffee Expo 2026')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('نبرة الخطاب المفضلة', 'Tone')}</label>
                <select
                  value={descTone}
                  onChange={(e) => setDescTone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                >
                  <option value="تسويقي حماسي وجذاب">{L('تسويقي حماسي وجذاب (للشركات والجمهور)', 'Upbeat marketing (companies and public)')}</option>
                  <option value="رسمي مؤسسي وفخم">{L('رسمي مؤسسي وفخم (للكيانات الكبرى والرعاة)', 'Formal and premium (large entities and sponsors)')}</option>
                  <option value="عصري ومبتكر">{L('عصري ومبتكر (للشركات الناشئة والتقنية)', 'Modern and innovative (startups and tech)')}</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('الجمهور والشركات المستهدفة (اختياري)', 'Target audience and companies (optional)')}</label>
                <input
                  type="text"
                  value={descAudience}
                  onChange={(e) => setDescAudience(e.target.value)}
                  placeholder={L('مثال: موردي ومصنعي معدات القهوة، المقاهي، المستثمرين، عشاق القهوة', 'e.g. coffee equipment suppliers, cafes, investors, coffee lovers')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => executeTool('description', {
                  title: selectedExhibition?.title || descTopic,
                  category: selectedExhibition?.category || 'عام',
                  city: selectedExhibition?.city || 'الرياض',
                  venue: selectedExhibition?.venue || '',
                  tone: descTone,
                  targetAudience: descAudience
                }, setDescResult, setDescLoading)}
                disabled={descLoading}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors shadow-sm"
              >
                {descLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{descLoading ? L('جاري الصياغة بالذكاء الاصطناعي...', 'Writing...') : L('صياغة الأوصاف الآن', 'Write descriptions')}</span>
              </button>
            </div>

            {/* Result Box */}
            {descResult && (
              <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/90 relative">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold text-[#102E70] flex items-center gap-2">
                    <Sparkles size={14} className="text-[#FF6D5C]" />
                    {L('الأوصاف المقترحة', 'Suggested descriptions')}
                  </span>
                  <button
                    onClick={() => handleCopy(descResult, 'desc')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:text-[#0868E9] transition-colors"
                  >
                    {copiedKey === 'desc' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedKey === 'desc' ? L('تم النسخ!', 'Copied!') : L('نسخ النص', 'Copy text')}</span>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {descResult}
                </div>
                <p className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Info size={13} className="text-[#0868E9]" />
                  {L('هذا النص اقتراح ذكي؛ لن يتم تطبيقه على معرضك إلا إذا نسخته ولصقته في نموذج تعديل المعرض.', 'This is a suggestion. It is only used if you copy it into the exhibition edit form.')}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── TOOL 2: اقتراح أسعار البوثات ─── */}
        {activeTool === 'pricing' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center">
                <DollarSign size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('اقتراح أسعار البوثات التنافسية', 'Suggest competitive booth prices')}</h3>
                <p className="text-xs text-slate-400">{L('تحليل موقع المعرض والمساحات لاقتراح أسعار عادلة بالريال السعودي لتحقيق أعلى نسبة حجز.', 'Uses the location and booth sizes to suggest fair SAR prices that help fill your booths.')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('المدينة', 'City')}</label>
                <input
                  type="text"
                  value={pricingCity}
                  onChange={(e) => setPricingCity(e.target.value)}
                  placeholder={L('الرياض، جدة، القصيم...', 'Riyadh, Jeddah, Qassim...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('قطاع المعرض', 'Sector')}</label>
                <input
                  type="text"
                  value={pricingCategory}
                  onChange={(e) => setPricingCategory(e.target.value)}
                  placeholder={L('تقنية، عقار، أغذية، صناعة...', 'Tech, real estate, food, industry...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('تصنيف مستوى المعرض', 'Exhibition type')}</label>
                <select
                  value={pricingTier}
                  onChange={(e) => setPricingTier(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                >
                  <option value="معرض تجاري تخصصي B2B">{L('معرض تجاري تخصصي B2B', 'Specialized trade show (B2B)')}</option>
                  <option value="معرض استهلاكي جماهيري B2C">{L('معرض استهلاكي جماهيري B2C', 'Consumer show (B2C)')}</option>
                  <option value="مؤتمر ومعرض دولي فاخر">{L('مؤتمر ومعرض دولي فاخر', 'Premium international conference and expo')}</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('مساحات البوثات المتوفرة في المخطط', 'Booth sizes in your plan')}</label>
                <input
                  type="text"
                  value={pricingSizes}
                  onChange={(e) => setPricingSizes(e.target.value)}
                  placeholder={L('9م²، 18م²، 36م²...', '9 m², 18 m², 36 m²...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => executeTool('pricing', {
                  title: selectedExhibition?.title || 'معرض تجاري',
                  city: pricingCity,
                  category: pricingCategory,
                  boothSizes: pricingSizes,
                  pricingTier,
                  customPrompt: pricingNotes
                }, setPricingResult, setPricingLoading)}
                disabled={pricingLoading}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors shadow-sm"
              >
                {pricingLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{pricingLoading ? L('جاري تحليل الأسعار...', 'Analyzing prices...') : L('اقتراح الأسعار بالذكاء الاصطناعي', 'Suggest prices')}</span>
              </button>
            </div>

            {pricingResult && (
              <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/90 relative">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold text-[#102E70] flex items-center gap-2">
                    <Sparkles size={14} className="text-[#FF6D5C]" />
                    {L('تقرير التسعير الموصى به', 'Suggested pricing')}
                  </span>
                  <button
                    onClick={() => handleCopy(pricingResult, 'pricing')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:text-[#0868E9] transition-colors"
                  >
                    {copiedKey === 'pricing' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedKey === 'pricing' ? L('تم النسخ!', 'Copied!') : L('نسخ جدول الأسعار', 'Copy price table')}</span>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {pricingResult}
                </div>
                <p className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Info size={13} className="text-[#0868E9] shrink-0" />
                  <span>{L('تنبيه استرشادي: هذه الأسعار هي مقترحات تقديرية مبنية على متوسطات السوق للمساعدة فقط، وليست تسعيراً إلزامياً أو نهائياً.', 'Guidance only: these are estimates based on market averages, not binding or final prices.')}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── TOOL 3: شروط وأحكام المشاركة ─── */}
        {activeTool === 'terms' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('كتابة شروط وأحكام المشاركة', 'Write participation terms')}</h3>
                <p className="text-xs text-slate-400">{L('صياغة لائحة تنظيمية وقانونية متكاملة لحماية المنظم والعارض وضمان الالتزام بمعايير المعارض السعودية.', 'A full set of rules that protects organizer and exhibitor and follows Saudi exhibition standards.')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('اسم المعرض', 'Exhibition name')}</label>
                <input
                  type="text"
                  value={termsExhTitle}
                  onChange={(e) => setTermsExhTitle(e.target.value)}
                  placeholder={L('اسم المعرض', 'Exhibition name')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('المدينة المقامة بها الفعالية', 'Event city')}</label>
                <input
                  type="text"
                  value={termsCity}
                  onChange={(e) => setTermsCity(e.target.value)}
                  placeholder={L('الرياض...', 'Riyadh...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('شروط خاصة تود إضافتها (اختياري)', 'Special terms to add (optional)')}</label>
                <input
                  type="text"
                  value={termsNotes}
                  onChange={(e) => setTermsNotes(e.target.value)}
                  placeholder={L('مثال: يمنع الطهي الحي، الدفع 100% قبل أسبوعين من الافتتاح، حد أقصى للارتفاع 3 أمتار', 'e.g. no live cooking, 100% payment two weeks before opening, max height 3 m')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => executeTool('terms', {
                  title: termsExhTitle || selectedExhibition?.title || 'المعرض',
                  city: termsCity,
                  category: selectedExhibition?.category || 'عام',
                  customPrompt: termsNotes
                }, setTermsResult, setTermsLoading)}
                disabled={termsLoading}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors shadow-sm"
              >
                {termsLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{termsLoading ? L('جاري صياغة اللائحة...', 'Writing terms...') : L('توليد الشروط والأحكام', 'Generate terms')}</span>
              </button>
            </div>

            {termsResult && (
              <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/90 relative">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold text-[#102E70] flex items-center gap-2">
                    <Sparkles size={14} className="text-[#FF6D5C]" />
                    {L('مسودة شروط المشاركة النظامية', 'Draft participation terms')}
                  </span>
                  <button
                    onClick={() => handleCopy(termsResult, 'terms')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:text-[#0868E9] transition-colors"
                  >
                    {copiedKey === 'terms' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedKey === 'terms' ? L('تم النسخ!', 'Copied!') : L('نسخ الشروط كاملة', 'Copy all terms')}</span>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {termsResult}
                </div>
                <p className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Info size={13} className="text-[#0868E9] shrink-0" />
                  <span>{L('تنبيه نظامي: هذه الشروط هي مسودة استرشادية لتنظيم الفعالية؛ يُرجى مراجعتها وتعديلها وفقاً لسياسات منشأتك واعتمادها قبل نشرها.', 'Legal note: this is a draft for guidance. Review and adjust it to your organization policies before publishing.')}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── TOOL 4: اقتراح أسماء المعارض ─── */}
        {activeTool === 'naming' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center">
                <Lightbulb size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('اقتراح أسماء وشعارات تسويقية للمعارض', 'Exhibition names and slogans')}</h3>
                <p className="text-xs text-slate-400">{L('ابتكار 5 خيارات لأسماء تجارية لافتة مع شعار لفظي (Slogan) وتبرير تسويقي لكل خيار.', '5 catchy names, each with a slogan and the reasoning behind it.')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('مجال / نشاط المعرض', 'Exhibition field')}</label>
                <input
                  type="text"
                  value={namingCategory}
                  onChange={(e) => setNamingCategory(e.target.value)}
                  placeholder={L('مثال: الذكاء الاصطناعي، التجارة الإلكترونية، العطور، العقار...', 'e.g. AI, e-commerce, perfumes, real estate...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('المدينة المستهدفة', 'City')}</label>
                <input
                  type="text"
                  value={namingCity}
                  onChange={(e) => setNamingCity(e.target.value)}
                  placeholder={L('الرياض...', 'Riyadh...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('طابع وهوية الاسم', 'Name style')}</label>
                <select
                  value={namingTone}
                  onChange={(e) => setNamingTone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                >
                  <option value="عصري ومبتكر">{L('عصري ومبتكر (Modern & Innovative)', 'Modern and innovative')}</option>
                  <option value="عربي أصيل وفخم">{L('عربي أصيل وفخم (Heritage & Premium)', 'Arabic heritage and premium')}</option>
                  <option value="عالمي ثنائي اللغة">{L('عالمي ثنائي اللغة (Global & Bilingual)', 'Global and bilingual')}</option>
                  <option value="تجاري مباشر وقوي">{L('تجاري مباشر وقوي (Direct Commercial)', 'Direct and commercial')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('الجمهور المستهدف', 'Target audience')}</label>
                <input
                  type="text"
                  value={namingAudience}
                  onChange={(e) => setNamingAudience(e.target.value)}
                  placeholder={L('رواد الأعمال، الشركات، العائلات...', 'Entrepreneurs, companies, families...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => executeTool('naming', {
                  category: namingCategory,
                  city: namingCity,
                  targetAudience: namingAudience,
                  tone: namingTone,
                  customPrompt: namingNotes
                }, setNamingResult, setNamingLoading)}
                disabled={namingLoading || !namingCategory}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors shadow-sm"
              >
                {namingLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{namingLoading ? L('جاري ابتكار الأسماء...', 'Coming up with names...') : L('اقتراح الأسماء والشعارات', 'Suggest names and slogans')}</span>
              </button>
            </div>

            {namingResult && (
              <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/90 relative">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold text-[#102E70] flex items-center gap-2">
                    <Sparkles size={14} className="text-[#FF6D5C]" />
                    {L('الأسماء المقترحة', 'Suggested names')}
                  </span>
                  <button
                    onClick={() => handleCopy(namingResult, 'naming')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:text-[#0868E9] transition-colors"
                  >
                    {copiedKey === 'naming' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedKey === 'naming' ? L('تم النسخ!', 'Copied!') : L('نسخ القائمة', 'Copy list')}</span>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {namingResult}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TOOL 5: تحسين وصف الأجنحة ─── */}
        {activeTool === 'booth_descriptions' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center">
                <Store size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('تحسين وصف وتسويق الأجنحة', 'Booth descriptions and marketing')}</h3>
                <p className="text-xs text-slate-400">{L('صياغة نصوص تسويقية للبوثات حسب مساحتها وموقعها بالمخطط لإبراز قيمتها للعارض.', 'Promo copy for booths by size and location, showing their value to exhibitors.')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('مساحات وتصنيفات البوثات', 'Booth sizes and types')}</label>
                <input
                  type="text"
                  value={boothSizes}
                  onChange={(e) => setBoothSizes(e.target.value)}
                  placeholder={L('مثال: 9م² قياسي، 18م² ركنية، 36م² جزيرة...', 'e.g. 9 m² standard, 18 m² corner, 36 m² island...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('مزايا أو تجهيزات متوفرة تود إبرازها', 'Features or amenities to highlight')}</label>
                <input
                  type="text"
                  value={boothNotes}
                  onChange={(e) => setBoothNotes(e.target.value)}
                  placeholder={L('مثال: كهرباء 220 فولت مجانية، إنترنت عالي السرعة، بالقرب من المسرح الرئيسي...', 'e.g. free 220V power, fast internet, near the main stage...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => executeTool('booth_descriptions', {
                  title: selectedExhibition?.title || 'المعرض',
                  boothSizes,
                  customPrompt: boothNotes
                }, setBoothResult, setBoothLoading)}
                disabled={boothLoading}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors shadow-sm"
              >
                {boothLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{boothLoading ? L('جاري تحسين النصوص...', 'Writing copy...') : L('توليد نصوص البوثات التسويقية', 'Generate booth copy')}</span>
              </button>
            </div>

            {boothResult && (
              <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/90 relative">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold text-[#102E70] flex items-center gap-2">
                    <Sparkles size={14} className="text-[#FF6D5C]" />
                    {L('نصوص الأجنحة التسويقية', 'Booth marketing copy')}
                  </span>
                  <button
                    onClick={() => handleCopy(boothResult, 'booth')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:text-[#0868E9] transition-colors"
                  >
                    {copiedKey === 'booth' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedKey === 'booth' ? L('تم النسخ!', 'Copied!') : L('نسخ النصوص', 'Copy text')}</span>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {boothResult}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TOOL 6: توزيع وتجهيزات القاعة ─── */}
        {activeTool === 'layout_advice' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center">
                <Maximize2 size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('اقتراح توزيع البوثات وتجهيزات القاعة', 'Booth layout and hall setup')}</h3>
                <p className="text-xs text-slate-400">{L('إرشادات هندسية وتنظيمية لعرض الممرات، ومسارات الدفاع المدني، وتوزيع الأجنحة ومصادر الكهرباء.', 'Guidance on aisle widths, civil defense routes, booth placement and power points.')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('أبعاد القاعة أو المساحة الإجمالية', 'Hall size or total area')}</label>
                <input
                  type="text"
                  value={layoutDimensions}
                  onChange={(e) => setLayoutDimensions(e.target.value)}
                  placeholder={L('مثال: 40م × 30م، أو 1500م²...', 'e.g. 40 m × 30 m, or 1500 m²...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('العدد التقديري للبوثات المستهدفة', 'Approximate number of booths')}</label>
                <input
                  type="text"
                  value={layoutBoothsCount}
                  onChange={(e) => setLayoutBoothsCount(e.target.value)}
                  placeholder={L('مثال: 50 بوث...', 'e.g. 50 booths...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{L('ملاحظات عن المداخل أو منصات المسرح (اختياري)', 'Notes on entrances or stages (optional)')}</label>
                <input
                  type="text"
                  value={layoutNotes}
                  onChange={(e) => setLayoutNotes(e.target.value)}
                  placeholder={L('مثال: المدخل الرئيسي في الجهة الجنوبية، مسرح الفعاليات في المنتصف...', 'e.g. main entrance on the south side, event stage in the middle...')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => executeTool('layout_advice', {
                  title: selectedExhibition?.title || 'المعرض',
                  city: selectedExhibition?.city || 'الرياض',
                  venue: selectedExhibition?.venue || '',
                  boothSizes: `${layoutDimensions}، السعة: ${layoutBoothsCount}`,
                  customPrompt: layoutNotes
                }, setLayoutResult, setLayoutLoading)}
                disabled={layoutLoading}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors shadow-sm"
              >
                {layoutLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>{layoutLoading ? L('جاري إعداد الدليل التنظيمي...', 'Preparing guidance...') : L('توليد توصيات التوزيع والتجهيز', 'Generate layout advice')}</span>
              </button>
            </div>

            {layoutResult && (
              <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/90 relative">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <span className="text-xs font-bold text-[#102E70] flex items-center gap-2">
                    <Sparkles size={14} className="text-[#FF6D5C]" />
                    {L('دليل توزيع المخطط والتجهيزات', 'Layout and setup guide')}
                  </span>
                  <button
                    onClick={() => handleCopy(layoutResult, 'layout')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:text-[#0868E9] transition-colors"
                  >
                    {copiedKey === 'layout' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedKey === 'layout' ? L('تم النسخ!', 'Copied!') : L('نسخ التوصيات', 'Copy advice')}</span>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {layoutResult}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TOOL 7: مستشار إدارة المعارض (المحادثة المباشرة للمنظم) ─── */}
        {activeTool === 'chat' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#102E70] to-[#0868E9] text-white flex items-center justify-center font-bold">
                  <Bot size={20} className="text-[#FF6D5C]" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#102E70]">{L('مستشار إدارة المعارض الفوري', 'Exhibition advisor')}</h3>
                  <p className="text-xs text-slate-400">{L('استشارات تشغيلية، استراتيجيات إشغال، وإدارة العارضين بمعرفة تامة بمعارضك المسجلة.', 'Advice on operations, filling booths and managing exhibitors, based on your exhibitions.')}</p>
                </div>
              </div>
            </div>

            {/* Quick Questions Chips */}
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="text-[11px] font-bold text-slate-400 self-center">{L('أسئلة سريعة:', 'Quick questions:')}</span>
              {[
                L('كيف أزيد نسبة حجز البوثات في معرضي الحالي؟', 'How can I get more booths booked in my current exhibition?'),
                L('ما أفضل وقت لفتح باب التسجيل المبكر؟', 'When is the best time to open early registration?'),
                L('كيف أتعامل مع طلبات إلغاء الحجز من العارضين؟', 'How should I handle cancellation requests from exhibitors?'),
                L('ما اشتراطات الدفاع المدني لممرات المعارض؟', 'What are the civil defense rules for exhibition aisles?')
              ].map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendChat(q)}
                  disabled={chatLoading}
                  className="text-[11px] px-3 py-1.5 bg-slate-50 border border-slate-200 hover:border-[#0868E9] hover:bg-[#EDF5FF] text-slate-600 rounded-lg transition-colors font-medium text-start"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Chat Box */}
            <div className="h-[420px] overflow-y-auto space-y-4 p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80">
              {chatMessages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.sender === 'assistant' && (
                    <div className="w-8 h-8 rounded-xl bg-[#102E70] text-white flex items-center justify-center shrink-0">
                      <Sparkles size={14} className="text-[#FF6D5C]" />
                    </div>
                  )}
                  <div className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                    msg.sender === 'user' 
                      ? 'bg-[#0868E9] text-white' 
                      : 'bg-white border border-slate-200 text-slate-800 shadow-2xs whitespace-pre-line'
                  }`}>
                    {msg.text}
                    {msg.sender === 'assistant' && msg.id !== 'welcome' && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          onClick={() => handleCopy(msg.text, msg.id)}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-[#0868E9] transition-colors"
                        >
                          {copiedKey === msg.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          <span>{copiedKey === msg.id ? L('تم النسخ', 'Copied') : L('نسخ الإجابة', 'Copy answer')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {msg.sender === 'user' && (
                    <div className="w-8 h-8 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center shrink-0">
                      <User size={14} />
                    </div>
                  )}
                </div>
              ))}
              {chatLoading && (
                <div className="flex gap-3 justify-start items-center">
                  <div className="w-8 h-8 rounded-xl bg-[#102E70] text-white flex items-center justify-center shrink-0">
                    <Loader2 size={14} className="animate-spin text-[#FF6D5C]" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-xs text-slate-400">
                    {L('جاري التفكير وصياغة الرد الإداري...', 'Thinking...')}
                  </div>
                </div>
              )}
            </div>

            {/* Input Bar */}
            <form onSubmit={(e) => { e.preventDefault(); handleSendChat(); }} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={L('اكتب استفسارك الإداري أو التسويقي حول معرضك...', 'Ask a question about running or marketing your exhibition...')}
                disabled={chatLoading}
                className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#0868E9] outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="px-5 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                <Send size={15} />
                <span className="hidden sm:inline">{L('إرسال', 'Send')}</span>
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
