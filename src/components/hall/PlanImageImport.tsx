'use client'

/**
 * Upload a hall plan image and let the system read its booths (numbers, sizes, prices) without AI:
 * it finds the booth boxes in the drawing and reads the text in each with an open-source text
 * reader that runs in the browser. The organizer reviews the result before anything is used.
 */
import { useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileImage, Loader2, ScanSearch, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'
import { toImportedBooths, type ImportedBooth } from '@/lib/plan-reader/to-booths'

export type { ImportedBooth }

export type PlanImportResult = {
  imageUrl: string
  booths: ImportedBooth[]
  /** Hall size in metres (only when building a hall plan) */
  hall?: { width_m: number; height_m: number }
}

type Row = ImportedBooth & { include: boolean }

async function cropToBlob(file: File, box: { x: number; y: number; w: number; h: number }): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('IMAGE_LOAD')); img.src = url })
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(box.w))
    c.height = Math.max(1, Math.round(box.h))
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height)
    return await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('CROP'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function PlanImageImport({
  exhibitionId,
  target,
  onDone,
  onClose,
}: {
  exhibitionId: string
  /** 'list': booths for the booth list (the image is shown to customers); 'floorplan': build the hall plan */
  target: 'list' | 'floorplan'
  onDone: (result: PlanImportResult) => void
  onClose: () => void
}) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [hallWidth, setHallWidth] = useState<string>(target === 'floorplan' ? '40' : '')
  const [defaultPrice, setDefaultPrice] = useState<string>('5000')
  const [step, setStep] = useState<'pick' | 'reading' | 'review' | 'saving'>('pick')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [summary, setSummary] = useState<{ boxes: number; method: 'boxes' | 'lines' } | null>(null)
  const [hall, setHall] = useState<{ width_m: number; height_m: number } | null>(null)
  const [crop, setCrop] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  const pick = (f?: File) => {
    setError(null)
    if (!f) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
      setError(L('ارفع المخطط كصورة (PNG أو JPG). إذا كان PDF صدّره صورة أول.', 'Upload the plan as an image (PNG or JPG). If it’s a PDF, export it as an image first.'))
      return
    }
    if (f.size > 10 * 1024 * 1024) { setError(L('الصورة أكبر من 10 ميجابايت.', 'The image is larger than 10 MB.')); return }
    setFile(f)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(f))
  }

  const read = async () => {
    if (!file) return
    const widthM = Number(hallWidth)
    if (target === 'floorplan' && !(widthM >= 5 && widthM <= 1000)) {
      setError(L('اكتب عرض القاعة الحقيقي بالمتر (من الجدار للجدار).', 'Enter the hall’s real width in metres (wall to wall).'))
      return
    }
    setError(null)
    setStep('reading')
    setProgress(0)
    try {
      const { readPlanInBrowser } = await import('@/lib/plan-reader/browser')
      const res = await readPlanInBrowser(file, { hallWidthM: widthM > 0 ? widthM : undefined, onProgress: setProgress })
      const built = toImportedBooths(res, { target, hallWidthM: widthM, defaultPrice: Number(defaultPrice) || 0 })
      const out: Row[] = built.booths.map(b => ({ ...b, include: true }))
      setRows(out)
      setSummary({ boxes: res.boxesFound, method: res.method })
      if (built.hall && res.hallBounds) {
        setHall(built.hall)
        // Bounds are in the resized image: back to the original image's pixels for the crop
        const bnd = res.hallBounds
        setCrop({ x: bnd.x / res.scale, y: bnd.y / res.scale, w: bnd.w / res.scale, h: bnd.h / res.scale })
      }
      setStep('review')
    } catch (e) {
      console.error('plan read failed', e)
      setError(L('تعذّرت قراءة الصورة. جرّب صورة أوضح أو أضف البوثات يدوياً.', 'Couldn’t read the image. Try a clearer image or add the booths by hand.'))
      setStep('pick')
    }
  }

  const finish = async () => {
    if (!file) return
    const chosen = rows.filter(r => r.include && r.booth_number.trim())
    const numbers = chosen.map(r => r.booth_number.trim().toUpperCase())
    const dup = numbers.find((n, i) => numbers.indexOf(n) !== i)
    if (dup) { setError(L(`رقم البوث ${dup} مكرر. عدّله أو ألغِ أحدهما.`, `Booth number ${dup} appears twice. Change it or untick one.`)); return }
    if (chosen.some(r => !(r.size_sqm > 0) || r.price < 0)) { setError(L('كل بوث يحتاج مساحة أكبر من صفر وسعر غير سالب.', 'Each booth needs an area above zero and a price that isn’t negative.')); return }
    setError(null)
    setStep('saving')
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error(L('سجّل دخولك أولاً', 'Please sign in first'))
      // For a hall plan, keep only the hall itself so the image lines up with the walls
      const blob: Blob = target === 'floorplan' && crop ? await cropToBlob(file, crop) : file
      const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpeg'
      const path = `${user.id}/${exhibitionId}-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('hall-plans').upload(path, blob, { contentType: blob.type })
      if (upErr) throw upErr
      const imageUrl = supabase.storage.from('hall-plans').getPublicUrl(path).data.publicUrl
      onDone({
        imageUrl,
        booths: chosen.map(r => ({ booth_number: r.booth_number.trim(), size_sqm: r.size_sqm, price: r.price, width_m: r.width_m, height_m: r.height_m, x: r.x, y: r.y, guessed: r.guessed })),
        hall: target === 'floorplan' && hall ? hall : undefined,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : L('تعذّر رفع الصورة', 'Couldn’t upload the image'))
      setStep('review')
    }
  }

  const update = (i: number, patch: Partial<Row>) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch, guessed: patch.booth_number !== undefined ? false : r.guessed } : r)))
  const guessedCount = rows.filter(r => r.include && r.guessed).length
  const input = 'w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs focus:border-[#0868E9] focus:outline-none'

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-3" role="dialog" aria-modal="true">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ScanSearch size={18} className="text-[#0868E9]" />
            <h2 className="text-sm font-bold text-[#102E70]">
              {target === 'floorplan' ? L('بناء المخطط من صورة', 'Build the hall plan from an image') : L('قراءة البوثات من صورة المخطط', 'Read booths from a plan image')}
            </h2>
          </div>
          <button type="button" onClick={onClose} disabled={step === 'saving'} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label={L('إغلاق', 'Close')}><X size={18} /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm">
          {error && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"><AlertTriangle size={16} className="shrink-0" />{error}</div>
          )}

          {step === 'pick' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                {target === 'floorplan'
                  ? L('ارفع صورة مخطط القاعة، ويرسم النظام البوثات في أماكنها بمقاساتها، وتظهر للعميل تفاعلية وثلاثية الأبعاد. تراجع النتيجة قبل الحفظ.', 'Upload the hall plan image and the system places the booths where they are, at their size, ready to show customers in an interactive and 3D view. You review the result before saving.')
                  : L('ارفع صورة المخطط، ويقرأ النظام أرقام البوثات ومساحاتها وأسعارها إن كانت مكتوبة، ويعبّي القائمة. الصورة نفسها تظهر للعميل فوق القائمة.', 'Upload the plan image and the system reads the booth numbers, sizes and prices (when written) into the list. Customers see the image above the list.')}
              </p>
              <button type="button" onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-slate-600 hover:border-[#0868E9] hover:bg-blue-50/40">
                {preview
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={preview} alt="" className="max-h-56 rounded-lg object-contain" />
                  : <FileImage size={32} className="text-slate-400" />}
                <span className="text-xs font-bold">{file ? L('تغيير الصورة', 'Change image') : L('اختر صورة المخطط (PNG أو JPG)', 'Choose the plan image (PNG or JPG)')}</span>
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => pick(e.target.files?.[0])} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-bold text-[#102E70]">
                  {target === 'floorplan' ? L('عرض القاعة الحقيقي (متر) *', 'Real hall width (m) *') : L('عرض القاعة (متر) — اختياري', 'Hall width (m) — optional')}
                  <input type="number" min={0} step="0.5" value={hallWidth} onChange={e => setHallWidth(e.target.value)} className={input} dir="ltr" />
                  <span className="font-normal text-slate-500">{L('من الجدار للجدار في الصورة. منه يحسب النظام مقاسات البوثات غير المكتوبة.', 'Wall to wall in the image. Used to work out booth sizes that aren’t written.')}</span>
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-[#102E70]">
                  {L('سعر افتراضي (ريال)', 'Default price (SAR)')}
                  <input type="number" min={0} step="50" value={defaultPrice} onChange={e => setDefaultPrice(e.target.value)} className={input} dir="ltr" />
                  <span className="font-normal text-slate-500">{L('للبوثات اللي سعرها غير مكتوب في المخطط.', 'For booths whose price isn’t written on the plan.')}</span>
                </label>
              </div>
              <p className="rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800">
                {L('أفضل نتيجة: مخطط مصدَّر من برنامج تصميم بخطوط واضحة، ورقم كل بوث مكتوب داخله بالإنجليزي (A1، B12، 105). الصور الملتقطة بالجوال أو المائلة تقل دقتها.', 'Best results: a plan exported from design software with clear lines, and each booth’s number written inside it (A1, B12, 105). Phone photos or tilted images read less accurately.')}
              </p>
            </div>
          )}

          {step === 'reading' && (
            <div className="flex flex-col items-center gap-3 py-10">
              <Loader2 size={30} className="animate-spin text-[#0868E9]" />
              <p className="text-xs font-bold text-slate-700">{L('يقرأ النظام المخطط…', 'Reading the plan…')}</p>
              <div className="h-2 w-64 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-[#0868E9] transition-all" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              <p className="text-[11px] text-slate-500">{L('القراءة تتم في جهازك، أول مرة قد تأخذ دقيقة.', 'Reading happens on your device; the first time can take a minute.')}</p>
            </div>
          )}

          {(step === 'review' || step === 'saving') && (
            <div className="space-y-3">
              {rows.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">
                  {L('ما قدر النظام يقرأ بوثات من هذي الصورة. تأكد إن رقم كل بوث مكتوب داخله وإن الخطوط واضحة، أو أضف البوثات يدوياً.', 'The system couldn’t read booths from this image. Make sure each booth’s number is written inside it and the lines are clear, or add the booths by hand.')}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 font-bold text-green-700"><CheckCircle2 size={13} />{L(`قرأ ${rows.length} بوث`, `Read ${rows.length} booths`)}</span>
                    {summary?.method === 'boxes' && <span className="text-slate-500">{L(`من ${summary.boxes} مربع في الرسم`, `from ${summary.boxes} boxes in the drawing`)}</span>}
                    {hall && <span className="text-slate-500">{L(`القاعة ${hall.width_m}×${hall.height_m} م`, `Hall ${hall.width_m}×${hall.height_m} m`)}</span>}
                  </div>
                  {guessedCount > 0 && (
                    <p className="rounded-xl bg-amber-50 p-2.5 text-[11px] text-amber-800">{L(`${guessedCount} بوث رقمه غير واضح في الصورة، فاستنتجه النظام من ترتيب الصف. راجع المظلّل بالأصفر.`, `${guessedCount} booth numbers weren’t clear in the image, so the system worked them out from the row order. Check the ones in yellow.`)}</p>
                  )}
                  {target === 'list' && summary?.method === 'boxes' && !Number(hallWidth) && (
                    <p className="text-[11px] text-slate-500">{L('المساحات غير المكتوبة في المخطط وُضعت 9 م². اكتب عرض القاعة قبل القراءة ليحسبها النظام من الرسم، أو عدّلها هنا.', 'Areas not written on the plan were set to 9 m². Enter the hall width before reading to work them out from the drawing, or edit them here.')}</p>
                  )}
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-[11px] text-slate-500">
                        <tr>
                          <th className="w-10 p-2"></th>
                          <th className="p-2 text-start">{L('رقم البوث', 'Booth')}</th>
                          <th className="p-2 text-start">{L('المساحة م²', 'Area m²')}</th>
                          {target === 'floorplan' && <th className="p-2 text-start">{L('المقاس م', 'Size m')}</th>}
                          <th className="p-2 text-start">{L('السعر (ريال)', 'Price (SAR)')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i} className={`border-t border-slate-100 ${r.guessed ? 'bg-amber-50' : ''} ${r.include ? '' : 'opacity-40'}`}>
                            <td className="p-2 text-center"><input type="checkbox" checked={r.include} onChange={e => update(i, { include: e.target.checked })} aria-label={L('تضمين', 'Include')} /></td>
                            <td className="p-2"><input value={r.booth_number} onChange={e => update(i, { booth_number: e.target.value })} className={`${input} font-mono`} dir="ltr" /></td>
                            <td className="p-2"><input type="number" min={0} step="0.5" value={r.size_sqm} onChange={e => update(i, { size_sqm: Number(e.target.value) })} className={input} dir="ltr" /></td>
                            {target === 'floorplan' && <td className="p-2 font-mono text-slate-600" dir="ltr">{r.width_m}×{r.height_m}</td>}
                            <td className="p-2"><input type="number" min={0} step="50" value={r.price} onChange={e => update(i, { price: Number(e.target.value) })} className={input} dir="ltr" /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
          {step === 'review' ? (
            <button type="button" onClick={() => { setStep('pick'); setRows([]) }} className="text-xs font-bold text-slate-600 hover:text-[#0868E9]">{L('صورة أخرى', 'Another image')}</button>
          ) : <span />}
          {step === 'pick' && (
            <button type="button" onClick={read} disabled={!file}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0868E9] px-4 py-2 text-xs font-bold text-white disabled:opacity-40">
              <ScanSearch size={15} />{L('اقرأ المخطط', 'Read the plan')}
            </button>
          )}
          {(step === 'review' || step === 'saving') && rows.length > 0 && (
            <button type="button" onClick={finish} disabled={step === 'saving' || !rows.some(r => r.include)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0868E9] px-4 py-2 text-xs font-bold text-white disabled:opacity-40">
              {step === 'saving' ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              {target === 'floorplan' ? L('ارسم المخطط', 'Build the plan') : L('أضف للقائمة', 'Add to the list')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
