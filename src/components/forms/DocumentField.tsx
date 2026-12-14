'use client'

import { useRef, useState } from 'react'
import { CheckCircle2, FileUp, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

const MAX_BYTES = 10 * 1024 * 1024
const ACCEPT = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

/**
 * Uploads a document to the private «documents» bucket as soon as it is picked,
 * then keeps the stored path in a hidden input so the parent form submits it.
 */
export default function DocumentField({ name, label, hint, required, onChange }: {
  name: string
  label: string
  hint?: string
  required?: boolean
  onChange?: (path: string) => void
}) {
  const lang = useLang()
  const inputRef = useRef<HTMLInputElement>(null)
  const [path, setPath] = useState('')
  const [fileName, setFileName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!ACCEPT.includes(file.type)) return setError(tr(lang, 'ارفع ملف PDF أو صورة (JPG أو PNG).', 'Upload a PDF or an image (JPG or PNG).'))
    if (file.size > MAX_BYTES) return setError(tr(lang, 'حجم الملف أكبر من 10 ميجابايت.', 'The file is larger than 10 MB.'))

    setUploading(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error(tr(lang, 'سجّل دخولك أولاً', 'Please sign in first'))
      const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '')
      const stored = `${user.id}/${name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { error: upErr } = await supabase.storage.from('documents').upload(stored, file, { upsert: false })
      if (upErr) throw upErr
      setPath(stored)
      setFileName(file.name)
      onChange?.(stored)
    } catch (e) {
      setError(e instanceof Error ? e.message : tr(lang, 'تعذّر رفع الملف', 'Couldn’t upload the file'))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div>
      <span className="mb-1 block text-xs font-bold text-[#102E70]">{label}{required && ' *'}</span>
      <input type="hidden" name={name} value={path} />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm transition ${
          path ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-dashed border-slate-300 bg-slate-50 text-slate-600 hover:border-[#0868E9]'
        }`}
      >
        {uploading ? <Loader2 size={16} className="shrink-0 animate-spin" /> : path ? <CheckCircle2 size={16} className="shrink-0" /> : <FileUp size={16} className="shrink-0" />}
        <span className="min-w-0 flex-1 truncate">{uploading ? tr(lang, 'جاري الرفع...', 'Uploading...') : path ? fileName : tr(lang, 'اختر ملف PDF أو صورة', 'Choose a PDF or an image')}</span>
        {path && !uploading && <span className="shrink-0 text-xs font-semibold text-[#0868E9]">{tr(lang, 'تغيير', 'Change')}</span>}
      </button>
      <input ref={inputRef} type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden"
        onChange={e => pick(e.target.files?.[0])} />
      {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
