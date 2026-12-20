'use client'

import { useState, useMemo, useTransition, useEffect } from 'react';
import { Exhibition, deleteExhibition, toggleExhibitionVisibility, getOrganizerExhibitions } from '@/app/actions/exhibitions';
import { BookingRecord, OrganizerBoothRecord, updateBookingStatus } from '@/app/actions/bookings';
import { tr } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';
import type { OrganizationProfile } from '@/lib/organization-profile';

export type TabType = 'overview' | 'exhibitions' | 'booths' | 'bookings' | 'exhibitors' | 'analytics' | 'ai' | 'notifications' | 'settings';

export interface OrganizerDashboardClientProps {
  initialExhibitions: Exhibition[];
  initialBookings: BookingRecord[];
  initialBooths: OrganizerBoothRecord[];
  profile: any;
  organizationReview?: { name: string; approval_status: string; review_note: string | null } | null;
  organizationProfile?: OrganizationProfile | null;
  notifications?: { id: string; title: string; message: string; type: string; is_read: boolean; created_at: string }[];
  initialTab?: string;
}

/** All state and actions of the organizer dashboard. The tabs read what they need from it. */
export function useOrganizerDashboard({
  initialExhibitions,
  initialBookings,
  initialBooths,
  profile,
  organizationReview,
  organizationProfile = null,
  notifications = [],
  initialTab,
}: OrganizerDashboardClientProps) {
  // Exhibitions need a complete organization profile (phone and bank account) first
  const profileComplete = organizationProfile?.complete === true;
  const lang = useLang();
  const L = (ar: string, en: string) => tr(lang, ar, en);
  const unreadCount = notifications.filter(n => !n.is_read).length;
  // Navigation State
  const [mounted, setMounted] = useState(false);
  // The open tab lives in the address (?tab=…), so refresh, back and links from emails keep it
  const TABS: TabType[] = ['overview', 'exhibitions', 'booths', 'bookings', 'exhibitors', 'analytics', 'ai', 'notifications', 'settings'];
  const [activeTab, setActiveTabState] = useState<TabType>(
    initialTab && TABS.includes(initialTab as TabType) ? (initialTab as TabType) : 'overview'
  );
  const setActiveTab = (t: TabType) => {
    setActiveTabState(t);
    const url = new URL(window.location.href);
    if (t === 'overview') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    url.hash = '';
    window.history.replaceState(null, '', url.toString());
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Data State
  const [exhibitions, setExhibitions] = useState<Exhibition[]>(initialExhibitions);
  const [bookings, setBookings] = useState<BookingRecord[]>(initialBookings);
  const [booths, setBooths] = useState<OrganizerBoothRecord[]>(initialBooths);

  // Selected Booking Drawer State
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Bookings Filter State
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'all' | 'pending' | 'confirmed' | 'rejected' | 'cancelled'>('all');
  const [bookingExhFilter, setBookingExhFilter] = useState<string>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingSort, setBookingSort] = useState<'newest' | 'oldest' | 'price_high' | 'price_low'>('newest');

  // Booths Filter State
  const [boothStatusFilter, setBoothStatusFilter] = useState<'all' | 'available' | 'pending' | 'booked' | 'unavailable'>('all');
  const [boothExhFilter, setBoothExhFilter] = useState<string>('all');
  const [boothSearch, setBoothSearch] = useState('');

  // Exhibitors Search State
  const [exhibitorSearch, setExhibitorSearch] = useState('');

  // Exhibition Management State (Safe Delete, Hide/Show, Edit, Dropdown)
  const [openMenuExhId, setOpenMenuExhId] = useState<string | null>(null);
  const [editingExhibition, setEditingExhibition] = useState<Exhibition | null>(null);
  const [hidingExhibition, setHidingExhibition] = useState<Exhibition | null>(null);
  const [deleteExhibitionModal, setDeleteExhibitionModal] = useState<Exhibition | null>(null);
  const [deleteConfirmTitleInput, setDeleteConfirmTitleInput] = useState('');
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [exhibitionFilterTab, setExhibitionFilterTab] = useState<'all' | 'published' | 'hidden'>('all');
  const [isExhibitionActionLoading, setIsExhibitionActionLoading] = useState(false);

  // Transitions
  const [isPending, startTransition] = useTransition();

  // Metrics Calculations
  const activeExhibitionsCount = exhibitions.filter(e => e.status === 'published').length;
  const hiddenExhibitionsCount = exhibitions.filter(e => e.status === 'hidden' || e.status === 'draft').length;
  const totalBoothsCount = booths.length > 0 
    ? booths.length 
    : exhibitions.reduce((acc, curr) => acc + (curr.total_booths || 0), 0);
  
  const confirmedBoothsCount = booths.filter(b => b.status === 'booked').length;
  const pendingBookingsCount = bookings.filter(b => b.status === 'pending').length;
  const confirmedBookingsCount = bookings.filter(b => b.status === 'confirmed').length;

  const occupancyRate = totalBoothsCount > 0 
    ? Math.round((confirmedBoothsCount / totalBoothsCount) * 100) 
    : 0;

  // Revenue strictly from confirmed bookings
  const confirmedRevenue = bookings
    .filter(b => b.status === 'confirmed')
    .reduce((acc, b) => acc + b.total_amount, 0);

  // Exhibition action handlers
  const handleToggleHide = async (ex: Exhibition) => {
    setIsExhibitionActionLoading(true);
    const newStatus = ex.status === 'published' ? 'hidden' : 'published';
    const res = await toggleExhibitionVisibility(ex.id, newStatus);
    setIsExhibitionActionLoading(false);
    setHidingExhibition(null);
    setOpenMenuExhId(null);
    if (!res.success) {
      setActionMessage({ text: res.error || L('فشل تحديث حالة المعرض', 'Could not update the exhibition status'), type: 'error' });
    } else {
      setExhibitions(prev => prev.map(item => item.id === ex.id ? { ...item, status: newStatus } : item));
      setActionMessage({
        text: newStatus === 'hidden' ? L(`تم إخفاء المعرض "${ex.title}" بنجاح`, `“${ex.title}” is now hidden`) : L(`تم نشر المعرض "${ex.title}" بنجاح`, `“${ex.title}” is now published`),
        type: 'success'
      });
    }
  };

  const handleDeleteRequest = (ex: Exhibition) => {
    setOpenMenuExhId(null);
    setDeleteModalError(null);
    setDeleteConfirmTitleInput('');
    setDeleteExhibitionModal(ex);
  };

  const handleConfirmDelete = async () => {
    if (!deleteExhibitionModal) return;
    if (deleteConfirmTitleInput.trim() !== (deleteExhibitionModal.title || '').trim()) return;

    const targetEx = deleteExhibitionModal;
    setDeleteModalError(null);
    setIsExhibitionActionLoading(true);
    const res = await deleteExhibition(targetEx.id);
    setIsExhibitionActionLoading(false);

    if (!res.success) {
      setDeleteModalError(res.error || L('فشل حذف المعرض من قاعدة البيانات', 'Could not delete the exhibition'));
      setActionMessage({ text: res.error || L('فشل حذف المعرض', 'Could not delete the exhibition'), type: 'error' });
    } else {
      const deletedTitle = targetEx.title;
      // Optimistic instant state update across exhibitions, booths, and bookings
      setExhibitions(prev => prev.filter(e => e.id !== targetEx.id));
      setBooths(prev => prev.filter(b => b.exhibition_id !== targetEx.id));
      // The bookings stay on record as cancelled
      setBookings(prev => prev.map(b => b.exhibition_id === targetEx.id && (b.status === 'pending' || b.status === 'confirmed') ? { ...b, status: 'cancelled' } : b));
      setDeleteExhibitionModal(null);
      setDeleteModalError(null);
      setActionMessage({ text: L(`أُلغي المعرض «${deletedTitle}» وحجوزاته النشطة`, `“${deletedTitle}” and its active bookings were cancelled`), type: 'success' });
    }
  };

  const handleRefreshExhibitions = async () => {
    const updated = await getOrganizerExhibitions();
    if (updated) {
      setExhibitions(updated);
    }
  };

  const displayedExhibitions = useMemo(() => {
    if (exhibitionFilterTab === 'published') {
      return exhibitions.filter(e => e.status === 'published');
    }
    if (exhibitionFilterTab === 'hidden') {
      return exhibitions.filter(e => e.status === 'hidden' || e.status === 'draft');
    }
    return exhibitions;
  }, [exhibitions, exhibitionFilterTab]);

  // Potential pipeline from pending bookings
  const pendingRevenue = bookings
    .filter(b => b.status === 'pending')
    .reduce((acc, b) => acc + b.total_amount, 0);

  // Action: Accept / Confirm Booking
  // A receipt the organizer accepted or rejected in the booking details: keep the list and drawer in step
  const handlePaymentReviewed = (bookingId: string, payment: { amount: number }, approved: boolean, stage?: string) => {
    const apply = (b: BookingRecord): BookingRecord => {
      if (b.id !== bookingId) return b;
      if (!approved) return b;
      const paid = (b.amount_paid || 0) + payment.amount;
      const next = (stage || (paid >= b.total_amount ? 'paid_in_full' : b.payment_stage)) as BookingRecord['payment_stage'];
      return { ...b, amount_paid: paid, payment_stage: next };
    };
    setBookings(prev => prev.map(apply));
    setSelectedBooking(prev => (prev ? apply(prev) : prev));
  };

  const handleUpdateStatus = async (bookingId: string, status: 'confirmed' | 'rejected' | 'cancelled') => {
    // A rejection reason is optional; cancelling an accepted booking needs one. Both reach the exhibitor.
    let note: string | undefined;
    if (status === 'rejected') {
      const r = window.prompt(L('سبب عدم القبول (اختياري، يصل إلى العارض):', 'Reason for rejecting (optional, sent to the exhibitor):'), '');
      if (r === null) return;
      note = r.trim() || undefined;
    }
    // A request with a deposit: accepting it confirms the money arrived (the receipt is verified with it)
    const target = bookings.find(b => b.id === bookingId);
    if (status === 'confirmed' && target && !target.managed_by_platform && target.payment_stage === 'awaiting_deposit') {
      const amount = (target.deposit_amount ?? 0).toLocaleString('en-US');
      if (!window.confirm(L(`قبول الطلب يعني إن العربون (${amount} ريال) وصل حسابك وراجعت الوثيقة. تأكيد؟`, `Accepting means the ${amount} SAR deposit reached your account and you checked the document. Confirm?`))) return;
    }
    if (status === 'cancelled') {
      const r = window.prompt(L('سبب إلغاء الحجز المؤكد (مطلوب، يصل إلى العارض):', 'Reason for cancelling this confirmed booking (required, sent to the exhibitor):'), '');
      if (r === null) return;
      if (!r.trim()) { setActionMessage({ text: L('اكتب سبب الإلغاء.', 'Write the reason for cancelling.'), type: 'error' }); return; }
      note = r.trim();
    }
    setActionLoading(bookingId);
    setActionMessage(null);

    try {
      const res = await updateBookingStatus(bookingId, status, note);
      if (res.success) {
        // Update local state smoothly
        setBookings(prev => prev.map(b => {
          if (b.id !== bookingId) return b;
          // Accepting a request with a deposit also records the deposit as paid
          if (status === 'confirmed' && b.payment_stage === 'awaiting_deposit') {
            const paid = b.deposit_amount ?? 0;
            return { ...b, status, amount_paid: paid, payment_stage: paid >= b.total_amount ? 'paid_in_full' : 'deposit_paid' };
          }
          return { ...b, status };
        }));
        
        // Update booth state if confirming or rejecting
        setBooths(prev => prev.map(booth => {
          if (booth.booking?.id === bookingId) {
            return {
              ...booth,
              status: status === 'confirmed' ? 'booked' : 'available',
              booking: status === 'confirmed' ? { ...booth.booking, status: 'confirmed' } : undefined
            };
          }
          return booth;
        }));

        if (selectedBooking && selectedBooking.id === bookingId) {
          setSelectedBooking(prev => {
            if (!prev) return null;
            if (status === 'confirmed' && prev.payment_stage === 'awaiting_deposit') {
              const paid = prev.deposit_amount ?? 0;
              return { ...prev, status, amount_paid: paid, payment_stage: paid >= prev.total_amount ? 'paid_in_full' : 'deposit_paid' };
            }
            return { ...prev, status };
          });
        }

        setActionMessage({
          text: status === 'confirmed' ? L('تم تأكيد طلب الحجز بنجاح وحجز البوث', 'Booking confirmed and the booth is now booked') : status === 'cancelled' ? L('أُلغي الحجز ووصل السبب إلى العارض، والبوث متاح من جديد', 'Booking cancelled. The exhibitor has the reason and the booth is available again') : L('تم رفض طلب الحجز', 'Booking request rejected'),
          type: 'success'
        });
      } else {
        setActionMessage({
          text: res.error || L('حدث خطأ أثناء تحديث حالة الحجز', 'Something went wrong while updating the booking'),
          type: 'error'
        });
      }
    } catch (e: any) {
      setActionMessage({ text: e.message || L('فشل الاتصال بالخادم', 'Could not reach the server'), type: 'error' });
    } finally {
      setActionLoading(null);
    }
  };

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    return bookings.filter(b => {
      // Status filter
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      // Exhibition filter
      if (bookingExhFilter !== 'all' && b.exhibition_id !== bookingExhFilter) return false;
      // Search query
      if (bookingSearch.trim()) {
        const q = bookingSearch.toLowerCase();
        const matches = 
          b.booking_reference.toLowerCase().includes(q) ||
          b.contact_name.toLowerCase().includes(q) ||
          (b.organization_name && b.organization_name.toLowerCase().includes(q)) ||
          (b.exhibition_title && b.exhibition_title.toLowerCase().includes(q)) ||
          (b.booth_number && b.booth_number.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    }).sort((a, b) => {
      if (bookingSort === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (bookingSort === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (bookingSort === 'price_high') return b.total_amount - a.total_amount;
      if (bookingSort === 'price_low') return a.total_amount - b.total_amount;
      return 0;
    });
  }, [bookings, bookingStatusFilter, bookingExhFilter, bookingSearch, bookingSort]);

  // Filtered Booths
  const filteredBooths = useMemo(() => {
    return booths.filter(b => {
      if (boothStatusFilter !== 'all' && b.status !== boothStatusFilter) return false;
      if (boothExhFilter !== 'all' && b.exhibition_id !== boothExhFilter) return false;
      if (boothSearch.trim()) {
        const q = boothSearch.toLowerCase();
        const matches = 
          b.booth_number.toLowerCase().includes(q) ||
          b.exhibition_title.toLowerCase().includes(q) ||
          (b.booking?.contact_name && b.booking.contact_name.toLowerCase().includes(q)) ||
          (b.booking?.organization_name && b.booking.organization_name.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [booths, boothStatusFilter, boothExhFilter, boothSearch]);

  // Extracted Exhibitors List
  const exhibitorsList = useMemo(() => {
    const map = new Map<string, {
      name: string;
      orgName: string;
      phone: string;
      email?: string;
      bookingsCount: number;
      confirmedCount: number;
      totalSpent: number;
      exhibitions: Set<string>;
      lastBookingDate: string;
    }>();

    bookings.forEach(b => {
      const key = (b.contact_phone || b.contact_name).trim().toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: b.contact_name,
          orgName: b.organization_name || tr(lang, 'عارض فردي', 'Individual exhibitor'),
          phone: b.contact_phone,
          email: b.contact_email,
          bookingsCount: 1,
          confirmedCount: b.status === 'confirmed' ? 1 : 0,
          totalSpent: b.status === 'confirmed' ? b.total_amount : 0,
          exhibitions: new Set([b.exhibition_title || tr(lang, 'معرض', 'Exhibition')]),
          lastBookingDate: b.created_at
        });
      } else {
        existing.bookingsCount += 1;
        if (b.status === 'confirmed') {
          existing.confirmedCount += 1;
          existing.totalSpent += b.total_amount;
        }
        if (b.exhibition_title) existing.exhibitions.add(b.exhibition_title);
        if (new Date(b.created_at) > new Date(existing.lastBookingDate)) {
          existing.lastBookingDate = b.created_at;
        }
      }
    });

    return Array.from(map.values()).filter(ex => {
      if (!exhibitorSearch.trim()) return true;
      const q = exhibitorSearch.toLowerCase();
      return ex.name.toLowerCase().includes(q) || ex.orgName.toLowerCase().includes(q) || ex.phone.includes(q);
    });
  }, [bookings, exhibitorSearch, lang]);

  return {
    organizationProfile,
    profileComplete,
    initialExhibitions,
    initialBookings,
    initialBooths,
    profile,
    organizationReview,
    notifications,
    initialTab,
    lang,
    L,
    unreadCount,
    mounted,
    setMounted,
    TABS,
    activeTab,
    setActiveTabState,
    setActiveTab,
    mobileMenuOpen,
    setMobileMenuOpen,
    exhibitions,
    setExhibitions,
    bookings,
    setBookings,
    booths,
    setBooths,
    selectedBooking,
    setSelectedBooking,
    actionLoading,
    setActionLoading,
    actionMessage,
    setActionMessage,
    bookingStatusFilter,
    setBookingStatusFilter,
    bookingExhFilter,
    setBookingExhFilter,
    bookingSearch,
    setBookingSearch,
    bookingSort,
    setBookingSort,
    boothStatusFilter,
    setBoothStatusFilter,
    boothExhFilter,
    setBoothExhFilter,
    boothSearch,
    setBoothSearch,
    exhibitorSearch,
    setExhibitorSearch,
    openMenuExhId,
    setOpenMenuExhId,
    editingExhibition,
    setEditingExhibition,
    hidingExhibition,
    setHidingExhibition,
    deleteExhibitionModal,
    setDeleteExhibitionModal,
    deleteConfirmTitleInput,
    setDeleteConfirmTitleInput,
    deleteModalError,
    setDeleteModalError,
    exhibitionFilterTab,
    setExhibitionFilterTab,
    isExhibitionActionLoading,
    setIsExhibitionActionLoading,
    isPending,
    startTransition,
    activeExhibitionsCount,
    hiddenExhibitionsCount,
    totalBoothsCount,
    confirmedBoothsCount,
    pendingBookingsCount,
    confirmedBookingsCount,
    occupancyRate,
    confirmedRevenue,
    handleToggleHide,
    handleDeleteRequest,
    handleConfirmDelete,
    handleRefreshExhibitions,
    displayedExhibitions,
    pendingRevenue,
    handleUpdateStatus,
    handlePaymentReviewed,
    filteredBookings,
    filteredBooths,
    exhibitorsList,
  };
}

export type DashboardCtx = ReturnType<typeof useOrganizerDashboard>;
