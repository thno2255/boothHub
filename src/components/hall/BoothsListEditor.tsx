"use client"

import { useState, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import type { PlanImportResult } from '@/components/hall/PlanImageImport';
import { Plus, Trash2, Edit3, Save, CheckCircle2, AlertCircle, Store, Maximize2, Search, ArrowRight, ShieldCheck, Layers, Loader2, X, RotateCcw, Check, Wand2, ScanSearch, ImageIcon } from 'lucide-react';
import { SimpleBoothInput, saveExhibitionBoothsList, getExhibitionFloorplanData } from '@/app/actions/floorplan';
import { dirOf, tr } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';
import { compareBoothNumbers } from '@/lib/format';

// The plan reader (and its text-reading engine) loads only when the organizer opens it
const PlanImageImport = dynamic(() => import('@/components/hall/PlanImageImport'), { ssr: false });

interface BoothsListEditorProps {
  exhibitionId: string;
  exhibitionTitle: string;
  initialBooths?: SimpleBoothInput[];
  bookedBoothIds?: string[];
  bookingStatusMap?: Record<string, 'pending' | 'confirmed'>;
  onSaved?: () => void;
  /** Told whenever the list gains or loses unsaved changes */
  onDirtyChange?: (dirty: boolean) => void;
  onCancel?: () => void;
  onSwitchToFloorplan?: () => void;
  /** Plan image shown to customers above the list */
  initialPlanImageUrl?: string | null;
  /** Open the "read booths from a plan image" window straight away */
  autoOpenImport?: boolean;
}

export default function BoothsListEditor({
  exhibitionId,
  exhibitionTitle,
  initialBooths = [],
  bookedBoothIds = [],
  bookingStatusMap = {},
  onSaved,
  onDirtyChange,
  onCancel,
  onSwitchToFloorplan,
  initialPlanImageUrl = null,
  autoOpenImport = false,
}: BoothsListEditorProps) {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  // 1. Booths State
  const [booths, setBooths] = useState<SimpleBoothInput[]>(() => {
    if (initialBooths && initialBooths.length > 0) return initialBooths;
    // Default starter booths if empty
    return [
      { booth_number: 'A-01', name: L('جناح رئيسي', 'Main booth'), size_sqm: 16, width_m: 4, height_m: 4, price: 6000, description: L('طاقة كهربائية، طاولة وكراسي', 'Power, table and chairs'), operational_status: 'operational' },
      { booth_number: 'A-02', name: L('جناح قياسي', 'Standard booth'), size_sqm: 12, width_m: 4, height_m: 3, price: 4500, description: L('طاقة كهربائية، طاولة', 'Power, table'), operational_status: 'operational' },
      { booth_number: 'A-03', name: L('جناح قياسي', 'Standard booth'), size_sqm: 12, width_m: 4, height_m: 3, price: 4500, description: L('طاقة كهربائية، طاولة', 'Power, table'), operational_status: 'operational' },
      { booth_number: 'B-01', name: L('جناح مميز', 'Premium booth'), size_sqm: 20, width_m: 5, height_m: 4, price: 8500, description: L('طاقة ثلاثية، شاشة LED، أثاث فاخر', 'Three-phase power, LED screen, premium furniture'), operational_status: 'operational' }
    ];
  });

  // Selected booth for edit modal or inline editing
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // Form State for Adding / Editing
  const [formData, setFormData] = useState<SimpleBoothInput>({
    booth_number: '',
    name: '',
    size_sqm: 12,
    width_m: 4,
    height_m: 3,
    price: 5000,
    description: '',
    operational_status: 'operational'
  });

  // Filter & Search States
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'available' | 'pending' | 'booked' | 'maintenance'>('all');

  // Bulk Generator State
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkPrefix, setBulkPrefix] = useState('B-');
  const [bulkStartNumber, setBulkStartNumber] = useState(1);
  const [bulkCount, setBulkCount] = useState(5);
  const [bulkArea, setBulkArea] = useState(12);
  const [bulkPrice, setBulkPrice] = useState(5000);
  const [bulkCategory, setBulkCategory] = useState(() => L('جناح قياسي', 'Standard booth'));

  // Plan image shown to customers, and the window that reads booths from it
  const [planImageUrl, setPlanImageUrl] = useState<string | null>(initialPlanImageUrl);

  // Unsaved changes: compare with what was last loaded or saved
  const snapshotOf = (list: SimpleBoothInput[], img: string | null) => JSON.stringify({ list, img });
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshotOf(booths, planImageUrl));
  const dirty = useMemo(() => snapshotOf(booths, planImageUrl) !== savedSnapshot, [booths, planImageUrl, savedSnapshot]);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  const [showImport, setShowImport] = useState(autoOpenImport);

  // Feedback States
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const bookedSet = useMemo(() => new Set(bookedBoothIds), [bookedBoothIds]);

  // Compute stats
  const stats = useMemo(() => {
    let available = 0;
    let pending = 0;
    let booked = 0;
    let maintenance = 0;

    booths.forEach(b => {
      const bStatus = b.id ? bookingStatusMap[b.id] : undefined;
      const isBooked = b.id && bookedSet.has(b.id);

      if (bStatus === 'confirmed' || (isBooked && !bStatus)) {
        booked++;
      } else if (bStatus === 'pending') {
        pending++;
      } else if (b.operational_status === 'maintenance' || b.operational_status === 'disabled') {
        maintenance++;
      } else {
        available++;
      }
    });

    return { total: booths.length, available, pending, booked, maintenance };
  }, [booths, bookingStatusMap, bookedSet]);

  // Handle Form Input Changes
  const handleInputChange = (field: keyof SimpleBoothInput, value: any) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      // Auto-calculate size if width and height changed
      if (field === 'width_m' || field === 'height_m') {
        const w = field === 'width_m' ? Number(value) : Number(prev.width_m || 0);
        const h = field === 'height_m' ? Number(value) : Number(prev.height_m || 0);
        if (w > 0 && h > 0) {
          updated.size_sqm = Math.round(w * h * 10) / 10;
        }
      }
      return updated;
    });
  };

  // Start Editing Booth
  const handleStartEdit = (index: number) => {
    setEditingIndex(index);
    setFormData({ ...booths[index] });
  };

  // Cancel Editing
  const handleCancelEdit = () => {
    setEditingIndex(null);
    setFormData({
      booth_number: '',
      name: '',
      size_sqm: 12,
      width_m: 4,
      height_m: 3,
      price: 5000,
      description: '',
      operational_status: 'operational'
    });
    setErrorMsg(null);
  };

  // Save (Add or Update) Booth in local state
  const handleSaveBoothForm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const num = formData.booth_number.trim();
    if (!num) {
      setErrorMsg(L('يرجى تحديد رقم البوث', 'Enter a booth number'));
      return;
    }

    // Check duplicate number
    const existingIndex = booths.findIndex((b, idx) => b.booth_number.trim().toUpperCase() === num.toUpperCase() && idx !== editingIndex);
    if (existingIndex !== -1) {
      setErrorMsg(L(`رقم البوث (${num}) مستخدم بالفعل لبوث آخر. يرجى اختيار رقم فريد.`, `Booth number ${num} is already used by another booth. Choose a unique number.`));
      return;
    }

    if (formData.size_sqm <= 0) {
      setErrorMsg(L('يجب أن تكون مساحة البوث أكبر من 0 م²', 'Booth area must be greater than 0 m²'));
      return;
    }

    if (formData.price < 0) {
      setErrorMsg(L('سعر البوث لا يمكن أن يكون سالباً', 'Booth price cannot be negative'));
      return;
    }

    if (editingIndex !== null) {
      // Update existing
      setBooths(prev => {
        const next = [...prev];
        next[editingIndex] = { ...formData, booth_number: num };
        return next;
      });
      handleCancelEdit();
    } else {
      // Add new
      setBooths(prev => [...prev, { ...formData, booth_number: num }]);
      setFormData({
        booth_number: '',
        name: '',
        size_sqm: 12,
        width_m: 4,
        height_m: 3,
        price: 5000,
        description: '',
        operational_status: 'operational'
      });
    }
  };

  // Delete Booth (strictly protecting booked booths)
  const handleDeleteBooth = (index: number) => {
    const booth = booths[index];
    if (booth.id && bookedSet.has(booth.id)) {
      setErrorMsg(L(`لا يمكن حذف البوث رقم (${booth.booth_number}) لوجود حجز مؤكد أو قيد المعالجة عليه.`, `Booth ${booth.booth_number} cannot be deleted because it has a confirmed or pending booking.`));
      return;
    }

    if (editingIndex === index) {
      handleCancelEdit();
    } else if (editingIndex !== null && index < editingIndex) {
      // The row being edited moves up one place; keep pointing at the same booth
      setEditingIndex(editingIndex - 1);
    }
    setBooths(prev => prev.filter((_, idx) => idx !== index));
  };

  // Bulk Generate Booths
  const handleBulkGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const newItems: SimpleBoothInput[] = [];
    const existingNumbers = new Set(booths.map(b => b.booth_number.trim().toUpperCase()));

    for (let i = 0; i < bulkCount; i++) {
      const numVal = bulkStartNumber + i;
      const numStr = `${bulkPrefix}${numVal < 10 ? '0' + numVal : numVal}`;
      if (!existingNumbers.has(numStr.toUpperCase())) {
        newItems.push({
          booth_number: numStr,
          name: bulkCategory,
          size_sqm: bulkArea,
          price: bulkPrice,
          operational_status: 'operational',
          description: L('تجهيز قياسي (طاولة وكراسي، طاقة كهربائية)', 'Standard setup (table and chairs, power)')
        });
        existingNumbers.add(numStr.toUpperCase());
      }
    }

    if (newItems.length === 0) {
      setErrorMsg(L('جميع أرقام البوثات الناتجة مستخدمة مسبقاً، يرجى تغيير البادئة أو رقم البداية.', 'All generated booth numbers are already in use. Change the prefix or the start number.'));
      return;
    }

    setBooths(prev => [...prev, ...newItems]);
    setShowBulkModal(false);
    setSuccessMsg(L(`تم توليد ${newItems.length} بوث جديد بنجاح!`, `${newItems.length} new booths added.`));
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  // Booths read from a plan image: same number updates its size and price (unless booked), new numbers are added
  const handleImported = (result: PlanImportResult) => {
    setShowImport(false);
    setPlanImageUrl(result.imageUrl);
    let added = 0, updated = 0;
    setBooths(prev => {
      // Starter examples that were never saved make way for the real booths
      const base = prev.some(b => b.id) ? [...prev] : [];
      const index = new Map(base.map((b, i) => [b.booth_number.trim().toUpperCase(), i]));
      for (const r of result.booths) {
        const i = index.get(r.booth_number.toUpperCase());
        if (i !== undefined) {
          const cur = base[i];
          const locked = cur.id && (bookedSet.has(cur.id) || bookingStatusMap[cur.id]);
          if (!locked) { base[i] = { ...cur, size_sqm: r.size_sqm, price: r.price, width_m: r.width_m, height_m: r.height_m }; updated++; }
        } else {
          base.push({ booth_number: r.booth_number, name: '', size_sqm: r.size_sqm, price: r.price, width_m: r.width_m, height_m: r.height_m, description: '', operational_status: 'operational' });
          added++;
        }
      }
      return base;
    });
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(L(`تمت إضافة البوثات من المخطط (${added} جديد، ${updated} محدّث). راجعها ثم اضغط «حفظ ونشر البوثات».`, `Booths added from the plan (${added} new, ${updated} updated). Review them, then press "Save and publish booths".`)), 0);
  };

  // Save All to Server
  const handleSaveToServer = async () => {
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await saveExhibitionBoothsList({
        exhibitionId,
        booths,
        planImageUrl,
      });

      if (!res.success) {
        setErrorMsg(res.error || L('فشل حفظ البوثات في قاعدة البيانات', 'Could not save the booths'));
      } else {
        setSuccessMsg(res.message || L('تم حفظ قائمة بوثات المعرض بنجاح!', 'Booth list saved.'));
        // Pick up the ids the server gave new booths, so the next save updates them instead of re-creating them
        const fresh = await getExhibitionFloorplanData(exhibitionId);
        if (fresh) {
          const list: SimpleBoothInput[] = fresh.booths.map(b => ({
            id: b.id, booth_number: b.booth_number, name: b.name, size_sqm: b.size_sqm, price: b.price,
            width_m: b.width_m, height_m: b.height_m, description: b.name, operational_status: b.operational_status || 'operational',
          }));
          setBooths(list);
          setEditingIndex(null);
          setSavedSnapshot(snapshotOf(list, planImageUrl));
        } else {
          setSavedSnapshot(snapshotOf(booths, planImageUrl));
        }
        if (onSaved) {
          setTimeout(() => onSaved(), 1000);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || L('حدث خطأ غير متوقع أثناء الحفظ', 'Something went wrong while saving'));
    } finally {
      setSaving(false);
    }
  };

  // Filtered booths list
  const filteredBooths = useMemo(() => {
    return [...booths].sort((a, b) => compareBoothNumbers(a.booth_number, b.booth_number)).filter(b => {
      // Search filter
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchNum = b.booth_number.toLowerCase().includes(q);
        const matchName = b.name?.toLowerCase().includes(q);
        const matchDesc = b.description?.toLowerCase().includes(q);
        if (!matchNum && !matchName && !matchDesc) return false;
      }

      // Status filter
      if (filterStatus === 'all') return true;

      const bStatus = b.id ? bookingStatusMap[b.id] : undefined;
      const isBooked = b.id && bookedSet.has(b.id);

      if (filterStatus === 'booked') {
        return bStatus === 'confirmed' || (isBooked && !bStatus);
      }
      if (filterStatus === 'pending') {
        return bStatus === 'pending';
      }
      if (filterStatus === 'maintenance') {
        return b.operational_status === 'maintenance' || b.operational_status === 'disabled';
      }
      if (filterStatus === 'available') {
        return !bStatus && !isBooked && b.operational_status === 'operational';
      }

      return true;
    });
  }, [booths, searchTerm, filterStatus, bookingStatusMap, bookedSet]);

  return (
    <div className="bg-[#F8FAFC] h-full min-h-0 flex-1 flex flex-col font-sans text-right select-none overflow-hidden" dir={dirOf(lang)}>
      {/* Top Header Bar */}
      <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0 z-20 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center font-bold shrink-0">
            <Store size={22} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#102E70] truncate">{L('إدارة بوثات المعرض (قائمة منظمة)', 'Exhibition booths (list)')}</h1>
              <span className="text-xs bg-[#EDF5FF] text-[#0868E9] px-2.5 py-0.5 rounded-full font-semibold truncate max-w-[160px]">
                {exhibitionTitle}
              </span>
            </div>
            <p className="text-xs text-[#65789A] hidden sm:block">
              {L('إضافة وتعديل وحذف بوثات المعرض، وتحديد الأسعار والمساحات والمواصفات بدون مخطط بصري.', 'Add, edit and delete booths and set prices, sizes and details without a hall plan.')}
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0">
          {onSwitchToFloorplan && (
            <button
              onClick={onSwitchToFloorplan}
              type="button"
              className="hidden md:flex items-center gap-1.5 px-3 py-2 bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#102E70] rounded-xl text-xs font-bold transition-all"
              title={L('التحويل إلى تصميم المخطط التفاعلي', 'Switch to the interactive hall plan')}
            >
              <Layers size={14} className="text-[#0868E9]" />
              <span>{L('التحويل لمخطط تفاعلي', 'Switch to interactive plan')}</span>
            </button>
          )}

          <button
            onClick={() => setShowImport(true)}
            type="button"
            className="flex items-center gap-1.5 px-3 py-2 bg-[#EDF5FF] hover:bg-[#0868E9]/10 text-[#0868E9] rounded-xl text-xs font-bold transition-all border border-[#0868E9]/20"
          >
            <ScanSearch size={14} />
            <span>{L('اقرأ من صورة المخطط', 'Read from plan image')}</span>
          </button>

          <button
            onClick={() => setShowBulkModal(true)}
            type="button"
            className="flex items-center gap-1.5 px-3 py-2 bg-[#EDF5FF] hover:bg-[#0868E9]/10 text-[#0868E9] rounded-xl text-xs font-bold transition-all border border-[#0868E9]/20"
          >
            <Wand2 size={14} />
            <span>{L('توليد سريع', 'Quick generate')}</span>
          </button>

          <button
            onClick={handleSaveToServer}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#0868E9] hover:bg-[#0868E9]/90 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#0868E9]/20 disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>{L('جاري الحفظ...', 'Saving...')}</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>{L('حفظ ونشر البوثات', 'Save and publish booths')}</span>
              </>
            )}
          </button>

          {onCancel && (
            <button
              onClick={() => {
                if (dirty && !window.confirm(L('عندك تعديلات على البوثات ما انحفظت. تبي تطلع بدون حفظ؟', 'You have unsaved booth changes. Leave without saving?'))) return;
                onCancel();
              }}
              className="p-2 hover:bg-gray-100 rounded-xl text-[#65789A]"
              title={L('إغلاق', 'Close')}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Notifications Banner */}
      {errorMsg && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 text-xs text-red-700 flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-red-500 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-600">
            <X size={14} />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="bg-green-50 border-b border-green-200 px-6 py-2.5 text-xs text-green-700 flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-green-500 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-green-400 hover:text-green-600">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Plan image shown to customers above the booth list */}
      {planImageUrl && (
        <div className="mx-4 sm:mx-6 mt-3 flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-2.5 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={planImageUrl} alt="" className="h-12 w-20 rounded-lg object-cover ring-1 ring-slate-200" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-bold text-[#102E70] flex items-center gap-1"><ImageIcon size={13} className="text-[#0868E9]" />{L('صورة المخطط تظهر للعملاء فوق القائمة', 'Customers see this plan image above the list')}</p>
            <p className="text-[#65789A]">{L('تُحفظ مع «حفظ ونشر البوثات».', 'Saved with "Save and publish booths".')}</p>
          </div>
          <a href={planImageUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#0868E9]">{L('عرض', 'View')}</a>
          <button type="button" onClick={() => setPlanImageUrl(null)} className="text-xs font-bold text-red-600">{L('إزالة', 'Remove')}</button>
        </div>
      )}
      {showImport && (
        <PlanImageImport exhibitionId={exhibitionId} target="list" onDone={handleImported} onClose={() => setShowImport(false)} />
      )}

      {/* Stats Summary Bar */}
      <div className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-[#65789A] font-medium">{L('إجمالي البوثات:', 'Total booths:')} <strong className="text-[#102E70] font-bold">{stats.total}</strong></span>
          <span className="text-gray-300 hidden sm:inline">•</span>
          
          <button
            onClick={() => setFilterStatus('available')}
            className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              filterStatus === 'available' ? 'bg-green-100 text-green-800 ring-2 ring-green-400' : 'bg-green-50 text-green-700 hover:bg-green-100'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
            <span>{L('متاح', 'Available')}: {stats.available}</span>
          </button>

          <button
            onClick={() => setFilterStatus('pending')}
            className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              filterStatus === 'pending' ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-400' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>{L('قيد المراجعة', 'Under review')}: {stats.pending}</span>
          </button>

          <button
            onClick={() => setFilterStatus('booked')}
            className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              filterStatus === 'booked' ? 'bg-red-100 text-red-800 ring-2 ring-red-400' : 'bg-red-50 text-red-700 hover:bg-red-100'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-500"></span>
            <span>{L('محجوز ومؤكد', 'Booked')}: {stats.booked}</span>
          </button>

          <button
            onClick={() => setFilterStatus('maintenance')}
            className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              filterStatus === 'maintenance' ? 'bg-slate-200 text-slate-800 ring-2 ring-slate-400' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-slate-400"></span>
            <span>{L('تحت الصيانة', 'Under maintenance')}: {stats.maintenance}</span>
          </button>

          {filterStatus !== 'all' && (
            <button
              onClick={() => setFilterStatus('all')}
              className="text-[#0868E9] text-[11px] underline hover:text-[#102E70] px-1"
            >
              {L('عرض الكل', 'Show all')}
            </button>
          )}
        </div>

        {/* Quick Search */}
        <div className="relative min-w-[200px]">
          <input
            type="text"
            placeholder={L('بحث برقم البوث أو الفئة...', 'Search by booth number or type...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full ps-3 pe-8 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs focus:outline-none focus:border-[#0868E9]"
          />
          <Search size={14} className="absolute end-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      {/* Main Content Workspace (Split Columns) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* RIGHT COLUMN: Booths Table / Cards (Takes remaining width) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 order-2 lg:order-1">
          {filteredBooths.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F0] p-12 text-center shadow-xs">
              <Store size={44} className="text-gray-300 mx-auto mb-3" />
              <h3 className="font-bold text-base text-[#102E70] mb-1">{L('لا توجد بوثات مطابقة', 'No matching booths')}</h3>
              <p className="text-xs text-[#65789A] max-w-sm mx-auto mb-4">
                {searchTerm || filterStatus !== 'all' 
                  ? L('جرب تغيير فلاتر البحث أو تصفية الحالة لعرض البوثات المطلوبة.', 'Try changing the search or the status filter.')
                  : L('لم تقم بإضافة أي بوثات بعد. استخدم النموذج الجانبي لإضافة بوثاتك الأولى أو أداة التوليد السريع.', 'No booths yet. Use the side form to add your first booths, or use Quick generate.')}
              </p>
              {(searchTerm || filterStatus !== 'all') && (
                <button
                  onClick={() => { setSearchTerm(''); setFilterStatus('all'); }}
                  className="px-4 py-2 bg-[#EDF5FF] text-[#0868E9] rounded-xl text-xs font-bold hover:bg-[#0868E9] hover:text-white transition-all"
                >
                  {L('إعادة ضبط الفلاتر', 'Reset filters')}
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#65789A] font-bold">
                    <tr>
                      <th className="p-3.5">{L('رقم البوث', 'Booth no.')}</th>
                      <th className="p-3.5">{L('اسم/فئة البوث', 'Name / type')}</th>
                      <th className="p-3.5">{L('المساحة والأبعاد', 'Size')}</th>
                      <th className="p-3.5">{L('السعر', 'Price')}</th>
                      <th className="p-3.5">{L('الوصف والتجهيزات', 'Description and amenities')}</th>
                      <th className="p-3.5">{L('الحالة', 'Status')}</th>
                      <th className="p-3.5 text-center">{L('إجراءات', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70">
                    {filteredBooths.map((booth, idx) => {
                      const originalIndex = booths.findIndex(b => b === booth);
                      const isBooked = booth.id && bookedSet.has(booth.id);
                      const bookingStatus = booth.id ? bookingStatusMap[booth.id] : undefined;
                      const isEditing = editingIndex === originalIndex;

                      return (
                        <tr 
                          key={booth.id || `booth-${idx}`} 
                          className={`hover:bg-[#F8FAFC]/80 transition-colors ${isEditing ? 'bg-blue-50/50' : ''}`}
                        >
                          {/* Booth Number */}
                          <td className="p-3.5 font-bold font-mono text-[#102E70] text-sm whitespace-nowrap">
                            <span className="px-2.5 py-1 bg-[#EDF5FF] text-[#0868E9] rounded-lg">
                              {booth.booth_number}
                            </span>
                          </td>

                          {/* Booth Name / Category */}
                          <td className="p-3.5 font-medium text-[#102E70]">
                            {booth.name ? (
                              <span>{booth.name}</span>
                            ) : (
                              <span className="text-gray-400 text-[11px]">{L('قياسي', 'Standard')}</span>
                            )}
                          </td>

                          {/* Area & Dimensions */}
                          <td className="p-3.5 whitespace-nowrap">
                            <span className="font-bold text-[#102E70] block">{booth.size_sqm} {L('م²', 'm²')}</span>
                            {booth.width_m && booth.height_m ? (
                              <span className="text-[11px] text-[#65789A] block">
                                {booth.width_m}{L('م', 'm')} × {booth.height_m}{L('م', 'm')}
                              </span>
                            ) : null}
                          </td>

                          {/* Price */}
                          <td className="p-3.5 whitespace-nowrap">
                            <span className="font-bold text-[#0868E9] text-sm block">
                              {booth.price.toLocaleString('en-US')} {L('ر.س', 'SAR')}
                            </span>
                          </td>

                          {/* Description & Amenities */}
                          <td className="p-3.5 max-w-[240px]">
                            <p className="text-[#65789A] text-[11px] line-clamp-2 leading-relaxed">
                              {booth.description || (Array.isArray(booth.amenities) && booth.amenities.length > 0 ? booth.amenities.join(L('، ', ', ')) : L('تجهيزات قياسية', 'Standard amenities'))}
                            </p>
                          </td>

                          {/* Status Badge */}
                          <td className="p-3.5 whitespace-nowrap">
                            {bookingStatus === 'confirmed' || (isBooked && !bookingStatus) ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200 flex items-center gap-1.5 w-fit">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                <span>{L('محجوز ومؤكد', 'Booked')}</span>
                              </span>
                            ) : bookingStatus === 'pending' ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700 border border-amber-200 flex items-center gap-1.5 w-fit">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                <span>{L('قيد المراجعة', 'Under review')}</span>
                              </span>
                            ) : booth.operational_status === 'maintenance' ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1.5 w-fit">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                <span>{L('تحت الصيانة', 'Under maintenance')}</span>
                              </span>
                            ) : booth.operational_status === 'disabled' ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1.5 w-fit">
                                <span>{L('غير متاح', 'Unavailable')}</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-green-100 text-green-700 border border-green-200 flex items-center gap-1.5 w-fit">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                <span>{L('متاح للحجز', 'Available')}</span>
                              </span>
                            )}
                          </td>

                          {/* Action Buttons */}
                          <td className="p-3.5 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleStartEdit(originalIndex)}
                                disabled={Boolean(isBooked || bookingStatus)}
                                aria-label={L(`تعديل البوث ${booth.booth_number}`, `Edit booth ${booth.booth_number}`)}
                                className={`p-1.5 rounded-lg border transition-all ${
                                  isBooked || bookingStatus
                                    ? 'opacity-30 cursor-not-allowed bg-gray-50 text-gray-400 border-gray-200'
                                    : isEditing ? 'bg-[#0868E9] text-white border-[#0868E9]' : 'hover:bg-blue-50 text-[#0868E9] border-[#E2E8F0]'
                                }`}
                                title={isBooked || bookingStatus ? L('عليه حجز، فرقمه ومساحته وسعره وحالته مقفلة', 'It has a booking, so its number, size, price and status are locked') : L('تعديل بيانات البوث', 'Edit booth')}
                              >
                                <Edit3 size={14} />
                              </button>

                              <button
                                onClick={() => handleDeleteBooth(originalIndex)}
                                disabled={Boolean(isBooked || bookingStatus)}
                                className={`p-1.5 rounded-lg border transition-all ${
                                  isBooked || bookingStatus 
                                    ? 'opacity-30 cursor-not-allowed bg-gray-50 text-gray-400 border-gray-200' 
                                    : 'hover:bg-red-50 text-red-500 border-red-200'
                                }`}
                                title={isBooked || bookingStatus ? L('لا يمكن حذف البوث لوجود حجز مرتبط به', 'This booth has a booking and cannot be deleted') : L('حذف البوث', 'Delete booth')}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* LEFT COLUMN: Add / Edit Form Sidebar (Fixed width on large screens) */}
        <div className="w-full lg:w-96 bg-white border-t lg:border-t-0 lg:border-s border-[#E2E8F0] p-5 shrink-0 overflow-y-auto order-1 lg:order-2 shadow-xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E2E8F0]">
            <div>
              <span className="text-[11px] text-[#65789A]">
                {editingIndex !== null ? L('تعديل بيانات البوث', 'Edit booth') : L('إضافة بوث جديد للمعرض', 'Add a new booth')}
              </span>
              <h3 className="font-bold text-base text-[#102E70]">
                {editingIndex !== null ? L(`بوث (${formData.booth_number})`, `Booth ${formData.booth_number}`) : L('نموذج بوث جديد', 'New booth')}
              </h3>
            </div>

            {editingIndex !== null && (
              <button
                onClick={handleCancelEdit}
                className="text-xs text-[#65789A] hover:text-[#102E70] px-2 py-1 bg-gray-100 rounded-lg"
              >
                {L('إلغاء التعديل', 'Cancel edit')}
              </button>
            )}
          </div>

          <form onSubmit={handleSaveBoothForm} className="space-y-3.5 text-xs">
            {/* Booth Number & Name */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('رقم البوث *', 'Booth number *')}</label>
                <input
                  type="text"
                  required
                  placeholder={L('مثال: A-01', 'e.g. A-01')}
                  value={formData.booth_number}
                  onChange={(e) => handleInputChange('booth_number', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold font-mono text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('اسم/فئة البوث', 'Name / type')}</label>
                <input
                  type="text"
                  placeholder={L('اختياري (VIP / قياسي)', 'Optional (VIP / Standard)')}
                  value={formData.name || ''}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
              </div>
            </div>

            {/* Area in SQM */}
            <div>
              <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('المساحة بالمتر المربع *', 'Area in square meters *')}</label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="1"
                  step="0.5"
                  value={formData.size_sqm}
                  onChange={(e) => handleInputChange('size_sqm', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
                <span className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-[11px]">{L('م²', 'm²')}</span>
              </div>
            </div>

            {/* Optional Dimensions: Width & Length */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('العرض (متر) - اختياري', 'Width (m), optional')}</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  placeholder="4"
                  value={formData.width_m || ''}
                  onChange={(e) => handleInputChange('width_m', e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('الطول (متر) - اختياري', 'Length (m), optional')}</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  placeholder="3"
                  value={formData.height_m || ''}
                  onChange={(e) => handleInputChange('height_m', e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
              </div>
            </div>

            {/* Price in SAR */}
            <div>
              <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('سعر الحجز *', 'Booking price *')}</label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="0"
                  step="100"
                  value={formData.price}
                  onChange={(e) => handleInputChange('price', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold text-[#0868E9] focus:outline-none focus:border-[#0868E9]"
                />
                <span className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-[11px]">{L('ريال', 'SAR')}</span>
              </div>
            </div>

            {/* Description & Included Amenities */}
            <div>
              <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('وصف وتجهيزات البوث (اختياري)', 'Description and amenities (optional)')}</label>
              <textarea
                rows={2}
                placeholder={L('مثال: يشمل طاقة كهربائية، طاولة اجتماعات وكراسي، إنترنت...', 'e.g. includes power, a meeting table and chairs, internet...')}
                value={formData.description || ''}
                onChange={(e) => handleInputChange('description', e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#102E70] focus:outline-none focus:border-[#0868E9] resize-none"
              />
            </div>

            {/* Operational Status */}
            <div>
              <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('حالة البوث', 'Booth status')}</label>
              <select
                value={formData.operational_status || 'operational'}
                onChange={(e) => handleInputChange('operational_status', e.target.value as any)}
                className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-medium text-[#102E70] focus:outline-none focus:border-[#0868E9]"
              >
                <option value="operational">{L('متاح للحجز (جاهز)', 'Available (ready)')}</option>
                <option value="maintenance">{L('تحت الصيانة', 'Under maintenance')}</option>
                <option value="disabled">{L('غير متاح للحجز', 'Not available')}</option>
              </select>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full py-2.5 bg-[#102E70] hover:bg-[#102E70]/90 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm mt-2"
            >
              {editingIndex !== null ? (
                <>
                  <Check size={14} />
                  <span>{L('تحديث بيانات البوث', 'Update booth')}</span>
                </>
              ) : (
                <>
                  <Plus size={14} />
                  <span>{L('إضافة البوث إلى القائمة', 'Add booth to list')}</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Notice */}
          <div className="mt-5 p-3 bg-blue-50/60 border border-blue-100 rounded-xl text-[11px] text-[#0868E9]">
            <p className="font-semibold mb-1">{L('ملاحظة أمان الحجوزات:', 'Booking safety note:')}</p>
            <p className="text-gray-600 leading-relaxed">
              {L('البوثات التي تحتوي على حجوزات مؤكدة أو قيد المراجعة لا يمكن حذفها، لحماية بيانات العارضين وحجوزاتهم.', 'Booths with confirmed or pending bookings cannot be deleted, to protect exhibitors and their bookings.')}
            </p>
          </div>
        </div>
      </div>

      {/* Bulk Generator Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E2E8F0] relative animate-in fade-in zoom-in-95 duration-150 text-right">
            <button 
              onClick={() => setShowBulkModal(false)}
              className="absolute top-5 end-5 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-xl bg-[#EDF5FF] text-[#0868E9] flex items-center justify-center font-bold">
                <Wand2 size={18} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#102E70]">{L('توليد بوثات متعددة دفعة واحدة', 'Generate several booths at once')}</h3>
                <p className="text-xs text-[#65789A]">{L('إنشاء مجموعة بوثات متطابقة بالأبعاد والأسعار لتوفير الوقت.', 'Create a set of booths with the same size and price.')}</p>
              </div>
            </div>

            <form onSubmit={handleBulkGenerate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('بادئة الترقيم', 'Number prefix')}</label>
                  <input
                    type="text"
                    required
                    value={bulkPrefix}
                    onChange={(e) => setBulkPrefix(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold font-mono text-[#102E70]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('رقم البداية', 'Start number')}</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={bulkStartNumber}
                    onChange={(e) => setBulkStartNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold text-[#102E70]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('عدد البوثات', 'Number of booths')}</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={bulkCount}
                    onChange={(e) => setBulkCount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold text-[#102E70]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('المساحة الموحدة (م²)', 'Area each (m²)')}</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={bulkArea}
                    onChange={(e) => setBulkArea(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold text-[#102E70]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('السعر الموحد (ريال سعودي)', 'Price each (SAR)')}</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  required
                  value={bulkPrice}
                  onChange={(e) => setBulkPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl font-bold text-[#0868E9]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#102E70] block mb-1">{L('فئة البوث', 'Booth type')}</label>
                <input
                  type="text"
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#102E70]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#0868E9] hover:bg-[#0868E9]/90 text-white font-bold rounded-xl text-xs transition-all"
                >
                  {L('توليد وإضافة للقائمة', 'Generate and add')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold"
                >
                  {L('إلغاء', 'Cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}