"use client"
import React, { useState, useRef, useEffect } from 'react';
import { 
  ZoomIn, ZoomOut, RotateCcw, Plus, Copy, Trash2, RotateCw, Save, 
  Move, CheckCircle2, AlertCircle, Eye, Layers, Grid, Info, DollarSign,
  Maximize2, ArrowRight, ShieldCheck, Sparkles, RefreshCw
} from 'lucide-react';
import { BoothInput, HallDimensions, saveExhibitionFloorplan } from '@/app/actions/floorplan';
import { dirOf, tr, type Lang } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';

interface FloorplanEditorProps {
  exhibitionId: string
  exhibitionTitle: string
  initialHall?: HallDimensions
  initialBooths?: BoothInput[]
  bookedBoothIds?: string[]
  bookingStatusMap?: Record<string, 'pending' | 'confirmed'>
  onSaved?: () => void
  onCancel?: () => void
}

// Module-level default values for auto-layout generation
const DEFAULT_BOOTH_WIDTH = 3;
const DEFAULT_BOOTH_HEIGHT = 3;
const DEFAULT_PRICE_PER_SQM = 500;
const DEFAULT_UNIFORM_PRICE = 4500;
const DEFAULT_PRICING_MODE: 'per_sqm' | 'uniform' | 'custom' = 'per_sqm';

interface GenerateBoothsOptions {
  boothWidth?: number;
  boothHeight?: number;
  pricingMode?: 'per_sqm' | 'uniform' | 'custom';
  uniformPrice?: number;
  pricePerSqm?: number;
  lang?: Lang;
}

// Pure auto-layout generator independent of React component scope (No TDZ, no uninitialized state access)
function generateDefaultBooths(
  count: number,
  hWidth: number,
  hHeight: number,
  options?: GenerateBoothsOptions
): BoothInput[] {
  const list: BoothInput[] = [];
  const bW = options?.boothWidth ?? DEFAULT_BOOTH_WIDTH;
  const bH = options?.boothHeight ?? DEFAULT_BOOTH_HEIGHT;
  const pMode = options?.pricingMode ?? DEFAULT_PRICING_MODE;
  const uPrice = options?.uniformPrice ?? DEFAULT_UNIFORM_PRICE;
  const sqmPrice = options?.pricePerSqm ?? DEFAULT_PRICE_PER_SQM;

  const area = bW * bH;
  const price = pMode === 'uniform' ? uPrice : area * sqmPrice;

  // Available space with 2m margins and 2m aisles
  const margin = 2;
  const gap = 2;
  let currX = margin;
  let currY = margin;

  for (let i = 1; i <= count; i++) {
    if (currX + bW > hWidth - margin) {
      currX = margin;
      currY += bH + gap;
    }
    if (currY + bH > hHeight - margin) {
      // Hall full, wrap or stop
      currY = margin;
    }

    list.push({
      booth_number: `B-${i < 10 ? '0' + i : i}`,
      name: options?.lang === 'en' ? `Booth ${i}` : `بوث رقم ${i}`,
      width_m: bW,
      height_m: bH,
      size_sqm: area,
      price: price,
      x: Math.round(currX * 10) / 10,
      y: Math.round(currY * 10) / 10,
      rotation: 0,
      operational_status: 'operational'
    });

    currX += bW + gap;
  }
  return list;
}

