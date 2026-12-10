"use client"

import { useMemo, useState } from 'react';
import { Layers, LayoutList, ArrowRight, Store, Sparkles, Box, X, Loader2 } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import type { BoothData } from '@/app/actions/bookings';

// three.js loads only when the organizer opens the 3D preview
const Booth3DView = dynamic(() => import('@/components/Booth3DView'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center"><Loader2 size={28} className="animate-spin text-[#0868E9]" /></div>,
});
import FloorplanEditor from '@/components/FloorplanEditor';
import BoothsListEditor from '@/components/BoothsListEditor';
import { HallDimensions, BoothInput, SimpleBoothInput, registerExhibitionPlanMode } from '@/app/actions/floorplan';

interface OrganizerBoothManagerProps {
  exhibition: any;
  hall: HallDimensions;
  booths: BoothInput[];
  bookedBoothIds: string[];
  bookingStatusMap?: Record<string, 'pending' | 'confirmed'>;
  initialHasFloorplan?: boolean;
}

export default function OrganizerBoothManager({
  exhibition,
  hall,
  booths,
  bookedBoothIds,
  bookingStatusMap = {},
  initialHasFloorplan = true
}: OrganizerBoothManagerProps) {
  const [hasFloorplan, setHasFloorplan] = useState<boolean>(initialHasFloorplan);
  const [show3d, setShow3d] = useState(false);
  const router = useRouter();

  // Saved booths in the shape the 3D view expects (meters, status from bookings)
  const booths3d: BoothData[] = useMemo(() => booths.map(b => ({
    id: b.id || b.booth_number,
    number: b.booth_number,
    name: b.name,
    size_sqm: b.size_sqm,
    price: b.price,
    x: b.x,
    y: b.y,
    width: b.width_m,
    height: b.height_m,
    rotation: b.rotation,
    status: (b.id && bookingStatusMap[b.id] === 'confirmed') ? 'booked'
      : (b.id && bookingStatusMap[b.id] === 'pending') ? 'pending'
      : b.operational_status && b.operational_status !== 'operational' ? 'unavailable' : 'available',
    hallWidth: hall.width_m,
    hallHeight: hall.height_m,
    hasFloorplan: true,
  })), [booths, bookingStatusMap, hall]);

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

  const handleSwitchToInteractive = async () => {
    setHasFloorplan(true);
    await registerExhibitionPlanMode(exhibition.id, 'floorplan');
  };

  const handleSwitchToListMode = async () => {
    setHasFloorplan(false);
    await registerExhibitionPlanMode(exhibition.id, 'list');
  };

  return (
    <div className="h-screen flex flex-col font-sans select-none overflow-hidden" dir="rtl">
      {/* Top Header Bar */}
      <div className="bg-[#102E70] text-white px-4 sm:px-6 py-2.5 flex items-center justify-between text-xs shrink-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/organizer"
            className="flex items-center gap-1.5 text-blue-200 hover:text-white transition-colors py-1 px-2.5 rounded-lg hover:bg-white/10"
          >
            <ArrowRight size={14} />
            <span>العودة للوحة التحكم</span>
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
            {hasFloorplan ? 'مخطط تفاعلي' : 'معرض بدون مخطط (قائمة منظمة)'}
          </span>
        </div>

        {/* Header Action Controls */}
        <div className="flex items-center gap-2">
          {hasFloorplan && (
            <button
              type="button"
              onClick={() => { router.refresh(); setShow3d(true); }}
              className="flex items-center gap-1.5 rounded-xl bg-[#FF6D5C] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#ff5a47]"
            >
              <Box size={13} />
              <span>معاينة 3D</span>
            </button>
          )}
          {!hasFloorplan ? (
            <button
              onClick={handleSwitchToInteractive}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all text-xs border border-white/20"
              title="التحويل إلى تصميم مخطط بصري وتحديد مواقع البوثات هندسياً"
            >
              <Layers size={13} className="text-[#0868E9]" />
              <span>التحويل إلى مخطط تفاعلي</span>
            </button>
          ) : (
            <div className="flex items-center bg-white/10 p-1 rounded-xl">
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold bg-[#0868E9] text-white text-xs">
                <Layers size={13} />
                <span>محرر المخطط التفاعلي</span>
              </span>
              <button
                onClick={handleSwitchToListMode}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold text-blue-200 hover:text-white text-xs transition-colors"
                title="إدارة البوثات عبر قائمة منظمة"
              >
                <LayoutList size={13} />
                <span>قائمة البوثات</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main View Area */}
      <div className="flex-1 min-h-0 relative">
        {show3d && (
          <div className="absolute inset-0 z-40 flex flex-col bg-white">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
              <span className="text-xs text-slate-500 sm:text-sm">معاينة القاعة كما يراها العارض. تعرض آخر مخطط محفوظ، فاحفظ تعديلاتك قبل المعاينة.</span>
              <button type="button" onClick={() => setShow3d(false)} className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">
                <X size={14} />رجوع للمحرر
              </button>
            </div>
            {booths3d.length > 0 ? (
              <Booth3DView className="min-h-0 flex-1" booths={booths3d} />
            ) : (
              <p className="flex flex-1 items-center justify-center text-sm text-slate-500">أضف بوثات واحفظ المخطط أولاً.</p>
            )}
          </div>
        )}
        {hasFloorplan ? (
          /* Case A: Interactive Floorplan View */
          <FloorplanEditor
            exhibitionId={exhibition.id}
            exhibitionTitle={exhibition.title}
            initialHall={hall}
            initialBooths={booths}
            bookedBoothIds={bookedBoothIds}
            bookingStatusMap={bookingStatusMap}
          />
        ) : (
          /* Case B: List-Based Booths Editor (No drawing canvas, no 40x30 hall grid) */
          <BoothsListEditor
            exhibitionId={exhibition.id}
            exhibitionTitle={exhibition.title}
            initialBooths={simpleBooths}
            bookedBoothIds={bookedBoothIds}
            bookingStatusMap={bookingStatusMap}
            onSwitchToFloorplan={handleSwitchToInteractive}
          />
        )}
      </div>
    </div>
  );
}
