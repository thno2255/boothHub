import { getLang } from '@/lib/lang-server'

export default async function Loading() {
  const lang = await getLang()
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label={lang === 'en' ? 'Loading' : 'جاري التحميل'}>
      <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#0868E9]/20 border-t-[#0868E9]" />
    </div>
  )
}