export default function FloorplanEditor({
  exhibitionId,
  exhibitionTitle,
  initialHall = { width_m: 40, height_m: 30, total_area_sqm: 1200 },
  initialBooths = [],
  bookedBoothIds = [],
  bookingStatusMap = {},
  onSaved,
  onCancel
}: FloorplanEditorProps) {
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  // 1. Hall Dimensions State
  const [hall, setHall] = useState<HallDimensions>(initialHall);

  // 2. Default booth dimensions and pricing configuration states (Initialized first)
  const [defaultBoothWidth, setDefaultBoothWidth] = useState<number>(DEFAULT_BOOTH_WIDTH);
  const [defaultBoothHeight, setDefaultBoothHeight] = useState<number>(DEFAULT_BOOTH_HEIGHT);
  const [defaultPricePerSqm, setDefaultPricePerSqm] = useState<number>(DEFAULT_PRICE_PER_SQM);
  const [pricingMode, setPricingMode] = useState<'per_sqm' | 'uniform' | 'custom'>(DEFAULT_PRICING_MODE);
  const [uniformPrice, setUniformPrice] = useState<number>(DEFAULT_UNIFORM_PRICE);

  // 3. Booths State initialized safely with explicit values
  const [booths, setBooths] = useState<BoothInput[]>(() => {
    if (initialBooths && initialBooths.length > 0) return initialBooths;
    // Default initial 10 booths with grid layout
    return generateDefaultBooths(10, initialHall.width_m, initialHall.height_m, {
      boothWidth: DEFAULT_BOOTH_WIDTH,
      boothHeight: DEFAULT_BOOTH_HEIGHT,
      pricingMode: DEFAULT_PRICING_MODE,
      uniformPrice: DEFAULT_UNIFORM_PRICE,
      pricePerSqm: DEFAULT_PRICE_PER_SQM,
      lang
    });
  });

  // Selected booth for sidebar
  const [selectedBoothIndex, setSelectedBoothIndex] = useState<number | null>(0);

  // 4. Target count for mass-generator
  const [targetCount, setTargetCount] = useState<number>(booths.length || 10);

  // 5. Canvas Viewport States
  const [zoom, setZoom] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Dragging State
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragBoothIndex, setDragBoothIndex] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Feedback States
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // History for Undo / Redo
  const [history, setHistory] = useState<BoothInput[][]>([]);
  const [redoStack, setRedoStack] = useState<BoothInput[][]>([]);

  const svgRef = useRef<SVGSVGElement>(null);

  // Conversion: Visual scale (pixels per meter inside the canvas SVG)
  // Let canvas inner coordinate system be: 1 meter = 20 pixels
  const PPM = 20; // Pixels Per Meter
  const canvasWidthPx = Math.max(hall.width_m * PPM, 300);
  const canvasHeightPx = Math.max(hall.height_m * PPM, 200);

  const bookedSet = new Set(bookedBoothIds);

  // Save history snapshot before modifications
  const pushHistory = () => {
    setHistory(prev => [...prev.slice(-15), JSON.parse(JSON.stringify(booths))]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setRedoStack(prev => [...prev, JSON.parse(JSON.stringify(booths))]);
    setBooths(previous);
    setHistory(prev => prev.slice(0, -1));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory(prev => [...prev, JSON.parse(JSON.stringify(booths))]);
    setBooths(next);
    setRedoStack(prev => prev.slice(0, -1));
  };

  // Handle Mass Generate or Adjust Count
  const handleApplyCount = () => {
    if (targetCount <= 0) return;
    pushHistory();
    // Preserve any booths with active bookings!
    const preserved = booths.filter(b => b.id && bookedSet.has(b.id));
    const generated = generateDefaultBooths(targetCount, hall.width_m, hall.height_m, {
      boothWidth: defaultBoothWidth,
      boothHeight: defaultBoothHeight,
      pricingMode: pricingMode,
      uniformPrice: uniformPrice,
      pricePerSqm: defaultPricePerSqm,
      lang
    });
    
    // Merge: keep booked ones if present
    const combined = [...preserved];
    for (const gen of generated) {
      if (combined.length >= targetCount) break;
      if (!combined.some(c => c.booth_number === gen.booth_number)) {
        combined.push(gen);
      }
    }
    setBooths(combined);
    setSelectedBoothIndex(0);
    setSuccessMsg(L(`تم توليد ${combined.length} بوث وتوزيعها بنجاح داخل القاعة.`, `Generated ${combined.length} booths and placed them in the hall.`));
  };

  // Add a single new booth
  const handleAddBooth = () => {
    pushHistory();
    const nextNum = booths.length + 1;
    const bW = defaultBoothWidth;
    const bH = defaultBoothHeight;
    const area = bW * bH;
    const price = pricingMode === 'uniform' ? uniformPrice : area * defaultPricePerSqm;

    // Place at center of hall or next free spot
    const newX = Math.min(Math.max(2, hall.width_m / 2 - bW / 2), hall.width_m - bW);
    const newY = Math.min(Math.max(2, hall.height_m / 2 - bH / 2), hall.height_m - bH);

    const newBooth: BoothInput = {
      booth_number: `A-${nextNum < 10 ? '0' + nextNum : nextNum}`,
      name: L(`بوث ${nextNum}`, `Booth ${nextNum}`),
      width_m: bW,
      height_m: bH,
      size_sqm: area,
      price: price,
      x: Math.round(newX * 10) / 10,
      y: Math.round(newY * 10) / 10,
      rotation: 0,
      operational_status: 'operational'
    };

    setBooths(prev => [...prev, newBooth]);
    setSelectedBoothIndex(booths.length);
  };

  // Duplicate Booth
  const handleDuplicateBooth = (index: number) => {
    const target = booths[index];
    if (!target) return;
    pushHistory();

    const newBooth: BoothInput = {
      ...target,
      id: undefined, // Fresh booth
      booth_number: `${target.booth_number}-${L('نسخة', 'copy')}`,
      x: Math.min(target.x + target.width_m + 1, hall.width_m - target.width_m),
      y: Math.min(target.y + 1, hall.height_m - target.height_m),
      operational_status: 'operational'
    };

    setBooths(prev => [...prev, newBooth]);
    setSelectedBoothIndex(booths.length);
  };

  // Delete Booth (Forbidden if booked)
  const handleDeleteBooth = (index: number) => {
    const target = booths[index];
    if (!target) return;
    if (target.id && bookedSet.has(target.id)) {
      setErrorMsg(L(`لا يمكن حذف البوث (${target.booth_number}) لوجود حجز مؤكد أو جاري عليه!`, `Booth (${target.booth_number}) can’t be deleted because it has a confirmed or pending booking.`));
      return;
    }
    pushHistory();
    const updated = booths.filter((_, i) => i !== index);
    setBooths(updated);
    setSelectedBoothIndex(updated.length > 0 ? 0 : null);
  };

  // Rotate Booth 90 degrees
  const handleRotateBooth = (index: number) => {
    const target = booths[index];
    if (!target) return;
    pushHistory();

    // Swap width and height to physically rotate the bounding box inside hall
    const newW = target.height_m;
    const newH = target.width_m;
    const newRot = ((target.rotation || 0) + 90) % 360;

    // Clamp within hall bounds
    const clampedX = Math.min(target.x, Math.max(0, hall.width_m - newW));
    const clampedY = Math.min(target.y, Math.max(0, hall.height_m - newH));

    updateBooth(index, {
      width_m: newW,
      height_m: newH,
      rotation: newRot,
      x: clampedX,
      y: clampedY
    });
  };

  // Update booth properties
  const updateBooth = (index: number, updates: Partial<BoothInput>) => {
    setBooths(prev => {
      const copy = [...prev];
      const cur = copy[index];
      if (!cur) return prev;

      const updated = { ...cur, ...updates };

      // Re-calculate area if width or height changed
      if (updates.width_m !== undefined || updates.height_m !== undefined) {
        updated.size_sqm = Math.round(updated.width_m * updated.height_m * 10) / 10;
        if (pricingMode === 'per_sqm') {
          updated.price = Math.round(updated.size_sqm * defaultPricePerSqm);
        }
      }

      copy[index] = updated;
      return copy;
    });
  };

  // Apply Uniform or Per-Sqm pricing to all unbooked booths
  const handleApplyPricingToAll = () => {
    pushHistory();
    setBooths(prev => prev.map(b => {
      if (b.id && bookedSet.has(b.id)) return b; // Never alter booked booth price
      let newPrice = b.price;
      if (pricingMode === 'uniform') {
        newPrice = uniformPrice;
      } else if (pricingMode === 'per_sqm') {
        newPrice = Math.round(b.size_sqm * defaultPricePerSqm);
      }
      return { ...b, price: newPrice };
    }));
    setSuccessMsg(L('تم تحديث أسعار البوثات بنجاح وفق آلية التسعير المحددة.', 'Booth prices were updated using the chosen pricing method.'));
  };

  // Hall Dimensions update
  const handleHallChange = (key: 'width_m' | 'height_m', value: number) => {
    const val = Math.max(value, 5);
    setHall(prev => {
      const next = { ...prev, [key]: val };
      next.total_area_sqm = next.width_m * next.height_m;
      return next;
    });
  };

  // Dragging logic with SVG coordinates
  const handleMouseDown = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    setSelectedBoothIndex(index);
    setIsDragging(true);
    setDragBoothIndex(index);

    if (svgRef.current) {
      const pt = getSvgCoordinates(e);
      const target = booths[index];
      setDragOffset({
        x: pt.x - target.x,
        y: pt.y - target.y
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || dragBoothIndex === null || !svgRef.current) return;

    const pt = getSvgCoordinates(e);
    let newX = pt.x - dragOffset.x;
    let newY = pt.y - dragOffset.y;

    if (snapToGrid) {
      newX = Math.round(newX); // Snap to nearest 1 meter
      newY = Math.round(newY);
    } else {
      newX = Math.round(newX * 10) / 10;
      newY = Math.round(newY * 10) / 10;
    }

    const currentBooth = booths[dragBoothIndex];
    if (!currentBooth) return;

    // Constrain strictly inside hall boundary
    const clampedX = Math.max(0, Math.min(newX, hall.width_m - currentBooth.width_m));
    const clampedY = Math.max(0, Math.min(newY, hall.height_m - currentBooth.height_m));

    updateBooth(dragBoothIndex, { x: clampedX, y: clampedY });
  };

  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      setDragBoothIndex(null);
    }
  };

  const getSvgCoordinates = (e: React.MouseEvent): { x: number; y: number } => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    // Map pixels to meters
    return {
      x: (clientX / (canvasWidthPx * zoom)) * hall.width_m,
      y: (clientY / (canvasHeightPx * zoom)) * hall.height_m
    };
  };

  // Save handler calling Server Action
  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await saveExhibitionFloorplan({
        exhibitionId,
        hall,
        booths
      });

      if (!res.success) {
        setErrorMsg(res.error || L('فشل حفظ المخطط', 'Couldn’t save the plan'));
      } else {
        setSuccessMsg(res.message || L('تم حفظ المخطط بنجاح!', 'Plan saved.'));
        if (onSaved) {
          setTimeout(() => {
            onSaved();
          }, 1200);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || L('حدث خطأ غير متوقع', 'Something went wrong'));
    } finally {
      setSaving(false);
    }
  };

  const selectedBooth = selectedBoothIndex !== null ? booths[selectedBoothIndex] : null;

  // Determine booth display status
  const getBoothColor = (b: BoothInput, isSelected: boolean) => {
    const bookingStatus = b.id ? bookingStatusMap[b.id] : undefined;
    const isBooked = b.id && bookedSet.has(b.id);

    if (isSelected) {
      return 'fill-[#0868E9] stroke-[#102E70] stroke-[2.5] filter drop-shadow(0 4px 8px rgba(8,104,233,0.4))';
    }
    // Confirmed booking: Distinct Red
    if (bookingStatus === 'confirmed' || (isBooked && !bookingStatus)) {
      return 'fill-[#FEE2E2] stroke-[#EF4444] stroke-2';
    }
    // Pending review booking: Warm Orange/Amber
    if (bookingStatus === 'pending') {
      return 'fill-[#FEF3C7] stroke-[#F59E0B] stroke-2';
    }
    // Maintenance or Disabled: Neutral Gray
    if (b.operational_status === 'disabled' || b.operational_status === 'maintenance') {
      return 'fill-[#F1F5F9] stroke-[#94A3B8] stroke-1.5';
    }
    // Available: Fresh Green
    return 'fill-[#DCFCE7] stroke-[#22C55E] stroke-2 hover:fill-[#BBF7D0]';
  };

  return (
    <div className="bg-[#F8FAFC] h-full min-h-0 flex-1 flex flex-col font-sans text-start select-none overflow-hidden" dir={dirOf(lang)}>
      {/* Top Header Bar */}
      <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0 z-20 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#0868E9] text-white flex items-center justify-center font-bold shrink-0">
            <Layers size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#102E70] truncate">{L('محرر مخطط المعرض والبوثات', 'Hall plan and booth editor')}</h1>
              <span className="text-xs bg-[#EDF5FF] text-[#0868E9] px-2.5 py-0.5 rounded-full font-semibold truncate max-w-[160px]">
                {exhibitionTitle}
              </span>
            </div>
            <p className="text-[11px] text-[#65789A] hidden sm:block truncate">
              {L('تحكم كامل في أبعاد القاعة وتوزيع البوثات ومساحاتها وأسعارها بدقة هندسية بالمتر.', 'Set the hall size and place, size and price every booth, to the metre.')}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {onCancel && (
            <button
              onClick={onCancel}
              className="px-3.5 py-2 border border-[#E2E8F0] hover:bg-gray-50 text-[#65789A] rounded-xl text-xs font-semibold transition-colors"
            >
              {L('إلغاء', 'Cancel')}
            </button>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 sm:px-5 py-2 bg-[#0868E9] hover:bg-[#0868E9]/90 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-[#0868E9]/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : (
              <Save size={15} />
            )}
            <span>{saving ? L('جاري الحفظ...', 'Saving…') : L('حفظ ونشر المخطط', 'Save and publish plan')}</span>
          </button>
        </div>
      </header>

      {/* Feedback Messages */}
      {errorMsg && (
        <div className="mx-6 mt-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center justify-between gap-2 shadow-xs shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-red-500" />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-600">×</button>
        </div>
      )}

      {successMsg && (
        <div className="mx-6 mt-3 p-3 bg-green-50 border border-green-200 text-green-700 rounded-xl text-xs flex items-center justify-between gap-2 shadow-xs shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="shrink-0 text-green-500" />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-green-400 hover:text-green-600">×</button>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="flex-1 min-h-0 min-w-0 flex flex-col lg:flex-row overflow-hidden p-3 sm:p-4 lg:p-5 gap-4 lg:gap-5">
        
        {/* Left/Main Column: Canvas + Top Toolbar */}
        <div className="flex-1 min-h-0 min-w-0 flex flex-col bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
          
          {/* Editor Canvas Toolbar */}
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleAddBooth}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0868E9] text-white hover:bg-[#0868E9]/90 rounded-lg font-semibold shadow-sm transition-colors"
              >
                <Plus size={14} />
                <span>{L('إضافة بوث', 'Add booth')}</span>
              </button>

              <button
                onClick={handleUndo}
                disabled={history.length === 0}
                className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] text-[#65789A] hover:text-[#102E70] rounded-lg disabled:opacity-40"
                title={L('تراجع', 'Undo')}
              >
                {L('تراجع', 'Undo')}
              </button>

              <button
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] text-[#65789A] hover:text-[#102E70] rounded-lg disabled:opacity-40"
                title={L('إعادة', 'Redo')}
              >
                {L('إعادة', 'Redo')}
              </button>

              <div className="h-4 w-px bg-gray-300 mx-1"></div>

              <button
                onClick={() => setShowGrid(!showGrid)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors ${
                  showGrid ? 'bg-[#EDF5FF] border-[#0868E9] text-[#0868E9] font-bold' : 'bg-white border-[#E2E8F0] text-[#65789A]'
                }`}
              >
                <Grid size={14} />
                <span>{L('الشبكة', 'Grid')}</span>
              </button>

              <button
                onClick={() => setSnapToGrid(!snapToGrid)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors ${
                  snapToGrid ? 'bg-[#EDF5FF] border-[#0868E9] text-[#0868E9] font-bold' : 'bg-white border-[#E2E8F0] text-[#65789A]'
                }`}
              >
                <span>{L('محاذاة تلقائية (Snap)', 'Snap to grid')}</span>
              </button>
            </div>

            {/* Viewport Zoom & Stats */}
            <div className="flex items-center gap-3">
              <span className="text-[#65789A]">
                {L('إجمالي:', 'Total:')} <strong className="text-[#102E70]">{booths.length}</strong> {L('بوث', 'booths')} (
                <span className="text-green-600 font-bold">{booths.filter(b => !bookedSet.has(b.id || '')).length} {L('متاح', 'available')}</span>)
              </span>

              <div className="flex items-center bg-white border border-[#E2E8F0] rounded-lg p-0.5">
                <button
                  onClick={() => setZoom(prev => Math.min(prev + 0.15, 2.5))}
                  className="p-1 hover:bg-gray-100 rounded text-[#65789A]"
                  title={L('تكبير', 'Zoom in')}
                >
                  <ZoomIn size={14} />
                </button>
                <span className="px-2 font-mono text-[11px] text-[#102E70] font-bold">{Math.round(zoom * 100)}%</span>
                <button
                  onClick={() => setZoom(prev => Math.max(prev - 0.15, 0.4))}
                  className="p-1 hover:bg-gray-100 rounded text-[#65789A]"
                  title={L('تصغير', 'Zoom out')}
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  onClick={() => setZoom(1)}
                  className="p-1 hover:bg-gray-100 rounded text-[#65789A]"
                  title={L('إعادة ضبط', 'Reset zoom')}
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Canvas Floor Area */}
          <div 
            className="flex-1 min-h-0 min-w-0 overflow-auto bg-[#F1F5F9] relative flex items-center justify-center p-4 sm:p-6 lg:p-8 select-none"
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            <div 
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.15s ease'
              }}
              className="relative shadow-xl rounded-xl bg-white border-4 border-[#0868E9]/30"
            >
              {/* Hall Header & Ruler */}
              <div className="absolute -top-7 right-0 left-0 flex justify-between text-[11px] font-bold text-[#65789A]">
                <span>{L(`أبعاد القاعة: ${hall.width_m}م عرض × ${hall.height_m}م طول`, `Hall: ${hall.width_m} m wide × ${hall.height_m} m long`)}</span>
                <span>{L(`المساحة الإجمالية: ${hall.total_area_sqm} م²`, `Total area: ${hall.total_area_sqm} m²`)}</span>
              </div>

              {/* SVG Canvas Map */}
              <svg
                ref={svgRef}
                width={canvasWidthPx}
                height={canvasHeightPx}
                className="bg-[#FAFCFF] cursor-crosshair overflow-hidden rounded-lg"
              >
                <defs>
                  {/* Meter Grid Pattern */}
                  <pattern id="grid-pattern" width={PPM} height={PPM} patternUnits="userSpaceOnUse">
                    <path d={`M ${PPM} 0 L 0 0 0 ${PPM}`} fill="none" stroke="#E2E8F0" strokeWidth="0.8" />
                  </pattern>
                  <pattern id="major-grid-pattern" width={PPM * 5} height={PPM * 5} patternUnits="userSpaceOnUse">
                    <path d={`M ${PPM * 5} 0 L 0 0 0 ${PPM * 5}`} fill="none" stroke="#CBD5E1" strokeWidth="1.2" />
                  </pattern>
                </defs>

                {/* Grid Overlay */}
                {showGrid && (
                  <>
                    <rect width="100%" height="100%" fill="url(#grid-pattern)" />
                    <rect width="100%" height="100%" fill="url(#major-grid-pattern)" />
                  </>
                )}

                {/* Hall Walls & Visual Entrances */}
                <rect x="0" y="0" width="100%" height="100%" fill="none" stroke="#102E70" strokeWidth="3" />
                
                {/* Main Entrance (Bottom) */}
                <rect 
                  x={canvasWidthPx / 2 - 40} 
                  y={canvasHeightPx - 8} 
                  width="80" 
                  height="8" 
                  fill="#0868E9" 
                  rx="3" 
                />
                <text 
                  x={canvasWidthPx / 2} 
                  y={canvasHeightPx - 14} 
                  textAnchor="middle" 
                  fontSize="10" 
                  fontWeight="bold" 
                  fill="#0868E9"
                >
                  {L('المدخل الرئيسي', 'Main entrance')}
                </text>

                {/* Emergency Exit (Top) */}
                <rect 
                  x={canvasWidthPx / 2 - 35} 
                  y="0" 
                  width="70" 
                  height="6" 
                  fill="#FF6D5C" 
                  rx="2" 
                />
                <text 
                  x={canvasWidthPx / 2} 
                  y="16" 
                  textAnchor="middle" 
                  fontSize="9" 
                  fill="#FF6D5C"
                >
                  {L('مخرج طوارئ', 'Emergency exit')}
                </text>

                {/* Interactive Booths Rendering */}
                {booths.map((booth, idx) => {
                  const isSelected = selectedBoothIndex === idx;
                  const isBooked = booth.id && bookedSet.has(booth.id);
                  const xPx = booth.x * PPM;
                  const yPx = booth.y * PPM;
                  const wPx = booth.width_m * PPM;
                  const hPx = booth.height_m * PPM;

                  return (
                    <g
                      key={booth.id || `booth-${idx}`}
                      onMouseDown={(e) => handleMouseDown(e, idx)}
                      className={`cursor-move transition-shadow ${isSelected ? 'z-20' : 'z-10'}`}
                    >
                      {/* Booth Box */}
                      <rect
                        x={xPx}
                        y={yPx}
                        width={wPx}
                        height={hPx}
                        rx="4"
                        className={getBoothColor(booth, isSelected)}
                      />

                      {/* Booth Number Text */}
                      <text
                        x={xPx + wPx / 2}
                        y={yPx + hPx / 2 - 4}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={Math.max(10, Math.min(13, wPx / 4))}
                        fontWeight="bold"
                        fill={
                          isSelected 
                            ? '#ffffff' 
                            : booth.id && bookingStatusMap[booth.id] === 'confirmed'
                              ? '#DC2626'
                              : booth.id && bookingStatusMap[booth.id] === 'pending'
                                ? '#B45309'
                                : isBooked
                                  ? '#DC2626'
                                  : (booth.operational_status === 'disabled' || booth.operational_status === 'maintenance')
                                    ? '#64748B'
                                    : '#15803D'
                        }
                        className="pointer-events-none font-mono"
                      >
                        {booth.booth_number}
                      </text>

                      {/* Area and Price text inside booth */}
                      <text
                        x={xPx + wPx / 2}
                        y={yPx + hPx / 2 + 10}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={Math.max(8, Math.min(10, wPx / 5))}
                        fill={isSelected ? '#E0E7FF' : '#475569'}
                        className="pointer-events-none"
                      >
                        {booth.size_sqm}{L('م²', 'm²')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Color Key / Legend Footer */}
          <div className="bg-white border-t border-[#E2E8F0] px-6 py-3 flex flex-wrap items-center justify-between text-xs text-[#65789A]">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#DCFCE7] border border-[#22C55E] rounded"></span>
                <span>{L('أخضر: متاح للحجز', 'Green: available')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#FEE2E2] border border-[#EF4444] rounded"></span>
                <span>{L('أحمر: محجوز ومؤكد', 'Red: booked and confirmed')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#FEF3C7] border border-[#F59E0B] rounded"></span>
                <span>{L('برتقالي: قيد المراجعة', 'Orange: under review')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#F1F5F9] border border-[#94A3B8] rounded"></span>
                <span>{L('رمادي: غير متاح أو تحت الصيانة', 'Grey: unavailable or under maintenance')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#0868E9] border border-[#102E70] rounded"></span>
                <span>{L('أزرق: محدد حالياً للتعديل', 'Blue: selected for editing')}</span>
              </div>
            </div>

            <span className="text-[11px] text-gray-400">
              {L('* مقياس الرسم: 1 متر مربع = 1 م × 1 م داخل المخطط', '* Scale: 1 m² = 1 m × 1 m on the plan')}
            </span>
          </div>
        </div>

        {/* Right Sidebar: Selected Booth Properties & Mass Generator Controls */}
        <div className="w-full lg:w-80 xl:w-84 flex flex-col gap-4 overflow-y-auto shrink-0 min-h-0 ps-0.5">
          
          {/* Panel 1: Hall Dimensions Settings */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-sm text-[#102E70] mb-3 flex items-center gap-2">
              <Maximize2 size={16} className="text-[#0868E9]" />
              <span>{L('أبعاد قاعة المعرض', 'Hall size')}</span>
            </h3>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('عرض القاعة (متر)', 'Hall width (m)')}</label>
                <input
                  type="number"
                  min="10"
                  max="200"
                  value={hall.width_m}
                  onChange={(e) => handleHallChange('width_m', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('طول القاعة (متر)', 'Hall length (m)')}</label>
                <input
                  type="number"
                  min="10"
                  max="200"
                  value={hall.height_m}
                  onChange={(e) => handleHallChange('height_m', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                />
              </div>
            </div>

            <div className="p-2.5 bg-[#EDF5FF] rounded-xl text-xs flex justify-between items-center text-[#0868E9] font-medium">
              <span>{L('إجمالي مساحة القاعة:', 'Total hall area:')}</span>
              <strong className="font-bold text-sm">{hall.total_area_sqm} {L('م²', 'm²')}</strong>
            </div>
          </div>

          {/* Panel 2: Selected Booth Properties */}
          {selectedBooth && selectedBoothIndex !== null ? (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm border-s-4 border-s-[#0868E9]">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E2E8F0]">
                <div>
                  <span className="text-[11px] text-[#65789A]">{L('خصائص البوث المحدد', 'Selected booth')}</span>
                  <h3 className="font-bold text-lg text-[#102E70] font-mono">{selectedBooth.booth_number}</h3>
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => handleRotateBooth(selectedBoothIndex)}
                    className="p-1.5 hover:bg-gray-100 rounded-lg text-[#65789A] border border-[#E2E8F0]"
                    title={L('تدوير 90 درجة', 'Rotate 90°')}
                  >
                    <RotateCw size={14} />
                  </button>
                  <button
                    onClick={() => handleDuplicateBooth(selectedBoothIndex)}
                    className="p-1.5 hover:bg-gray-100 rounded-lg text-[#65789A] border border-[#E2E8F0]"
                    title={L('نسخ البوث', 'Duplicate booth')}
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    onClick={() => handleDeleteBooth(selectedBoothIndex)}
                    disabled={Boolean(selectedBooth.id && bookedSet.has(selectedBooth.id))}
                    className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg border border-red-200 disabled:opacity-30"
                    title={L('حذف البوث', 'Delete booth')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="space-y-3.5 text-xs">
                {/* Booth Number & Optional Name */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('رقم البوث *', 'Booth number *')}</label>
                    <input
                      type="text"
                      value={selectedBooth.booth_number}
                      onChange={(e) => updateBooth(selectedBoothIndex, { booth_number: e.target.value })}
                      className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('اسم/فئة البوث', 'Booth name/type')}</label>
                    <input
                      type="text"
                      placeholder={L('اختياري (VIP / قياسي)', 'Optional (VIP / Standard)')}
                      value={selectedBooth.name || ''}
                      onChange={(e) => updateBooth(selectedBoothIndex, { name: e.target.value })}
                      className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>
                </div>

                {/* Dimensions: Width & Height */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('العرض (متر)', 'Width (m)')}</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="30"
                      value={selectedBooth.width_m}
                      onChange={(e) => updateBooth(selectedBoothIndex, { width_m: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('الطول (متر)', 'Length (m)')}</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="30"
                      value={selectedBooth.height_m}
                      onChange={(e) => updateBooth(selectedBoothIndex, { height_m: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                    />
                  </div>
                </div>

                {/* Auto-calculated Area */}
                <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl flex items-center justify-between">
                  <span className="text-[#65789A]">{L('المساحة الإجمالية:', 'Total area:')}</span>
                  <span className="font-bold text-[#102E70] text-sm font-mono">
                    {selectedBooth.size_sqm} {L('متر مربع', 'm²')}
                  </span>
                </div>

                {/* Price in SAR */}
                <div>
                  <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('سعر البوث (ريال سعودي) *', 'Booth price (SAR) *')}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={selectedBooth.price}
                      onChange={(e) => updateBooth(selectedBoothIndex, { price: Number(e.target.value) })}
                      className="w-full pe-12 ps-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                    />
                    <span className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-[11px]">{L('ر.س', 'SAR')}</span>
                  </div>
                </div>

                {/* Status Selection */}
                <div>
                  <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('حالة توفر البوث', 'Availability')}</label>
                  <select
                    value={selectedBooth.operational_status || 'operational'}
                    onChange={(e) => updateBooth(selectedBoothIndex, { operational_status: e.target.value as any })}
                    disabled={Boolean(selectedBooth.id && bookedSet.has(selectedBooth.id))}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-medium text-[#102E70] focus:outline-none focus:border-[#0868E9]"
                  >
                    <option value="operational">{L('متاح للحجز (جاهز)', 'Available to book')}</option>
                    <option value="maintenance">{L('تحت الصيانة', 'Under maintenance')}</option>
                    <option value="disabled">{L('غير متاح للحجز', 'Not available to book')}</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 text-center text-xs text-[#65789A] shadow-sm">
              <Info size={24} className="mx-auto mb-2 text-gray-400" />
              <p>{L('اضغط على أي بوث داخل المخطط لتعديل أبعاده ومساحته وسعره.', 'Click any booth on the plan to edit its size and price.')}</p>
            </div>
          )}

          {/* Panel 3: Mass Generation & Pricing System */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-sm text-[#102E70] mb-3 flex items-center gap-2">
              <DollarSign size={16} className="text-[#FF6D5C]" />
              <span>{L('نظام البوثات والتسعير الذكي', 'Booths and pricing')}</span>
            </h3>

            <div className="space-y-3.5 text-xs">
              {/* Target Booth Count */}
              <div>
                <label className="text-[11px] font-semibold text-[#65789A] block mb-1">{L('عدد البوثات المطلوب', 'Number of booths')}</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={targetCount}
                    onChange={(e) => setTargetCount(Number(e.target.value))}
                    className="flex-1 px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#102E70]"
                  />
                  <button
                    onClick={handleApplyCount}
                    className="px-3.5 py-2 bg-[#0868E9] text-white rounded-xl text-xs font-bold hover:bg-[#0868E9]/90 shadow-sm"
                  >
                    {L('توليد وتوزيع', 'Generate')}
                  </button>
                </div>
                <span className="text-[10px] text-gray-400 mt-1 block">{L('ينشئ العدد المطلوب تلقائياً مع حماية البوثات المحجوزة.', 'Creates that many booths automatically; booked booths are kept.')}</span>
              </div>

              {/* Pricing Mode Radio */}
              <div className="pt-2 border-t border-[#E2E8F0]">
                <label className="text-[11px] font-semibold text-[#65789A] block mb-2">{L('طريقة التسعير:', 'Pricing method:')}</label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="pricing_mode"
                      checked={pricingMode === 'per_sqm'}
                      onChange={() => setPricingMode('per_sqm')}
                      className="text-[#0868E9] focus:ring-[#0868E9]"
                    />
                    <span>{L('حساب السعر بالمتر المربع (مساحة × سعر المتر)', 'Price per m² (area × price per m²)')}</span>
                  </label>

                  {pricingMode === 'per_sqm' && (
                    <div className="ps-5">
                      <div className="relative">
                        <input
                          type="number"
                          value={defaultPricePerSqm}
                          onChange={(e) => setDefaultPricePerSqm(Number(e.target.value))}
                          placeholder={L('سعر المتر المربع', 'Price per m²')}
                          className="w-full pe-12 ps-3 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-bold"
                        />
                        <span className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]">{L('ر.س/م²', 'SAR/m²')}</span>
                      </div>
                    </div>
                  )}

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="pricing_mode"
                      checked={pricingMode === 'uniform'}
                      onChange={() => setPricingMode('uniform')}
                      className="text-[#0868E9] focus:ring-[#0868E9]"
                    />
                    <span>{L('سعر موحد لجميع البوثات', 'Same price for all booths')}</span>
                  </label>

                  {pricingMode === 'uniform' && (
                    <div className="ps-5">
                      <div className="relative">
                        <input
                          type="number"
                          value={uniformPrice}
                          onChange={(e) => setUniformPrice(Number(e.target.value))}
                          placeholder={L('السعر الموحد', 'Uniform price')}
                          className="w-full pe-12 ps-3 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-bold"
                        />
                        <span className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]">{L('ر.س', 'SAR')}</span>
                      </div>
                    </div>
                  )}

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="pricing_mode"
                      checked={pricingMode === 'custom'}
                      onChange={() => setPricingMode('custom')}
                      className="text-[#0868E9] focus:ring-[#0868E9]"
                    />
                    <span>{L('تحديد سعر مخصص لكل بوث على حدة', 'Set a custom price per booth')}</span>
                  </label>
                </div>

                {pricingMode !== 'custom' && (
                  <button
                    onClick={handleApplyPricingToAll}
                    className="w-full mt-3 py-2 bg-[#F8FAFC] hover:bg-gray-100 text-[#102E70] border border-[#E2E8F0] rounded-xl text-xs font-bold transition-colors"
                  >
                    {L('تطبيق على جميع البوثات غير المحجوزة', 'Apply to all unbooked booths')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
