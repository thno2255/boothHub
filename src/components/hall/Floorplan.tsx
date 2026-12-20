"use client"

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Store, 
  X, 
  Settings2, 
  ShieldCheck, 
  Search, 
  Maximize2, 
  LayoutList,
  Layers,
  Move,
  Copy,
  Check
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { getHallScene, type HallScene } from '@/app/actions/floorplan';
import DocumentField from '@/components/forms/DocumentField';
import { getExhibitionBooths, createBooking, checkIsExhibitionManagerAction, BoothData } from '@/app/actions/bookings';
import { getExhibitionPaymentDetails, type ExhibitionPaymentDetails } from '@/app/actions/payments';
import { createClient } from '@/lib/supabase/client';
import { dirOf, fmtSAR, localePath, tr } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';
import { compareBoothNumbers } from '@/lib/format';
import { checkBookingContact, bookingContactMessage, CONTACT_NAME_MAX, ORG_NAME_MAX } from '@/lib/validation';

// three.js only loads when the visitor opens the 3D view
const Hall3D = dynamic(() => import('@/components/hall/Hall3D'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center"><Loader2 size={28} className="animate-spin text-primary" /></div>,
});

export default function Floorplan({ 
  exhibitionId, 
  isOrganizer: initialIsOrganizer = false,
  bookingClosed = false,
  hasFloorplan: explicitHasFloorplan,
  mode = 'browse',
  initialBoothId,
  managed = false,
}: { 
  exhibitionId: string
  isOrganizer?: boolean 
  bookingClosed?: boolean
  hasFloorplan?: boolean
  /** 'browse' on the public page: booking moves to the exhibitor dashboard. 'book' inside the dashboard. */
  mode?: 'browse' | 'book'
  initialBoothId?: string
  /** The Booth Hub team runs bookings and payments for this exhibition */
  managed?: boolean
}) {
  const router = useRouter();
  const lang = useLang();
  const organizerNote = tr(lang, 'لا يمكنك حجز بوث في معرض تديره. يمكنك إدارة البوثات والحجوزات من لوحة تحكم المنظم.', 'You can’t book a booth in an exhibition you manage. Manage booths and bookings from the organizer dashboard.');
  const sqm = tr(lang, 'م²', 'm²');
  const noAmenities = tr(lang, 'تُحدَّد التجهيزات مع المنظم', 'Amenities are arranged with the organizer');
  const statusBadge = (status: string) =>
    status === 'available'
      ? (bookingClosed ? tr(lang, 'الحجز مغلق', 'Booking closed') : tr(lang, 'متاح للحجز', 'Available to book'))
      : status === 'pending'
        ? tr(lang, 'قيد المراجعة', 'Under review')
        : status === 'booked'
          ? tr(lang, 'محجوز', 'Booked')
          : tr(lang, 'تحت الصيانة', 'Under maintenance');
  const [booths, setBooths] = useState<BoothData[]>([]);
  const [loading, setLoading] = useState(true);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedBooth, setSelectedBooth] = useState<BoothData | null>(null);
  const [view3d, setView3d] = useState(false);
  const [hallScene, setHallScene] = useState<HallScene | null>(null);
  const [myBoothIds, setMyBoothIds] = useState<string[]>([]);
  const [isOrganizer, setIsOrganizer] = useState(initialIsOrganizer);

  // Canvas DOM container & gesture tracking refs
  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });
  const totalMovedRef = useRef(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef(1);
  const defaultFitScaleRef = useRef(1);

  // List View Filter & Search States
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'pending' | 'booked' | 'unavailable'>('all');

  // Booking modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<any>(null);

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [orgName, setOrgName] = useState('');
  const [docType, setDocType] = useState<'commercial_register' | 'freelance' | 'productive_family' | ''>('');
  const [docFile, setDocFile] = useState('');
  const [taxCertFile, setTaxCertFile] = useState('');
  // Exhibitions the organizer manages: the deposit receipt goes with the request (migration 028)
  const [payDetails, setPayDetails] = useState<ExhibitionPaymentDetails | null | 'loading'>(null);
  const [receiptFile, setReceiptFile] = useState('');
  const [ibanCopied, setIbanCopied] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Auto-fit floor plan within container
  const fitFloorplanToView = useCallback((sWidth: number, sHeight: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const isMobile = window.innerWidth < 768;
    const padX = isMobile ? 20 : 40;
    const padY = isMobile ? 20 : 40;
    const availW = Math.max(rect.width - padX, 80);
    const availH = Math.max(rect.height - padY, 80);
    const scaleFactor = Math.min(availW / sWidth, availH / sHeight);
    const finalScale = Math.max(0.35, Math.min(Number((scaleFactor * (isMobile ? 0.96 : 0.98)).toFixed(2)), 2.5));
    defaultFitScaleRef.current = finalScale;
    setScale(finalScale);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const data = await getExhibitionBooths(exhibitionId);
        setBooths(data);
        // Coming from the public page with a booth already chosen
        const pre = initialBoothId ? data.find(b => b.id === initialBoothId) : undefined;
        if (pre) setSelectedBooth(pre);

        // Pre-fill user data if logged in
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setCurrentUser(user);
          // The visitor's own active bookings in this exhibition, to mark them on the plan
          const { data: mine } = await supabase
            .from('bookings')
            .select('booth_id')
            .eq('exhibition_id', exhibitionId)
            .eq('exhibitor_id', user.id)
            .in('status', ['pending', 'confirmed']);
          setMyBoothIds((mine || []).map(m => m.booth_id));
          // Prefer the saved profile; fall back to what was entered at sign-up
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, phone')
            .eq('id', user.id)
            .maybeSingle();
          const phone = [profile?.phone, user.user_metadata?.phone].find(v => /\d{6,}/.test(v || '')) || '';
          setContactName(profile?.full_name || user.user_metadata?.full_name || '');
          setContactPhone(phone.replace(/^\+966/, '0'));
          setOrgName(user.user_metadata?.organization_name || '');

          const managerStatus = await checkIsExhibitionManagerAction(exhibitionId);
          setIsOrganizer(managerStatus);
          // "Book this booth now" on the exhibition page: open the request form straight away.
          // On phones the selected-booth panel is hidden, so without this the choice was lost.
          if (mode === 'book' && !bookingClosed && !managerStatus && pre?.status === 'available') setIsModalOpen(true);
        }
      } catch (e) {
        console.error('Error loading booths:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [exhibitionId]);

  // Determine hall SVG dimensions
  const { svgWidth, svgHeight, ppm, isMeterScale } = useMemo(() => {
    const firstBooth = booths[0];
    const hallMetersW = firstBooth?.hallWidth ? Number(firstBooth.hallWidth) : 40;
    const hallMetersH = firstBooth?.hallHeight ? Number(firstBooth.hallHeight) : 30;

    const maxX = Math.max(...booths.map(b => b.x + b.width), 0);
    const isMeter = maxX <= hallMetersW + 5;
    const pixelsPerM = isMeter ? 16 : 1;

    const sW = isMeter ? Math.max(hallMetersW * pixelsPerM, 420) : 420;
    const sH = isMeter ? Math.max(hallMetersH * pixelsPerM, 350) : 420;

    return { svgWidth: sW, svgHeight: sH, ppm: pixelsPerM, isMeterScale: isMeter };
  }, [booths]);

  // Auto-fit on booths load or window/container resize
  useEffect(() => {
    if (booths.length === 0 || !containerRef.current) return;

    const updateFit = () => {
      fitFloorplanToView(svgWidth, svgHeight);
    };

    // Run initial fit
    const timer = setTimeout(updateFit, 50);

    // ResizeObserver for reliable dimension tracking across devices and orientations
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(() => {
        updateFit();
      });
      ro.observe(containerRef.current);
    }

    window.addEventListener('resize', updateFit);
    return () => {
      clearTimeout(timer);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateFit);
    };
  }, [booths.length, svgWidth, svgHeight, fitFloorplanToView]);

  const handleZoomIn = () => setScale(prev => Math.min(Number((prev * 1.25).toFixed(2)), 3.0));
  const handleZoomOut = () => setScale(prev => Math.max(Number((prev / 1.25).toFixed(2)), 0.35));
  const handleReset = () => {
    if (booths.length > 0) {
      fitFloorplanToView(svgWidth, svgHeight);
    } else {
      setScale(1);
      setPan({ x: 0, y: 0 });
    }
  };

  // Mouse pan event handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = { ...pan };
    totalMovedRef.current = 0;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    // dx/dy are measured from the start, so keep the farthest distance (adding them up turned a
    // shaky tap into a drag and the booth didn't open)
    totalMovedRef.current = Math.max(totalMovedRef.current, Math.hypot(dx, dy));
    setPan({
      x: panStartRef.current.x + dx,
      y: panStartRef.current.y + dy
    });
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // Touch handlers for 1-finger Pan & 2-finger Pinch Zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      isDraggingRef.current = false;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchStartDistRef.current = dist;
      pinchStartScaleRef.current = scale;
      totalMovedRef.current = 50; // Prevent tap during pinch
    } else if (e.touches.length === 1) {
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      panStartRef.current = { ...pan };
      totalMovedRef.current = 0;
      pinchStartDistRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const ratio = dist / pinchStartDistRef.current;
      const newScale = Math.min(Math.max(pinchStartScaleRef.current * ratio, 0.35), 3.0);
      setScale(Number(newScale.toFixed(2)));
      totalMovedRef.current = 50;
    } else if (e.touches.length === 1 && isDraggingRef.current) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      totalMovedRef.current = Math.max(totalMovedRef.current, Math.hypot(dx, dy));
      setPan({
        x: panStartRef.current.x + dx,
        y: panStartRef.current.y + dy
      });
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    pinchStartDistRef.current = null;
  };

  const getStatusColor = (status: string, isSelected: boolean) => {
    if (isSelected) return 'fill-[#0868E9] stroke-[#102E70] stroke-[3] filter drop-shadow(0 4px 6px rgba(8,104,233,0.3))';
    switch (status) {
      case 'available': 
        return 'fill-green-100 stroke-green-500 hover:fill-green-200 cursor-pointer transition-all';
      case 'pending': 
        return 'fill-amber-100 stroke-amber-500 hover:fill-amber-200 cursor-pointer transition-all';
      case 'booked': 
        return 'fill-red-100 stroke-red-500 hover:fill-red-200 cursor-pointer transition-all';
      case 'unavailable': 
        return 'fill-slate-100 stroke-slate-400 hover:fill-slate-200 cursor-pointer transition-all';
      default: 
        return 'fill-white stroke-gray-300';
    }
  };

  const handleStartBooking = (boothToBook?: BoothData) => {
    const target = boothToBook || selectedBooth;
    if (!target) return;
    if (boothToBook) {
      setSelectedBooth(boothToBook);
    }
    if (isOrganizer) {
      setBookingError(organizerNote);
      return;
    }
    // Requests are submitted from the exhibitor dashboard (it asks to sign in first when needed)
    if (mode === 'browse') {
      router.push(`/dashboard/exhibitor/book/${exhibitionId}?booth=${target.id}`);
      return;
    }
    setBookingError(null);
    setBookingSuccess(null);
    setDocType('');
    setDocFile('');
    setTaxCertFile('');
    setReceiptFile('');
    setIsModalOpen(true);
  };

  // Each time the request form opens (also when the exhibition page opens it directly): where the deposit goes
  useEffect(() => {
    if (!isModalOpen || managed) return;
    let live = true;
    setPayDetails('loading');
    getExhibitionPaymentDetails(exhibitionId)
      .then(d => { if (live) setPayDetails(d); })
      .catch(() => { if (live) setPayDetails(null); });
    return () => { live = false; };
  }, [isModalOpen, managed, exhibitionId]);
  // Organizer exhibitions whose organizer added a bank account: the deposit receipt goes with the request.
  // Without one, requests go the old way (no deposit) until the organizer adds it.
  const depositFlow = !managed && payDetails !== null && payDetails !== 'loading' && payDetails.managedBy === 'organizer' && Boolean(payDetails.bank);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooth) return;

    if (isOrganizer) {
      setBookingError(organizerNote);
      return;
    }

    const contact = checkBookingContact({ contactName, contactPhone, organizationName: orgName });
    if (!contact.ok) {
      setBookingError(bookingContactMessage(contact.problem, lang));
      return;
    }

    if (!docType || !docFile) {
      setBookingError(tr(lang, 'اختر نوع وثيقتك وارفع الملف قبل إرسال الطلب.', 'Choose your document type and upload the file before sending the request.'));
      return;
    }

    if (!managed && payDetails === 'loading') return;
    if (depositFlow) {
      if (!receiptFile) {
        setBookingError(tr(lang, 'حوّل العربون لحساب المنظم وارفع الإيصال قبل إرسال الطلب.', 'Transfer the deposit to the organizer’s account and upload the receipt before sending the request.'));
        return;
      }
    }

    setBookingLoading(true);
    setBookingError(null);

    try {
      const res = await createBooking({
        boothId: selectedBooth.id,
        exhibitionId,
        organizationName: orgName,
        contactName,
        contactPhone,
        docType,
        docFile,
        taxCertFile,
        receiptFile: depositFlow ? receiptFile : undefined
      });

      if (!res.success) {
        if (res.requireAuth) {
          setBookingError(tr(lang, 'يرجى تسجيل الدخول أولاً لحجز هذا البوث.', 'Please sign in first to book this booth.'));
        } else {
          setBookingError(res.error || tr(lang, 'فشل إتمام الحجز', 'The booking couldn’t be completed'));
        }
      } else {
        setBookingSuccess({
          reference: res.bookingReference,
          boothNumber: selectedBooth.number,
          price: selectedBooth.price
        });
        // Update local status of the booked booth immediately to pending review
        setBooths(prev => prev.map(b => b.id === selectedBooth.id ? { ...b, status: 'pending' } : b));
        setSelectedBooth(prev => prev ? { ...prev, status: 'pending' } : null);
      }
    } catch (err: any) {
      setBookingError(err.message || tr(lang, 'حدث خطأ غير متوقع', 'Something went wrong. Please try again.'));
    } finally {
      setBookingLoading(false);
    }
  };

  // Determine whether exhibition has a visual floorplan or is a list
  const hasFloorplan = explicitHasFloorplan !== undefined
    ? explicitHasFloorplan
    : (booths.length > 0 ? booths[0].hasFloorplan !== false : true);

  // Filtered booths for list mode
  const filteredBooths = useMemo(() => {
    return [...booths].sort((a, b) => compareBoothNumbers(a.number, b.number)).filter(b => {
      // Search term filter
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchNum = b.number.toLowerCase().includes(q);
        const matchName = b.name?.toLowerCase().includes(q);
        const matchDesc = b.description?.toLowerCase().includes(q);
        const matchAmenity = b.amenities?.some(a => a.toLowerCase().includes(q));
        if (!matchNum && !matchName && !matchDesc && !matchAmenity) return false;
      }

      // Status filter
      if (statusFilter !== 'all' && b.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [booths, searchTerm, statusFilter]);

  // Statistics for list header
  const counts = useMemo(() => {
    return {
      available: booths.filter(b => b.status === 'available').length,
      pending: booths.filter(b => b.status === 'pending').length,
      booked: booths.filter(b => b.status === 'booked').length,
      unavailable: booths.filter(b => b.status === 'unavailable').length
    };
  }, [booths]);

  return (
    <div className="w-full">
      {/* Organizer Status Banner */}
      {isOrganizer && (
        <div className="bg-white border-2 border-primary/20 rounded-2xl p-4 mb-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-light-blue-bg text-primary flex items-center justify-center shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <span className="font-bold text-sm text-primary-dark block mb-0.5">{tr(lang, 'أنت منظم / مدير هذا المعرض', 'You organize or manage this exhibition')}</span>
              <p className="text-xs text-foreground">
                {tr(lang, 'يمكنك استعراض البوثات وتفاصيلها هنا، ولإجراء أي تعديلات أو إدارة طلبات الحجز استخدم لوحة تحكم المنظم.', 'You can browse the booths and their details here. To make changes or handle booking requests, use the organizer dashboard.')}
              </p>
            </div>
          </div>
          <Link
            href={`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`}
            className="inline-flex items-center justify-center gap-2 text-xs font-bold text-white bg-primary hover:bg-primary/90 px-5 py-2.5 rounded-xl transition-all shadow-md shadow-primary/20 shrink-0"
          >
            <Settings2 size={15} />
            <span>{tr(lang, 'إدارة المعرض والبوثات', 'Manage exhibition and booths')}</span>
          </Link>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-border rounded-2xl p-16 flex flex-col items-center justify-center gap-3 text-foreground">
          <Loader2 size={36} className="animate-spin text-primary" />
          <p className="text-sm font-medium">{tr(lang, 'جاري تحميل بيانات بوثات المعرض...', 'Loading the exhibition booths...')}</p>
        </div>
      ) : hasFloorplan ? (
        /* ══════════════════════════════════════════════════════════════════════ */
        /* MODE 1: INTERACTIVE FLOORPLAN VIEWER (CURRENT WORKFLOW PRESERVED)      */
        /* ══════════════════════════════════════════════════════════════════════ */
        <div className="flex flex-col lg:flex-row gap-6 relative">
          {/* Left Column: Floorplan Viewer & External Legend */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Floorplan Viewer Card */}
            <div className="w-full bg-white border border-border rounded-2xl sm:rounded-3xl overflow-hidden relative shadow-sm flex flex-col h-[58vh] min-h-[460px] max-h-[620px] sm:h-[500px] lg:h-[560px]">
              {view3d && (
                <div className="absolute inset-0 z-20 flex flex-col bg-white">
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-secondary-bg/90 px-3 py-2 sm:px-4">
                    <span className="text-xs font-bold text-primary-dark sm:text-sm">{tr(lang, 'القاعة ثلاثية الأبعاد', '3D hall')}</span>
                    <button type="button" onClick={() => setView3d(false)}
                      className="inline-flex h-9 items-center rounded-xl bg-white px-3 text-xs font-bold text-primary ring-1 ring-primary/30">
                      {tr(lang, 'المخطط العادي', 'Regular plan')}
                    </button>
                  </div>
                  {hallScene ? (
                    <Hall3D
                      className="min-h-0 flex-1"
                      scene={hallScene}
                      highlightBoothIds={myBoothIds}
                      selectedBoothId={selectedBooth?.id}
                      onSelect={(id) => setSelectedBooth(booths.find(b => b.id === id) || null)}
                    />
                  ) : (
                    <div className="flex flex-1 items-center justify-center"><Loader2 size={28} className="animate-spin text-primary" /></div>
                  )}
                </div>
              )}
              {/* Toolbar */}
              <div className="bg-secondary-bg/90 backdrop-blur-xs px-2.5 py-2 sm:px-4 sm:py-3 border-b border-border flex items-center justify-between z-10 shrink-0 gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <span className="font-bold text-xs sm:text-sm text-primary-dark whitespace-nowrap truncate">
                    {lang === 'ar' && <span className="hidden sm:inline">المخطط الهندسي </span>}
                    <span>{tr(lang, 'المخطط التفاعلي', 'Interactive floor plan')}</span>
                  </span>
                  <span className="text-[10px] sm:text-xs bg-light-blue-bg text-primary px-2 py-0.5 rounded-full font-medium whitespace-nowrap shrink-0">
                    {bookingClosed ? tr(lang, 'الحجز مغلق', 'Booking closed') : tr(lang, `${counts.available} متاح`, `${counts.available} available`)}
                  </span>
                </div>
                <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setView3d(true);
                      if (!hallScene) getHallScene(exhibitionId).then(setHallScene).catch(() => setView3d(false));
                    }}
                    className="inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-[11px] font-bold text-white shadow-sm sm:h-9 sm:px-3 sm:text-xs"
                  >
                    {tr(lang, 'عرض 3D', '3D view')}
                  </button>
                  <button 
                    onClick={handleZoomIn} 
                    className="p-1.5 sm:p-2 bg-white border border-border rounded-lg sm:rounded-xl hover:bg-gray-50 active:bg-gray-100 text-foreground transition-all shadow-2xs" 
                    title={tr(lang, 'تكبير', 'Zoom in')}
                    aria-label={tr(lang, 'تكبير', 'Zoom in')}
                  >
                    <ZoomIn size={16} className="sm:w-[18px] sm:h-[18px]" />
                  </button>
                  <button 
                    onClick={handleZoomOut} 
                    className="p-1.5 sm:p-2 bg-white border border-border rounded-lg sm:rounded-xl hover:bg-gray-50 active:bg-gray-100 text-foreground transition-all shadow-2xs" 
                    title={tr(lang, 'تصغير', 'Zoom out')}
                    aria-label={tr(lang, 'تصغير', 'Zoom out')}
                  >
                    <ZoomOut size={16} className="sm:w-[18px] sm:h-[18px]" />
                  </button>
                  <button 
                    onClick={handleReset} 
                    className="p-1.5 sm:p-2 bg-white border border-border rounded-lg sm:rounded-xl hover:bg-gray-50 active:bg-gray-100 text-foreground transition-all shadow-2xs flex items-center gap-1" 
                    title={tr(lang, 'ملاءمة الشاشة / إعادة ضبط', 'Fit to screen / reset')}
                    aria-label={tr(lang, 'ملاءمة الشاشة', 'Fit to screen')}
                  >
                    <RotateCcw size={16} className="sm:w-[18px] sm:h-[18px]" />
                    <span className="text-[11px] hidden md:inline font-medium">{tr(lang, 'ملاءمة', 'Fit')}</span>
                  </button>
                </div>
              </div>

              {/* Map Canvas with Touch Pan, Pinch-Zoom, & Drag-to-pan */}
              <div 
                ref={containerRef}
                className="flex-1 w-full min-h-0 overflow-hidden relative bg-[#F8FAFC] flex items-center justify-center p-2 sm:p-4 lg:p-6 select-none touch-none cursor-grab active:cursor-grabbing"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {/* Mobile Interaction Hint Badge */}
                <div className="sm:hidden absolute top-3 start-3 bg-white/95 backdrop-blur-xs text-[10px] text-gray-500 font-medium px-2.5 py-1 rounded-full border border-gray-200/80 shadow-xs pointer-events-none z-10 flex items-center gap-1.5">
                  <Move size={11} className="text-primary" />
                  <span>{tr(lang, 'اسحب للتنقل • قرّب للتكبير', 'Drag to move • pinch to zoom')}</span>
                </div>

                <div 
                  className="relative transition-transform duration-75 origin-center will-change-transform"
                  style={{ 
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
                    transformOrigin: 'center center'
                  }}
                >
                  {/* Floorplan SVG Hall */}
                  <svg 
                    width={svgWidth} 
                    height={svgHeight} 
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    className="bg-white border-2 border-slate-300 shadow-md rounded-2xl block"
                  >
                    {/* Hall Walls & Outline */}
                    <rect x="10" y="10" width={svgWidth - 20} height={svgHeight - 20} fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="6,4" />
                    
                    {/* Main Entrance */}
                    <rect x={svgWidth / 2 - 50} y={svgHeight - 16} width="100" height="10" fill="#0868E9" rx="3" />
                    <text x={svgWidth / 2} y={svgHeight - 22} fontSize="11" fontWeight="bold" fill="#0868E9" textAnchor="middle">{tr(lang, 'المدخل الرئيسي', 'Main entrance')}</text>

                    {/* Emergency Exit */}
                    <rect x={svgWidth / 2 - 40} y="8" width="80" height="8" fill="#FF6D5C" rx="2" />
                    <text x={svgWidth / 2} y="26" fontSize="10" fill="#FF6D5C" textAnchor="middle">{tr(lang, 'مخرج طوارئ', 'Emergency exit')}</text>

                    {/* Booths (supports Rectangles and Circles) */}
                    {booths.map((booth) => {
                      const isSelected = selectedBooth?.id === booth.id;
                      const bx = isMeterScale ? (booth.x * ppm) + 10 : booth.x;
                      const by = isMeterScale ? (booth.y * ppm) + 10 : booth.y;
                      const bw = isMeterScale ? booth.width * ppm : booth.width;
                      const bh = isMeterScale ? booth.height * ppm : booth.height;
                      const isCircle = booth.shape === 'circle' || booth.name?.includes('دائري');

                      return (
                        <g 
                          key={booth.id} 
                          onClick={(e) => {
                            e.stopPropagation();
                            if (totalMovedRef.current > 8) {
                              // Gesture drag detected, not a tap
                              return;
                            }
                            setSelectedBooth(booth);
                          }}
                          className="cursor-pointer transition-transform hover:opacity-95"
                        >
                          {isCircle ? (
                            <ellipse
                              cx={bx + bw / 2}
                              cy={by + bh / 2}
                              rx={bw / 2}
                              ry={bh / 2}
                              className={getStatusColor(booth.status, isSelected)}
                            />
                          ) : (
                            <rect
                              x={bx}
                              y={by}
                              width={bw}
                              height={bh}
                              rx="6"
                              className={getStatusColor(booth.status, isSelected)}
                            />
                          )}
                          <text
                            x={bx + bw / 2}
                            y={by + bh / 2 - 4}
                            fontSize={Math.max(10, Math.min(13, bw / 4))}
                            fontWeight="bold"
                            fill={
                              isSelected 
                                ? '#ffffff' 
                                : booth.status === 'available' 
                                  ? '#15803D' 
                                  : booth.status === 'pending'
                                    ? '#B45309'
                                    : booth.status === 'booked' 
                                      ? '#DC2626' 
                                      : '#64748B'
                            }
                            textAnchor="middle"
                            dominantBaseline="middle"
                            className="pointer-events-none select-none font-mono"
                          >
                            {booth.number}
                          </text>
                          <text
                            x={bx + bw / 2}
                            y={by + bh / 2 + 10}
                            fontSize={Math.max(8, Math.min(10, bw / 5))}
                            fill={isSelected ? '#E0E7FF' : '#64748B'}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            className="pointer-events-none select-none"
                          >
                            {booth.size_sqm}{tr(lang, 'م²', ' m²')}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>

            {/* Color Legend (مفتاح الألوان) - Completely Outside and Below Drawing Area */}
            <div className="mt-3.5 bg-white border border-border rounded-2xl p-3 sm:py-2.5 sm:px-4 shadow-2xs flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-2 text-xs text-foreground">
              <span className="font-bold text-primary-dark text-xs me-1 flex items-center gap-1.5 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
                {tr(lang, 'مفتاح الألوان:', 'Color key:')}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-3.5 h-3.5 bg-green-100 border border-green-500 rounded-md inline-block"></span>
                <span className="font-medium text-slate-700">{bookingClosed ? tr(lang, 'غير محجوز', 'Not booked') : tr(lang, 'متاح للحجز', 'Available to book')}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-3.5 h-3.5 bg-amber-100 border border-amber-500 rounded-md inline-block"></span>
                <span className="font-medium text-slate-700">{tr(lang, 'قيد المراجعة', 'Under review')}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-3.5 h-3.5 bg-red-100 border border-red-500 rounded-md inline-block"></span>
                <span className="font-medium text-slate-700">{tr(lang, 'محجوز', 'Booked')}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-3.5 h-3.5 bg-slate-100 border border-slate-400 rounded-md inline-block"></span>
                <span className="font-medium text-slate-700">{tr(lang, 'تحت الصيانة', 'Under maintenance')}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-3.5 h-3.5 bg-[#0868E9] rounded-md inline-block"></span>
                <span className="font-medium text-slate-700">{tr(lang, 'محدد', 'Selected')}</span>
              </div>
            </div>
          </div>

          {/* Selected Booth Details Card (Desktop Sidebar) */}
          <div className="hidden lg:block lg:w-80 flex-shrink-0">
            <div className="bg-white border border-border rounded-2xl p-6 shadow-sm sticky top-24">
              {selectedBooth ? (
                <div className="animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-6 pb-4 border-b border-border">
                    <div>
                      <span className="text-xs text-gray-500">{tr(lang, 'تفاصيل الموقع', 'Booth details')}</span>
                      <h3 className="font-bold text-2xl text-primary-dark">{tr(lang, 'بوث', 'Booth')} {selectedBooth.number}</h3>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                      selectedBooth.status === 'available'
                        ? 'bg-green-100 text-green-700'
                        : selectedBooth.status === 'pending'
                          ? 'bg-amber-100 text-amber-700'
                          : selectedBooth.status === 'booked'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-slate-100 text-slate-700'
                    }`}>
                      {statusBadge(selectedBooth.status)}
                    </span>
                  </div>
                  
                  <div className="space-y-3.5 mb-6 text-sm">
                    <div className="flex justify-between pb-2 border-b border-border/60">
                      <span className="text-foreground">{tr(lang, 'المساحة الإجمالية', 'Total area')}</span>
                      <span className="font-bold text-primary-dark">{selectedBooth.size_sqm} {tr(lang, 'متر مربع', 'square meters')}</span>
                    </div>
                    <div className="flex justify-between pb-2 border-b border-border/60">
                      <span className="text-foreground">{tr(lang, 'سعر الحجز', 'Booking price')}</span>
                      <span className="font-bold text-primary text-lg">{fmtSAR(lang, selectedBooth.price)}</span>
                    </div>
                    <div className="flex justify-between pb-2 border-b border-border/60">
                      <span className="text-foreground">{tr(lang, 'حالة الحجز', 'Booking status')}</span>
                      <span className={`font-medium ${
                        selectedBooth.status === 'available' 
                          ? 'text-green-600' 
                          : selectedBooth.status === 'pending'
                            ? 'text-amber-600 font-bold'
                            : selectedBooth.status === 'booked'
                              ? 'text-red-600 font-bold'
                              : 'text-slate-500'
                      }`}>
                        {selectedBooth.status === 'available' 
                          ? (bookingClosed ? tr(lang, 'الحجز مغلق', 'Booking closed') : tr(lang, 'متاح للحجز', 'Available to book'))
                          : selectedBooth.status === 'pending'
                            ? (managed ? tr(lang, 'طلب حجز قيد مراجعة فريق بوث هب', 'Booking request under Booth Hub team review') : tr(lang, 'طلب حجز قيد مراجعة المنظم', 'Booking request under organizer review'))
                            : selectedBooth.status === 'booked'
                              ? tr(lang, 'حجز مؤكد وغير متاح', 'Confirmed booking, not available')
                              : tr(lang, 'غير متاح (تحت الصيانة)', 'Unavailable (under maintenance)')}
                      </span>
                    </div>
                  </div>

                  <div className="mb-6">
                    <h4 className="font-bold text-xs text-primary-dark mb-2 uppercase text-gray-400">{tr(lang, 'التجهيزات:', 'Amenities:')}</h4>
                    <ul className="text-xs text-foreground space-y-1.5">
                      {(selectedBooth.amenities && selectedBooth.amenities.length > 0 ? selectedBooth.amenities : [noAmenities]).map((item, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle2 size={14} className="text-green-500 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isOrganizer ? (
                    <div className="space-y-3 pt-2">
                      <div className="bg-white border-2 border-primary/20 rounded-2xl p-4 shadow-sm text-start">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-light-blue-bg text-primary flex items-center justify-center shrink-0 mt-0.5">
                            <ShieldCheck size={18} />
                          </div>
                          <div>
                            <h4 className="font-bold text-primary-dark text-xs mb-1">{tr(lang, 'صلاحيات إدارة المعرض', 'Exhibition manager access')}</h4>
                            <p className="text-xs text-foreground leading-relaxed">
                              {organizerNote}
                            </p>
                          </div>
                        </div>
                      </div>

                      <Link 
                        href={`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`}
                        className="w-full bg-primary text-white py-3.5 rounded-xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 text-sm flex items-center justify-center gap-2 text-center"
                      >
                        <Settings2 size={16} />
                        <span>{tr(lang, 'إدارة المعرض والبوثات', 'Manage exhibition and booths')}</span>
                      </Link>
                    </div>
                  ) : selectedBooth.status === 'available' && bookingClosed ? (
                    <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-center text-xs font-semibold">
                      {tr(lang, 'انتهى وقت الحجز لأن المعرض بدأ', 'Booking has closed because the exhibition has started')}
                    </div>
                  ) : selectedBooth.status === 'available' ? (
                    <button 
                      onClick={() => handleStartBooking(selectedBooth)}
                      className="w-full bg-primary text-white py-3.5 rounded-xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 text-sm"
                    >
                      {tr(lang, 'احجز هذا البوث الآن', 'Book this booth now')}
                    </button>
                  ) : selectedBooth.status === 'pending' ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-center text-xs font-semibold">
                      {tr(lang, 'يوجد طلب حجز قيد المراجعة لهذا البوث حالياً', 'There’s a booking request under review for this booth')}
                    </div>
                  ) : selectedBooth.status === 'booked' ? (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-center text-xs font-semibold">
                      {tr(lang, 'هذا البوث محجوز ومؤكد ولا يمكن حجزه', 'This booth is booked and confirmed, so it can’t be booked')}
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-center text-xs font-semibold">
                      {tr(lang, 'هذا البوث غير متاح حالياً (تحت الصيانة)', 'This booth is unavailable right now (under maintenance)')}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 py-16">
                  <Store size={44} className="mb-4 opacity-25" />
                  <p className="font-medium text-sm text-primary-dark mb-1">
                    {isOrganizer ? tr(lang, 'استعراض بوثات المعرض', 'Browse the exhibition booths') : tr(lang, 'اختر بوثاً من المخطط', 'Pick a booth on the plan')}
                  </p>
                  <p className="text-xs text-foreground mb-4">
                    {isOrganizer 
                      ? tr(lang, 'انقر على أي بوث لاستعراض تفاصيله وأبعاده وتجهيزاته وسعره.', 'Click any booth to see its details, size, amenities and price.')
                      : (bookingClosed ? tr(lang, 'انقر على أي بوث لعرض سعره ومساحته وتجهيزاته.', 'Click any booth to see its price, size and amenities.') : tr(lang, 'انقر على أي بوث أخضر لعرض سعره ومساحته وتجهيزاته وبدء الحجز.', 'Click any green booth to see its price, size and amenities and start booking.'))}
                  </p>
                  {isOrganizer && (
                    <Link
                      href={`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`}
                      className="px-4 py-2 bg-secondary-bg border border-border rounded-xl text-primary font-bold text-xs hover:bg-light-blue-bg transition-colors flex items-center gap-1.5"
                    >
                      <Settings2 size={14} />
                      <span>{tr(lang, 'إدارة المعرض والبوثات', 'Manage exhibition and booths')}</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Bottom Sheet for Selected Booth */}
          {selectedBooth && (
            <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
              {/* Soft backdrop with tap-to-dismiss */}
              <div 
                className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                onClick={() => setSelectedBooth(null)}
                aria-label={tr(lang, 'إغلاق تفاصيل البوث', 'Close booth details')}
              />
              
              {/* Bottom Sheet Drawer */}
              <div 
                className="relative z-10 bg-white rounded-t-[2rem] p-5 sm:p-6 shadow-2xl border-t border-border max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-300 text-start"
                dir={dirOf(lang)}
              >
                {/* Pull Handle */}
                <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-4" />

                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-border">
                  <div>
                    <span className="text-xs text-gray-400 font-medium block mb-0.5">{tr(lang, 'تفاصيل البوث المحدد', 'Selected booth details')}</span>
                    <h3 className="font-bold text-2xl text-primary-dark font-mono">{tr(lang, 'بوث', 'Booth')} {selectedBooth.number}</h3>
                    {selectedBooth.name && (
                      <span className="text-xs text-gray-500 font-medium block mt-0.5">{selectedBooth.name}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                      selectedBooth.status === 'available'
                        ? 'bg-green-100 text-green-700 border border-green-200'
                        : selectedBooth.status === 'pending'
                          ? 'bg-amber-100 text-amber-700 border border-amber-200'
                          : selectedBooth.status === 'booked'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}>
                      {statusBadge(selectedBooth.status)}
                    </span>
                    <button 
                      onClick={() => setSelectedBooth(null)}
                      className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition-colors"
                      aria-label={tr(lang, 'إغلاق', 'Close')}
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {/* Quick Specs Grid */}
                <div className="grid grid-cols-2 gap-3 p-3.5 bg-secondary-bg rounded-2xl mb-4 text-xs">
                  <div>
                    <span className="text-gray-400 block mb-1">{tr(lang, 'المساحة الإجمالية', 'Total area')}</span>
                    <span className="font-bold text-primary-dark text-base">{selectedBooth.size_sqm} {sqm}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">{tr(lang, 'سعر الحجز', 'Booking price')}</span>
                    <span className="font-bold text-primary text-base">{fmtSAR(lang, selectedBooth.price)}</span>
                  </div>
                </div>

                {/* Description / Amenities */}
                <div className="mb-5">
                  <h4 className="font-bold text-xs text-primary-dark mb-2">{tr(lang, 'التجهيزات:', 'Amenities:')}</h4>
                  <div className="flex flex-wrap gap-2">
                    {(selectedBooth.amenities && selectedBooth.amenities.length > 0 
                      ? selectedBooth.amenities 
                      : [noAmenities]
                    ).map((item, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1.5 text-xs bg-gray-50 border border-gray-200 text-gray-700 px-2.5 py-1 rounded-xl">
                        <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                        <span>{item}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action CTA */}
                <div className="pt-2">
                  {isOrganizer ? (
                    <Link 
                      href={`/dashboard/organizer/exhibitions/${exhibitionId}/floorplan`}
                      className="w-full bg-primary text-white py-3.5 rounded-2xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 text-sm flex items-center justify-center gap-2 text-center"
                    >
                      <Settings2 size={16} />
                      <span>{tr(lang, 'إدارة المعرض والبوثات', 'Manage exhibition and booths')}</span>
                    </Link>
                  ) : selectedBooth.status === 'available' && bookingClosed ? (
                    <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-center text-xs font-semibold">
                      {tr(lang, 'انتهى وقت الحجز لأن المعرض بدأ', 'Booking has closed because the exhibition has started')}
                    </div>
                  ) : selectedBooth.status === 'available' ? (
                    <button 
                      onClick={() => {
                        const targetBooth = selectedBooth;
                        handleStartBooking(targetBooth);
                      }}
                      className="w-full bg-primary text-white py-3.5 rounded-2xl font-bold hover:bg-primary/90 active:scale-[0.99] transition-all shadow-lg shadow-primary/25 text-sm flex items-center justify-center gap-2"
                    >
                      <span>{tr(lang, 'احجز هذا البوث الآن', 'Book this booth now')}</span>
                      <Store size={18} />
                    </button>
                  ) : selectedBooth.status === 'pending' ? (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl text-center text-xs font-semibold">
                      {managed ? tr(lang, 'طلب حجز هذا البوث قيد المراجعة حالياً من فريق بوث هب', 'The Booth Hub team is reviewing a booking request for this booth') : tr(lang, 'طلب حجز هذا البوث قيد المراجعة حالياً من قبل المنظم', 'The organizer is reviewing a booking request for this booth')}
                    </div>
                  ) : selectedBooth.status === 'booked' ? (
                    <div className="p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-center text-xs font-semibold">
                      {tr(lang, 'هذا البوث محجوز ومؤكد ولا يمكن حجزه', 'This booth is booked and confirmed, so it can’t be booked')}
                    </div>
                  ) : (
                    <div className="p-3.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-2xl text-center text-xs font-semibold">
                      {tr(lang, 'هذا البوث غير متاح حالياً (تحت الصيانة)', 'This booth is unavailable right now (under maintenance)')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ══════════════════════════════════════════════════════════════════════ */
        /* MODE 2: PROFESSIONAL BOOTHS LIST (EXHIBITION WITHOUT FLOORPLAN)        */
        /* ══════════════════════════════════════════════════════════════════════ */
        <div className="space-y-6">
          {/* The organizer's plan image, and a quick booth picker beside it */}
          {booths[0]?.planImageUrl && (
            <div className="bg-white border border-border rounded-2xl p-3 sm:p-4 shadow-sm">
              <a href={booths[0].planImageUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl bg-secondary-bg" title={tr(lang, 'فتح المخطط بحجمه الكامل', 'Open the plan full size')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={booths[0].planImageUrl} alt={tr(lang, 'مخطط المعرض', 'Exhibition plan')} className="mx-auto max-h-[520px] w-auto object-contain" loading="lazy" />
              </a>
              <p className="mt-2 text-center text-[11px] text-gray-500">{tr(lang, 'اضغط على المخطط لتكبيره. أرقام البوثات في المخطط هي نفسها في القائمة.', 'Tap the plan to enlarge it. Booth numbers on the plan match the list.')}</p>
            </div>
          )}
          {!bookingClosed && booths.some(b => b.status === 'available') && (
            <label className="bg-white border border-border rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="text-sm font-bold text-primary-dark shrink-0">{tr(lang, 'اختر البوث:', 'Choose a booth:')}</span>
              <select
                className="flex-1 rounded-xl border border-border bg-secondary-bg px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
                value=""
                onChange={e => { const b = booths.find(x => x.id === e.target.value); if (b) handleStartBooking(b); }}
              >
                <option value="">{tr(lang, '— البوثات المتاحة —', '— Available booths —')}</option>
                {booths.filter(b => b.status === 'available').sort((a, b) => compareBoothNumbers(a.number, b.number)).map(b => (
                  <option key={b.id} value={b.id}>
                    {tr(lang, 'بوث', 'Booth')} {b.number}{b.size_sqm ? ` · ${b.size_sqm} ${tr(lang, 'م²', 'm²')}` : ''}{b.price ? ` · ${fmtSAR(lang, b.price)}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* Controls Bar: Search & Status Filters */}
          <div className="bg-white border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === 'all'
                    ? 'bg-primary-dark text-white shadow-xs'
                    : 'bg-secondary-bg text-foreground hover:bg-gray-100'
                }`}
              >
                {tr(lang, 'الكل', 'All')} ({booths.length})
              </button>

              <button
                onClick={() => setStatusFilter('available')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  statusFilter === 'available'
                    ? 'bg-green-600 text-white shadow-xs'
                    : 'bg-green-50 text-green-700 hover:bg-green-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                <span>{bookingClosed ? tr(lang, 'غير محجوز', 'Not booked') : tr(lang, 'متاح للحجز', 'Available to book')} ({counts.available})</span>
              </button>

              <button
                onClick={() => setStatusFilter('pending')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  statusFilter === 'pending'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>{tr(lang, 'قيد المراجعة', 'Under review')} ({counts.pending})</span>
              </button>

              <button
                onClick={() => setStatusFilter('booked')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  statusFilter === 'booked'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'bg-red-50 text-red-700 hover:bg-red-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-red-500"></span>
                <span>{tr(lang, 'محجوز', 'Booked')} ({counts.booked})</span>
              </button>

              <button
                onClick={() => setStatusFilter('unavailable')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  statusFilter === 'unavailable'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                <span>{tr(lang, 'تحت الصيانة', 'Under maintenance')} ({counts.unavailable})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative min-w-[240px]">
              <input
                type="text"
                placeholder={tr(lang, 'ابحث برقم البوث أو الفئة...', 'Search by booth number or category...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pe-9 ps-4 py-2 bg-secondary-bg border border-border rounded-xl text-xs focus:outline-none focus:border-primary"
              />
              <Search size={15} className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
          </div>

          {/* Cards Grid */}
          {filteredBooths.length === 0 ? (
            <div className="bg-white border border-border rounded-3xl p-12 text-center shadow-sm">
              <Store size={44} className="text-gray-300 mx-auto mb-3" />
              <h3 className="font-bold text-base text-primary-dark mb-1">{tr(lang, 'لا توجد بوثات مطابقة للبحث', 'No booths match your search')}</h3>
              <p className="text-xs text-foreground mb-4">
                {tr(lang, 'جرب تغيير خيارات الفلترة أو مسح حقل البحث لاستعراض جميع بوثات المعرض.', 'Try different filters or clear the search to see all the booths.')}
              </p>
              <button
                onClick={() => { setSearchTerm(''); setStatusFilter('all'); }}
                className="px-4 py-2 bg-light-blue-bg text-primary rounded-xl text-xs font-bold hover:bg-primary hover:text-white transition-all"
              >
                {tr(lang, 'إعادة ضبط البحث', 'Reset search')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredBooths.map((booth) => {
                return (
                  <div
                    key={booth.id}
                    className="bg-white border border-border hover:border-primary/40 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Card Header: Booth Number, Category & Status Badge */}
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-light-blue-bg text-primary flex items-center justify-center font-bold font-mono text-sm shrink-0">
                            {booth.number}
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-primary-dark font-mono">
                              {tr(lang, 'بوث', 'Booth')} {booth.number}
                            </h3>
                            {booth.name && (
                              <span className="text-xs text-gray-500 font-medium block">
                                {booth.name}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Status Badge */}
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                          booth.status === 'available'
                            ? 'bg-green-100 text-green-700 border border-green-200'
                            : booth.status === 'pending'
                              ? 'bg-amber-100 text-amber-700 border border-amber-200'
                              : booth.status === 'booked'
                                ? 'bg-red-100 text-red-700 border border-red-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}>
                          {statusBadge(booth.status)}
                        </span>
                      </div>

                      {/* Specs Row */}
                      <div className="grid grid-cols-2 gap-3 p-3 bg-secondary-bg rounded-2xl mb-4 text-xs">
                        <div>
                          <span className="text-gray-400 block mb-0.5">{tr(lang, 'المساحة الإجمالية', 'Total area')}</span>
                          <span className="font-bold text-primary-dark text-sm">{booth.size_sqm} {sqm}</span>
                        </div>
                        <div>
                          <span className="text-gray-400 block mb-0.5">{tr(lang, 'سعر الحجز', 'Booking price')}</span>
                          <span className="font-bold text-primary text-sm">{fmtSAR(lang, booth.price)}</span>
                        </div>
                      </div>

                      {/* Description & Included Amenities */}
                      <div className="space-y-2 mb-5 text-xs text-foreground">
                        {booth.description && (
                          <p className="text-gray-600 text-xs leading-relaxed line-clamp-2 mb-2">
                            {booth.description}
                          </p>
                        )}
                        <ul className="space-y-1.5">
                          {(booth.amenities && booth.amenities.length > 0 ? booth.amenities : [noAmenities]).map((item, idx) => (
                            <li key={idx} className="flex items-center gap-2 text-xs">
                              <CheckCircle2 size={13} className="text-green-500 shrink-0" />
                              <span className="line-clamp-1">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Bottom Action Area */}
                    <div className="pt-4 border-t border-border/70">
                      {isOrganizer ? (
                        <div className="p-2.5 bg-blue-50/70 border border-blue-100 text-[#0868E9] rounded-xl text-center text-xs font-semibold">
                          {tr(lang, 'معرض تحت إدارتك', 'You manage this exhibition')}
                        </div>
                      ) : booth.status === 'available' && bookingClosed ? (
                    <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-center text-xs font-semibold">
                      {tr(lang, 'انتهى وقت الحجز لأن المعرض بدأ', 'Booking has closed because the exhibition has started')}
                    </div>
                  ) : booth.status === 'available' ? (
                        <button
                          onClick={() => handleStartBooking(booth)}
                          className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-primary/20"
                        >
                          {tr(lang, 'احجز هذا البوث الآن', 'Book this booth now')}
                        </button>
                      ) : booth.status === 'pending' ? (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-center text-xs font-semibold">
                          {tr(lang, 'طلب حجز قيد المراجعة حالياً', 'Booking request under review')}
                        </div>
                      ) : booth.status === 'booked' ? (
                        <div className="p-2.5 bg-red-50 border border-red-200 text-red-600 rounded-xl text-center text-xs font-semibold">
                          {tr(lang, 'هذا البوث محجوز ومؤكد', 'This booth is booked and confirmed')}
                        </div>
                      ) : (
                        <div className="p-2.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-center text-xs font-semibold">
                          {tr(lang, 'غير متاح حالياً (تحت الصيانة)', 'Unavailable right now (under maintenance)')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Booking Form Modal (Unified for both modes) */}
      {isModalOpen && selectedBooth && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-8 shadow-2xl border border-border relative animate-in fade-in zoom-in-95 duration-200 text-start max-h-[92vh] overflow-y-auto my-auto" dir={dirOf(lang)}>
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 end-5 sm:top-6 sm:end-6 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-colors"
              aria-label={tr(lang, 'إغلاق النافذة', 'Close window')}
            >
              <X size={20} />
            </button>

            {bookingSuccess ? (
              <div className="text-center py-6">
                <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 size={36} />
                </div>
                <h3 className="text-2xl font-bold text-primary-dark mb-2">{managed ? tr(lang, 'وصل طلبك لفريق بوث هب', 'Your request reached the Booth Hub team') : (depositFlow ? tr(lang, 'وصل طلبك وإيصال العربون للمنظم', 'The organizer has your request and deposit receipt') : tr(lang, 'وصل طلبك للمنظم', 'Your request reached the organizer'))}</h3>
                <p className="text-foreground text-sm mb-6">
                  {tr(lang, 'تم تسجيل طلب حجز البوث رقم', 'We’ve recorded your booking request for booth')} <span className="font-bold text-primary font-mono">{bookingSuccess.boothNumber}</span>.
                </p>
                <div className="bg-secondary-bg p-4 rounded-2xl border border-border mb-6 text-start text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-500">{tr(lang, 'رقم الحجز المرجعي:', 'Booking reference:')}</span>
                    <span className="font-mono font-bold text-primary-dark">{bookingSuccess.reference}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">{tr(lang, 'المبلغ الإجمالي:', 'Total amount:')}</span>
                    <span className="font-bold text-primary">{fmtSAR(lang, bookingSuccess.price)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">{tr(lang, 'الحالة:', 'Status:')}</span>
                    <span className="text-amber-600 font-bold">{tr(lang, 'قيد المراجعة', 'Under review')}</span>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Link 
                    href="/dashboard/exhibitor"
                    className="flex-1 py-3 bg-primary text-white rounded-xl font-medium text-sm hover:bg-primary/90 text-center"
                  >
                    {tr(lang, 'عرض في لوحة حجوزاتي', 'View in my bookings')}
                  </Link>
                  <button 
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-3 border border-border rounded-xl font-medium text-sm text-foreground hover:bg-gray-50"
                  >
                    {tr(lang, 'إغلاق', 'Close')}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h3 className="text-xl font-bold text-primary-dark mb-1">{tr(lang, 'إكمال طلب حجز بوث', 'Complete booking request for booth')} {selectedBooth.number}</h3>
                <p className="text-xs text-foreground mb-6">{tr(lang, 'يرجى تأكيد بيانات الاتصال الخاصة بالعارض لإتمام حجز البوث.', 'Please confirm the exhibitor’s contact details to complete the booking.')}</p>

                {bookingError && (
                  <div className="mb-4 p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0 text-red-500" />
                    <span>{bookingError}</span>
                  </div>
                )}

                {!currentUser && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-center justify-between">
                    <span>{tr(lang, 'لإتمام الحجز، يلزم تسجيل الدخول أو إنشاء حساب عارض.', 'To complete the booking, sign in or create an exhibitor account.')}</span>
                    <Link href={localePath(lang, '/login')} className="font-bold text-primary hover:underline">{tr(lang, 'تسجيل الدخول', 'Sign in')}</Link>
                  </div>
                )}

                <form onSubmit={handleConfirmBooking} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-primary-dark block mb-1">{tr(lang, 'اسم الشركة أو الجهة العارضة', 'Company or exhibiting organization')}</label>
                    <input 
                      type="text" 
                      value={orgName} 
                      onChange={(e) => setOrgName(e.target.value)}
                      maxLength={ORG_NAME_MAX}
                      autoComplete="organization"
                      placeholder={tr(lang, 'مثال: شركة الحلول المتقدمة', 'e.g. Advanced Solutions Co.')}
                      className="w-full px-4 py-2.5 bg-secondary-bg border border-border rounded-xl text-base sm:text-sm focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-primary-dark block mb-1">{tr(lang, 'اسم مسؤول التواصل *', 'Contact person *')}</label>
                      <input 
                        type="text" 
                        required
                        value={contactName} 
                        onChange={(e) => setContactName(e.target.value)}
                        maxLength={CONTACT_NAME_MAX}
                        autoComplete="name"
                        placeholder={tr(lang, 'الاسم الثلاثي', 'Full name')}
                        className="w-full px-4 py-2.5 bg-secondary-bg border border-border rounded-xl text-base sm:text-sm focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-primary-dark block mb-1">{tr(lang, 'رقم الجوال *', 'Mobile number *')}</label>
                      <input 
                        type="tel" 
                        required
                        value={contactPhone} 
                        onChange={(e) => setContactPhone(e.target.value)}
                        inputMode="tel"
                        autoComplete="tel-national"
                        maxLength={20}
                        placeholder="05xxxxxxxx"
                        dir="ltr"
                        className="w-full px-4 py-2.5 bg-secondary-bg border border-border rounded-xl text-base sm:text-sm focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <fieldset className="space-y-3 rounded-2xl border border-border p-4">
                    <legend className="px-1 text-xs font-bold text-primary-dark">{tr(lang, 'وثيقة النشاط *', 'Business document *')}</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {([
                        ['commercial_register', tr(lang, 'سجل تجاري', 'Commercial registration')],
                        ['freelance', tr(lang, 'وثيقة عمل حر', 'Freelance document')],
                        ['productive_family', tr(lang, 'شهادة أسر منتجة', 'Productive family certificate')],
                      ] as const).map(([value, label]) => (
                        <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${docType === value ? 'border-primary bg-light-blue-bg text-primary' : 'border-border text-primary-dark hover:border-primary/40'}`}>
                          <input type="radio" name="docType" value={value} checked={docType === value}
                            onChange={() => { setDocType(value); setDocFile(''); setTaxCertFile(''); }} className="accent-[#0868E9]" />
                          {label}
                        </label>
                      ))}
                    </div>
                    {docType && (
                      <DocumentField key={docType} name="exhibitorDoc" required
                        label={docType === 'commercial_register' ? tr(lang, 'السجل التجاري ساري', 'Valid commercial registration') : docType === 'freelance' ? tr(lang, 'وثيقة العمل الحر سارية', 'Valid freelance document') : tr(lang, 'شهادة الأسر المنتجة', 'Productive family certificate')}
                        onChange={setDocFile} />
                    )}
                    {docType === 'commercial_register' && (
                      <DocumentField key="tax" name="taxCert" label={tr(lang, 'الشهادة الضريبية (إن وجدت)', 'Tax certificate (if any)')} onChange={setTaxCertFile} />
                    )}
                    <p className="text-xs text-gray-500">{managed ? tr(lang, 'يراجع فريق بوث هب الوثيقة ليقبل طلبك.', 'The Booth Hub team checks the document to accept your request.') : tr(lang, 'تظهر الوثيقة للمنظم فقط ليراجع طلبك.', 'Only the organizer sees the document, to review your request.')}</p>
                  </fieldset>

                  {!managed && payDetails === 'loading' ? (
                    <p className="flex items-center gap-2 rounded-2xl border border-primary/10 bg-light-blue-bg/40 p-4 text-xs text-gray-500"><Loader2 size={14} className="animate-spin" />{tr(lang, 'نجهّز بيانات الدفع...', 'Loading payment details...')}</p>
                  ) : !depositFlow ? (
                    <div className="p-4 bg-light-blue-bg/60 rounded-2xl border border-primary/10 text-xs space-y-1.5 text-primary-dark">
                      <div className="flex justify-between font-bold">
                        <span>{tr(lang, 'قيمة البوث المستحقة:', 'Booth amount due:')}</span>
                        <span className="text-primary text-sm">{selectedBooth.price.toLocaleString('en-US')} {tr(lang, 'ريال سعودي', 'SAR')}</span>
                      </div>
                      <p className="text-gray-500">{managed ? tr(lang, 'بعد قبول فريق بوث هب تدفع العربون أو المبلغ كاملاً ليتأكد الحجز. لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً قبل المعرض.', 'Once the Booth Hub team accepts, pay the deposit or the full amount to confirm the booking. The booth is handed over only after full payment before the exhibition.') : tr(lang, 'يتأكد الحجز بعد موافقة المنظم، ويصلك إشعار بالقرار.', 'The booking is confirmed once the organizer approves it, and you’ll be notified of the decision.')}</p>
                    </div>
                  ) : (() => {
                    const details = payDetails as ExhibitionPaymentDetails;
                    const pct = details.depositPercent;
                    const deposit = Math.min(Math.round(selectedBooth.price * pct) / 100, selectedBooth.price);
                    const bank = details.bank!;
                    return (
                      <fieldset className="space-y-3 rounded-2xl border border-primary/15 bg-light-blue-bg/40 p-4 text-xs text-primary-dark">
                        <legend className="px-1 text-xs font-bold text-primary-dark">{tr(lang, 'العربون والتحويل *', 'Deposit and transfer *')}</legend>
                          <>
                            <div className="space-y-1.5">
                              <div className="flex justify-between gap-3 font-bold">
                                <span>{pct >= 100 ? tr(lang, 'المبلغ المطلوب الآن (كاملاً):', 'Due now (full amount):') : tr(lang, `العربون المطلوب الآن (${pct}%):`, `Deposit due now (${pct}%):`)}</span>
                                <span className="text-sm text-primary">{fmtSAR(lang, deposit)}</span>
                              </div>
                              <div className="flex justify-between gap-3 text-gray-500">
                                <span>{tr(lang, 'قيمة البوث كاملة:', 'Full booth price:')}</span>
                                <span>{fmtSAR(lang, selectedBooth.price)}</span>
                              </div>
                            </div>
                            <div className="rounded-xl border border-border bg-white px-3 py-2.5">
                              <p className="font-bold text-gray-500">{tr(lang, 'حوّل العربون لحساب الجهة المنظمة، واكتب رقم البوث في وصف التحويل', 'Transfer the deposit to the organizer’s account and put the booth number in the transfer description')}</p>
                              <p className="mt-1.5 text-sm text-foreground">{bank.bank_name} · {bank.account_name}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span dir="ltr" className="font-mono text-[13px] font-bold tracking-wide text-primary-dark">{bank.iban.replace(/(.{4})/g, '$1 ').trim()}</span>
                                <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(bank.iban); setIbanCopied(true); setTimeout(() => setIbanCopied(false), 2000); } catch { /* the IBAN is still on screen */ } }}
                                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-light-blue-bg">
                                  {ibanCopied ? <Check size={14} /> : <Copy size={14} />}{ibanCopied ? tr(lang, 'نُسخ', 'Copied') : tr(lang, 'نسخ الآيبان', 'Copy IBAN')}
                                </button>
                              </div>
                            </div>
                            <DocumentField key={`receipt-${selectedBooth.id}`} name="depositReceipt" required
                              label={pct >= 100 ? tr(lang, 'إيصال تحويل المبلغ', 'Transfer receipt') : tr(lang, 'إيصال تحويل العربون', 'Deposit transfer receipt')}
                              hint={tr(lang, 'PDF أو صورة، حتى 10 ميجابايت', 'PDF or image, up to 10 MB')}
                              onChange={setReceiptFile} />
                            <p className="leading-relaxed text-gray-500">
                              {tr(lang, 'يتأكد الحجز بعد ما يتحقق المنظم من وثيقتك ووصول العربون.', 'Your booking is confirmed once the organizer checks your document and the deposit.')}
                              {pct < 100 && ` ${tr(lang, `والباقي (${fmtSAR(lang, selectedBooth.price - deposit)}) قبل المعرض بأسبوع، وترفع إيصاله من لوحتك.`, `The rest (${fmtSAR(lang, selectedBooth.price - deposit)}) is due a week before the exhibition; upload its receipt from your dashboard.`)}`}
                              {` ${tr(lang, 'إذا ما قُبل الطلب يرجّع لك المنظم العربون.', 'If the request isn’t accepted, the organizer refunds the deposit.')}`}
                            </p>
                          </>
                      </fieldset>
                    );
                  })()}

                  <button 
                    type="submit"
                    disabled={bookingLoading || (!managed && payDetails === 'loading')}
                    className="w-full py-3.5 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                  >
                    {bookingLoading && <Loader2 size={16} className="animate-spin" />}
                    <span>{bookingLoading ? tr(lang, 'جاري إرسال الطلب...', 'Sending request...') : tr(lang, 'تأكيد إرسال طلب الحجز', 'Send booking request')}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}