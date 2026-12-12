import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 text-center" dir="rtl">
      <div className="max-w-md">
        <p className="text-6xl font-extrabold text-[#0868E9]">404</p>
        <h1 className="mt-4 text-xl font-extrabold text-[#102E70]">الصفحة غير موجودة</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">ربما يحتوي الرابط على خطأ، أو حُذف المعرض أو أُخفي.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/explore" className="inline-flex h-11 items-center rounded-xl bg-[#0868E9] px-5 text-sm font-bold text-white hover:bg-[#075ad0]">تصفّح المعارض</Link>
          <Link href="/" className="inline-flex h-11 items-center rounded-xl px-5 text-sm font-bold text-[#102E70] ring-1 ring-slate-200 hover:bg-white">الرئيسية</Link>
        </div>
      </div>
    </main>
  )
}
