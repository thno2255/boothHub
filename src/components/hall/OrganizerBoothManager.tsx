"use client"

import { useCallback, useMemo, useState } from 'react';
import { Layers, LayoutList, ArrowRight, Store, Sparkles, X, Loader2, ScanSearch } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';

// three.js loads only when the organizer opens the 3D preview
const Hall3D = dynamic(() => import('@/components/hall/Hall3D'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center"><Loader2 size={28} className="animate-spin text-[#0868E9]" /></div>,
});
import HallDesigner from '@/components/hall/HallDesigner';
import BoothsListEditor from '@/components/hall/BoothsListEditor';
import { HallDimensions, BoothInput, SimpleBoothInput, getExhibitionFloorplanData } from '@/app/actions/floorplan';
import { parseSides, type HallLayout, type HallBooth } from '@/lib/hall-layout';
import { dirOf, tr } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';

interface OrganizerBoothManagerProps {
  exhibition: any;
  hall: HallDimensions;
  layout: HallLayout;
  background: { url: string | null; opacity: number };
  booths: BoothInput[];
  bookedBoothIds: string[];
  bookingStatusMap?: Record<string, 'pending' | 'confirmed'>;
  initialHasFloorplan?: boolean;
}

export default function OrganizerBoothManager(props: OrganizerBoothManagerProps) {
  const { exhibition, initialHasFloorplan = true } = props;
  // Latest saved data. Reloaded on every tab switch so each editor starts from what is really
  // stored (a list save gives new booths their ids, and the other editor must see them).
  const [data, setData] = useState(() => ({
    hall: props.hall, layout: props.layout, background: props.background, booths: props.booths,
    bookedBoothIds: props.bookedBoothIds, bookingStatusMap: props.bookingStatusMap || {},
  }));
  const [version, setVersion] = useState(0);
  const { hall, layout, background, booths, bookedBoothIds, bookingStatusMap } = data;
  const [hasFloorplan, setHasFloorplan] = useState<boolean>(initialHasFloorplan);
  const [dirty, setDirty] = useState(false);
  const onDirtyChange = useCallback((d: boolean) => setDirty(d), []);
  const [show3d, setShow3d] = useState(false);
  const router = useRouter();
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);

  // Saved hall in the shape the 3D view expects
  const scene3d = useMemo(() => ({
    hallW: hall.width_m || 40,
    hallH: hall.height_m || 30,
    layout,
    background,
    booths: booths.map((b, i): HallBooth => ({
      id: b.id || `new-${i}`,
      number: b.booth_number,
      x: b.x,
      y: b.y,
      w: b.width_m,
      h: b.height_m,
      openSides: parseSides(b.open_sides),
      status: (b.id && bookingStatusMap[b.id] === 'confirmed') ? 'booked'
        : (b.id && bookingStatusMap[b.id] === 'pending') ? 'pending'
        : b.operational_status && b.operational_status !== 'operational' ? 'unavailable' : 'available',
      price: b.price,
      sizeSqm: b.size_sqm,
    })),
  }), [booths, bookingStatusMap, hall, layout, background]);

  // Convert BoothInput to SimpleBoothInput for the list editor
  const simpleBooths: SimpleBoothInput[] = booths.map(b => ({
    id: b.id,
    booth_number: b.booth_number,
    name: b.name,
    size_sqm: b.size_sqm,
    price: b.price,
    width_m: b.width_m,
    height_m: b.height_m,
    description: b.name,
    operational_status: b.operational_status || 'operational'
  }));

  // Which of the three ways is on. A list starts as "from plan image" when the plan has an image;
  // after that the organizer's own choice wins, so "manual list" can be picked even when an image exists
  // (the image is then dropped when the list is saved).
  // Switching tabs only changes the editor: what customers see changes when the organizer saves.
  const [listKind, setListKind] = useState<'list' | 'image'>(background.url ? 'image' : 'list');
  const [importNonce, setImportNonce] = useState(0);
  const activeOption: 'list' | 'image' | 'floorplan' = hasFloorplan ? 'floorplan' : listKind;
  const confirmLeave = () => !dirty || window.confirm(L(
    'عندك تعديلات ما انحفظت، وبتضيع لو انتقلت. تبي تكمل؟',
    'You have unsaved changes that will be lost. Continue?'));
  const chooseOption = async (opt: 'list' | 'image' | 'floorplan') => {
    if (opt === activeOption && opt !== 'image') return;
    if (!confirmLeave()) return;
    const fresh = await getExhibitionFloorplanData(exhibition.id);
    if (fresh) {
      setData({
        hall: fresh.hall, layout: fresh.layout, background: fresh.background, booths: fresh.booths,
        bookedBoothIds: fresh.bookedBoothIds, bookingStatusMap: fresh.bookingStatusMap || {},
      });
    }
    setDirty(false);
    setVersion(v => v + 1);
    if (opt === 'floorplan') { setHasFloorplan(true); return; }
    setHasFloorplan(false);
    setListKind(opt);
    if (opt === 'image') setImportNonce(n => n + 1);
  };
  const handleSwitchToInteractive = () => chooseOption('floorplan');

  return (
    <div className="h-screen flex flex-col font-sans select-none overflow-hidden" dir={dirOf(lang)}>
      {/* Top Header Bar */}
      <div className="bg-[#102E70] text-white px-4 sm:px-6 py-2.5 flex items-center justify-between text-xs shrink-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/organizer"
            onClick={e => { if (!confirmLeave()) e.preventDefault(); }}
            className="flex items-center gap-1.5 text-blue-200 hover:text-white transition-colors py-1 px-2.5 rounded-lg hover:bg-white/10"
          >
            <ArrowRight size={14} className="ltr:-scale-x-100" />
            <span>{L('العودة للوحة التحكم', 'Back to dashboard')}</span>
          </Link>
          <span className="text-blue-400">|</span>
          <span className="font-bold text-sm text-white truncate max-w-[200px] sm:max-w-md">
            {exhibition.title}
          </span>
          <span className="text-blue-400">|</span>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
            hasFloorplan 
              ? 'bg-[#0868E9]/40 text-blue-200 border border-blue-400/30' 
              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
          }`}>
            {hasFloorplan ? L('مخطط تفاعلي', 'Interactive plan') : L('معرض بدون مخطط (قائمة منظمة)', 'No hall plan (booth list)')}
          </span>
        </div>

        {/* How booths are shown to customers: three ways */}
        <div className="flex items-center bg-white/10 p-1 rounded-xl gap-0.5" role="tablist" aria-label={L('طريقة عرض البوثات', 'How booths are shown')}>
          {([
            { key: 'list', icon: <LayoutList size={13} />, label: L('قائمة يدوية', 'Manual list'), hint: L('تكتب البوثات بنفسك: الرقم والمساحة والسعر', 'You enter the booths: number, size and price') },
            { key: 'image', icon: <ScanSearch size={13} />, label: L('قائمة من صورة المخطط', 'List from plan image'), hint: L('ترفع صورة المخطط، يقرأ النظام البوثات، والعميل يشوف الصورة مع قائمة', 'Upload the plan image, the system reads the booths, customers see the image with a list') },
            { key: 'floorplan', icon: <Layers size={13} />, label: L('مخطط تفاعلي و3D', 'Interactive & 3D plan'), hint: L('ترسم القاعة أو يرسمها النظام من صورة المخطط', 'Draw the hall, or let the system draw it from the plan image') },
          ] as const).map(opt => {
            const active = opt.key === activeOption
            return (
              <button key={opt.key} type="button" role="tab" aria-selected={active} title={opt.hint}
                onClick={() => chooseOption(opt.key)}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg font-bold text-[11px] sm:text-xs transition-colors ${active ? 'bg-[#0868E9] text-white' : 'text-blue-200 hover:text-white'}`}>
                {opt.icon}<span className="hidden sm:inline">{opt.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main View Area */}
      <div className="flex-1 min-h-0 relative">
        {show3d && (
          <div className="absolute inset-0 z-40 flex flex-col bg-white">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
              <span className="text-xs text-slate-500 sm:text-sm">{L('معاينة القاعة كما يراها العارض. تعرض آخر مخطط محفوظ، فاحفظ تعديلاتك قبل المعاينة.', 'Preview of the hall as exhibitors see it. It shows the last saved plan, so save your changes first.')}</span>
              <button type="button" onClick={() => setShow3d(false)} className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">
                <X size={14} />{L('رجوع للمحرر', 'Back to editor')}
              </button>
            </div>
            {scene3d.booths.length > 0 ? (
              <Hall3D className="min-h-0 flex-1" scene={scene3d} />
            ) : (
              <p className="flex flex-1 items-center justify-center text-sm text-slate-500">{L('أضف بوثات واحفظ المخطط أولاً.', 'Add booths and save the plan first.')}</p>
            )}
          </div>
        )}
        {hasFloorplan ? (
          /* Case A: Interactive Floorplan View */
          <HallDesigner
            key={`plan-${version}`}
            exhibitionId={exhibition.id}
            initialHall={hall}
            initialBooths={booths}
            initialLayout={layout}
            initialBackground={background}
            bookingStatusMap={bookingStatusMap}
            onPreview3d={() => { router.refresh(); setShow3d(true); }}
            onDirtyChange={onDirtyChange}
          />
        ) : (
          /* Case B: List-Based Booths Editor (No drawing canvas, no 40x30 hall grid) */
          <BoothsListEditor
            key={`${listKind}-${importNonce}-${version}`}
            exhibitionId={exhibition.id}
            initialPlanImageUrl={listKind === 'image' ? background.url : null}
            autoOpenImport={importNonce > 0}
            exhibitionTitle={exhibition.title}
            initialBooths={simpleBooths}
            bookedBoothIds={bookedBoothIds}
            bookingStatusMap={bookingStatusMap}
            onSwitchToFloorplan={handleSwitchToInteractive}
            onDirtyChange={onDirtyChange}
          />
        )}
      </div>
    </div>
  );
}
