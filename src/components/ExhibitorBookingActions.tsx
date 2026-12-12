'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { cancelMyBooking } from '@/app/actions/bookings'

export default function CancelBookingButton({ bookingId, reference }: { bookingId: string; reference: string }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)}
        className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-bold text-red-600 ring-1 ring-red-200 hover:bg-red-50">
        إلغاء الطلب
      </button>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-600">هل تريد إلغاء الطلب {reference}؟</span>
      <button type="button" disabled={pending}
        onClick={() => startTransition(async () => {
          const res = await cancelMyBooking(bookingId)
          if (res.success) router.refresh()
          else setError(res.error || 'تعذّر الإلغاء')
        })}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3 text-sm font-bold text-white disabled:opacity-60">
        {pending && <Loader2 size={14} className="animate-spin" />}
        نعم، ألغِه
      </button>
      <button type="button" disabled={pending} onClick={() => setConfirming(false)}
        className="h-10 rounded-xl px-3 text-sm font-bold text-slate-600 ring-1 ring-slate-200">تراجع</button>
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </div>
  )
}
