'use client'

import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

export default function Loading() {
  const lang = useLang()
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label={tr(lang, 'جاري التحميل', 'Loading')}>
      <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#0868E9]/20 border-t-[#0868E9]" />
    </div>
  )
}
