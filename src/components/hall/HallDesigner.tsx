'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Box, Copy, DoorOpen, Grid3x3, ImageUp, Loader2, Lock, MousePointer2, Redo2, Save, ScanSearch, Square, Trash2, Undo2, Wand2, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { saveExhibitionFloorplan, type BoothInput, type HallDimensions } from '@/app/actions/floorplan'
import {
  SERVICE_INFO, defaultEntranceName, newId, normalizeLayout, serviceLabel, sideLabel,
  type Aisle, type HallLayout, type Opening, type Service, type ServiceType, type Side, type Wall,
} from '@/lib/hall-layout'
import { dirOf, tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'
import dynamic from 'next/dynamic'
import type { PlanImportResult } from '@/components/hall/PlanImageImport'

// The plan reader (and its text-reading engine) loads only when the organizer opens it
const PlanImageImport = dynamic(() => import('@/components/hall/PlanImageImport'), { ssr: false })

type Sel = { kind: 'booth' | 'aisle' | 'service' | 'opening'; id: string } | null
type Tool = 'select' | 'booth' | 'aisle' | 'opening' | `service:${ServiceType}`
type Snapshot = { hall: HallDimensions; booths: BoothInput[]; layout: HallLayout }

const SNAP = 0.5
const snap = (v: number) => Math.round(v / SNAP) * SNAP
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const boothKey = (b: BoothInput, i: number) => b.id || `new-${i}`

const STATUS_FILL: Record<string, string> = { confirmed: '#CBD5E1', pending: '#FDE68A' }

export default function HallDesigner({
  exhibitionId, initialHall, initialBooths, initialLayout, initialBackground, bookingStatusMap = {}, onPreview3d, onSaved, onCancel, onDirtyChange,
}: {
  exhibitionId: string
  initialHall: HallDimensions
  initialBooths: BoothInput[]
  initialLayout: HallLayout
  initialBackground: { url: string | null; opacity: number }
  bookingStatusMap?: Record<string, 'pending' | 'confirmed'>
  onPreview3d?: () => void
  /** Called after a successful save instead of reloading the page (create wizard) */
  onSaved?: () => void
  /** Told whenever the plan gains or loses unsaved changes */
  onDirtyChange?: (dirty: boolean) => void
  onCancel?: () => void
}) {
  const lang = useLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const [hall, setHall] = useState<HallDimensions>(() => ({
    width_m: initialHall.width_m || 40, height_m: initialHall.height_m || 30,
    total_area_sqm: (initialHall.width_m || 40) * (initialHall.height_m || 30),
  }))
  const [booths, setBooths] = useState<BoothInput[]>(() => initialBooths.map(b => ({ ...b, open_sides: b.open_sides?.length ? b.open_sides : ['front'] })))
  const [layout, setLayout] = useState<HallLayout>(() => normalizeLayout(initialLayout, initialHall.width_m || 40, lang))
  const [background, setBackground] = useState(initialBackground)
  const [sel, setSel] = useState<Sel>(null)
  const [tool, setTool] = useState<Tool>('select')
  const [zoom, setZoom] = useState(1)
  const [past, setPast] = useState<Snapshot[]>([])
  const [future, setFuture] = useState<Snapshot[]>([])
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [dirty, setDirty] = useState(false)
  const [gen, setGen] = useState({ w: 3, d: 3, aisle: 3, pricePerSqm: 350 })
  const [showImport, setShowImport] = useState(false)

  const svgRef = useRef<SVGSVGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const drag = useRef<{ kind: NonNullable<Sel>['kind'] | 'draw' | 'pan'; id: string; dx: number; dy: number; start?: { x: number; y: number }; moved: boolean } | null>(null)
  const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [fit, setFit] = useState(16)

  const W = hall.width_m, H = hall.height_m

  // Pixels per meter so the hall fits the canvas width
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => setFit(Math.max(6, Math.min((el.clientWidth - 32) / (W + 2), (el.clientHeight - 32) / (H + 2))))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [W, H])
  const ppm = fit * zoom

  useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const commit = useCallback((next: Partial<Snapshot>) => {
    setPast(p => [...p.slice(-40), { hall, booths, layout }])
    setFuture([])
    if (next.hall) setHall(next.hall)
    if (next.booths) setBooths(next.booths)
    if (next.layout) setLayout(next.layout)
    setDirty(true)
  }, [hall, booths, layout])

  const undo = () => {
    const prev = past[past.length - 1]
    if (!prev) return
    setFuture(f => [{ hall, booths, layout }, ...f])
    setPast(p => p.slice(0, -1))
    setHall(prev.hall); setBooths(prev.booths); setLayout(prev.layout); setDirty(true)
  }
  const redo = () => {
    const next = future[0]
    if (!next) return
    setPast(p => [...p, { hall, booths, layout }])
    setFuture(f => f.slice(1))
    setHall(next.hall); setBooths(next.booths); setLayout(next.layout); setDirty(true)
  }

  const toPlan = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }

  const locked = (b: BoothInput) => !!(b.id && bookingStatusMap[b.id])
  const nextNumber = () => {
    const used = new Set(booths.map(b => b.booth_number))
    for (let i = 1; ; i++) { const n = `B${i}`; if (!used.has(n)) return n }
  }

  // ── Adding things ───────────────────────────────────────────────────────────
  const addAt = (p: { x: number; y: number }) => {
    if (tool === 'booth') {
      const w = gen.w, d = gen.d
      const b: BoothInput = {
        booth_number: nextNumber(), width_m: w, height_m: d, size_sqm: w * d, price: Math.round(w * d * gen.pricePerSqm),
        x: clamp(snap(p.x - w / 2), 0, W - w), y: clamp(snap(p.y - d / 2), 0, H - d), rotation: 0, operational_status: 'operational', open_sides: ['front'],
      }
      commit({ booths: [...booths, b] })
      setSel({ kind: 'booth', id: boothKey(b, booths.length) })
    } else if (tool.startsWith('service:')) {
      const type = tool.split(':')[1] as ServiceType
      const info = SERVICE_INFO[type]
      const s: Service = { id: newId('s'), type, w: info.w, h: info.h, x: clamp(snap(p.x - info.w / 2), 0, W - info.w), y: clamp(snap(p.y - info.h / 2), 0, H - info.h) }
      commit({ layout: { ...layout, services: [...layout.services, s] } })
      setSel({ kind: 'service', id: s.id })
    } else if (tool === 'opening') {
      const d = { top: p.y, bottom: H - p.y, left: p.x, right: W - p.x }
      const wall = (Object.keys(d) as Wall[]).reduce((a, b) => (d[a] <= d[b] ? a : b))
      const along = wall === 'top' || wall === 'bottom' ? p.x : p.y
      const len = wall === 'top' || wall === 'bottom' ? W : H
      const o: Opening = { id: newId('o'), kind: layout.openings.some(x => x.kind === 'entrance') ? 'exit' : 'entrance', wall, at: clamp(snap(along), 2, len - 2), width: 4 }
      commit({ layout: { ...layout, openings: [...layout.openings, o] } })
      setSel({ kind: 'opening', id: o.id })
    }
    setTool('select')
  }

  // ── Pointer handling (mouse and touch) ─────────────────────────────────────
  const onDownItem = (e: React.PointerEvent, kind: NonNullable<Sel>['kind'], id: string, x: number, y: number) => {
    if (tool !== 'select') return
    e.stopPropagation()
    const p = toPlan(e)
    setSel({ kind, id })
    drag.current = { kind, id, dx: p.x - x, dy: p.y - y, moved: false }
    svgRef.current?.setPointerCapture(e.pointerId)
  }

  const onDownCanvas = (e: React.PointerEvent) => {
    const p = toPlan(e)
    if (tool === 'aisle') {
      drag.current = { kind: 'draw', id: '', dx: 0, dy: 0, start: { x: snap(p.x), y: snap(p.y) }, moved: false }
      svgRef.current?.setPointerCapture(e.pointerId)
      return
    }
    if (tool !== 'select') return addAt(p)
    setSel(null)
    // Dragging empty floor pans the view (the only way to move around on a phone after zooming in)
    const wrap = wrapRef.current
    if (wrap) {
      drag.current = { kind: 'pan', id: '', dx: e.clientX, dy: e.clientY, start: { x: wrap.scrollLeft, y: wrap.scrollTop }, moved: false }
      svgRef.current?.setPointerCapture(e.pointerId)
    }
  }

  const moveItem = (kind: string, id: string, x: number, y: number) => {
    if (kind === 'booth') {
      setBooths(bs => bs.map((b, i) => boothKey(b, i) === id ? { ...b, x: clamp(snap(x), 0, W - b.width_m), y: clamp(snap(y), 0, H - b.height_m) } : b))
    } else if (kind === 'aisle') {
      setLayout(l => ({ ...l, aisles: l.aisles.map(a => a.id === id ? { ...a, x: clamp(snap(x), 0, W - a.w), y: clamp(snap(y), 0, H - a.h) } : a) }))
    } else if (kind === 'service') {
      setLayout(l => ({ ...l, services: l.services.map(s => s.id === id ? { ...s, x: clamp(snap(x), 0, W - s.w), y: clamp(snap(y), 0, H - s.h) } : s) }))
    }
  }

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (d.kind === 'pan' && d.start && wrapRef.current) {
      wrapRef.current.scrollLeft = d.start.x - (e.clientX - d.dx)
      wrapRef.current.scrollTop = d.start.y - (e.clientY - d.dy)
      return
    }
    const p = toPlan(e)
    if (d.kind === 'draw' && d.start) {
      const x = Math.min(d.start.x, snap(p.x)), y = Math.min(d.start.y, snap(p.y))
      setDraft({ x, y, w: Math.abs(snap(p.x) - d.start.x), h: Math.abs(snap(p.y) - d.start.y) })
      return
    }
    if (!d.moved) {
      // Snapshot once, at the start of a real drag
      setPast(ps => [...ps.slice(-40), { hall, booths, layout }]); setFuture([]); setDirty(true)
      d.moved = true
    }
    if (d.kind === 'booth') {
      const b = booths.find((x, i) => boothKey(x, i) === d.id)
      if (b && locked(b)) return
    }
    if (d.kind !== 'draw') moveItem(d.kind, d.id, p.x - d.dx, p.y - d.dy)
  }

  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.kind === 'draw' && draft) {
      if (draft.w >= 1 && draft.h >= 1) {
        const a: Aisle = { id: newId('a'), name: L(`ممر ${layout.aisles.length + 1}`, `Aisle ${layout.aisles.length + 1}`), ...draft }
        commit({ layout: { ...layout, aisles: [...layout.aisles, a] } })
        setSel({ kind: 'aisle', id: a.id })
      }
      setDraft(null)
      setTool('select')
    }
  }

  // ── Selected item helpers ───────────────────────────────────────────────────
  const selBoothIndex = sel?.kind === 'booth' ? booths.findIndex((b, i) => boothKey(b, i) === sel.id) : -1
  const selBooth = selBoothIndex >= 0 ? booths[selBoothIndex] : null
  const selAisle = sel?.kind === 'aisle' ? layout.aisles.find(a => a.id === sel.id) : undefined
  const selService = sel?.kind === 'service' ? layout.services.find(s => s.id === sel.id) : undefined
  const selOpening = sel?.kind === 'opening' ? layout.openings.find(o => o.id === sel.id) : undefined

  const updateBooth = (patch: Partial<BoothInput>) => {
    if (selBoothIndex < 0) return
    commit({ booths: booths.map((b, i) => {
      if (i !== selBoothIndex) return b
      const n = { ...b, ...patch }
      n.width_m = clamp(n.width_m, 1, W); n.height_m = clamp(n.height_m, 1, H)
      n.x = clamp(n.x, 0, W - n.width_m); n.y = clamp(n.y, 0, H - n.height_m)
      n.size_sqm = Math.round(n.width_m * n.height_m * 10) / 10
      return n
    }) })
  }
  const toggleSide = (side: Side) => {
    if (!selBooth) return
    const cur = new Set(selBooth.open_sides || ['front'])
    if (cur.has(side)) { if (cur.size > 1) cur.delete(side) } else cur.add(side)
    updateBooth({ open_sides: Array.from(cur) as Side[] })
  }
  const updateLayout = <K extends keyof HallLayout>(k: K, id: string, patch: Partial<HallLayout[K][number]>) =>
    commit({ layout: { ...layout, [k]: (layout[k] as { id: string }[]).map(x => x.id === id ? { ...x, ...patch } : x) } })

  const removeSelected = () => {
    if (!sel) return
    if (sel.kind === 'booth') {
      if (selBooth && locked(selBooth)) return setMsg({ ok: false, text: L('على هذا البوث حجز، فلا يمكن حذفه.', 'This booth has a booking, so it can’t be deleted.') })
      commit({ booths: booths.filter((_, i) => i !== selBoothIndex) })
    } else {
      const k = sel.kind === 'aisle' ? 'aisles' : sel.kind === 'service' ? 'services' : 'openings'
      commit({ layout: { ...layout, [k]: (layout[k] as { id: string }[]).filter(x => x.id !== sel.id) } })
    }
    setSel(null)
  }
  const duplicateBooth = () => {
    if (!selBooth) return
    const b: BoothInput = { ...selBooth, id: undefined, booth_number: nextNumber(), x: clamp(selBooth.x + selBooth.width_m, 0, W - selBooth.width_m) }
    commit({ booths: [...booths, b] })
    setSel({ kind: 'booth', id: boothKey(b, booths.length) })
  }

  // Keyboard: delete, undo/redo, arrows
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if (e.key === 'Delete' || e.key === 'Backspace') removeSelected()
      else if (e.key === 'Escape') { setSel(null); setTool('select') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ── Generate rows of booths with aisles between them ───────────────────────
  const generate = () => {
    const kept = booths.filter(locked)
    if (booths.length > kept.length && !window.confirm(L('يستبدل البوثات والممرات الحالية (عدا المحجوزة) بصفوف جديدة. نكمّل؟', 'This replaces the current booths and aisles (except booked ones) with new rows. Continue?'))) return
    const margin = 2, entranceZone = 4
    const { w, d, aisle, pricePerSqm } = gen
    const midX = W / 2
    const nb: BoothInput[] = [...kept]
    const aisles: Aisle[] = [{ id: newId('a'), name: L('الممر الرئيسي', 'Main aisle'), x: snap(midX - aisle / 2), y: margin, w: aisle, h: H - margin - entranceZone + 1 }]
    let y = margin + aisle
    let row = 0
    const overlaps = (x: number, yy: number) => kept.some(k => !(x + w <= k.x || k.x + k.width_m <= x || yy + d <= k.y || k.y + k.height_m <= yy))
    while (y + d * 2 + aisle <= H - entranceZone) {
      // Two rows back to back: the upper one opens up, the lower one opens down
      for (const [dy, side] of [[0, 'back'], [d, 'front']] as const) {
        const letter = String.fromCharCode(65 + row++)
        let n = 1
        for (let x = margin; x + w <= W - margin; x += w) {
          if (x < midX + aisle / 2 && x + w > midX - aisle / 2) continue
          if (overlaps(x, y + dy)) continue
          nb.push({ booth_number: `${letter}${n++}`, width_m: w, height_m: d, size_sqm: w * d, price: Math.round(w * d * pricePerSqm), x, y: y + dy, rotation: 0, operational_status: 'operational', open_sides: [side] })
        }
      }
      aisles.push({ id: newId('a'), name: L(`ممر ${aisles.length}`, `Aisle ${aisles.length}`), x: margin, y: y + d * 2, w: W - margin * 2, h: aisle })
      y += d * 2 + aisle
    }
    aisles.push({ id: newId('a'), name: L(`ممر ${aisles.length}`, `Aisle ${aisles.length}`), x: margin, y: margin, w: W - margin * 2, h: aisle })
    commit({ booths: nb, layout: { ...layout, aisles } })
    setSel(null)
    setMsg({ ok: true, text: L(`تم توليد ${nb.length - kept.length} بوث. عدّل ما تريد ثم احفظ.`, `Generated ${nb.length - kept.length} booths. Adjust what you like, then save.`) })
  }

  // ── Build from a plan image ─────────────────────────────────────────────────
  // The hall takes the image's size, booths go where they are in it, and the image sits underneath.
  // Booths with bookings stay as they are.
  const applyImport = (result: PlanImportResult) => {
    setShowImport(false)
    if (!result.hall) return
    const { width_m, height_m } = result.hall
    const kept = booths.filter(b => b.id && bookingStatusMap[b.id])
    const keptNumbers = new Set(kept.map(b => b.booth_number.trim().toUpperCase()))
    const placed: BoothInput[] = result.booths
      .filter(b => !keptNumbers.has(b.booth_number.toUpperCase()))
      .map(b => ({
        booth_number: b.booth_number,
        width_m: b.width_m,
        height_m: b.height_m,
        size_sqm: b.size_sqm,
        price: b.price,
        x: Math.min(Math.max(0, b.x ?? 0), Math.max(0, width_m - b.width_m)),
        y: Math.min(Math.max(0, b.y ?? 0), Math.max(0, height_m - b.height_m)),
        operational_status: 'operational',
        open_sides: ['front'],
      }))
    setPast(ps => [...ps.slice(-40), { hall, booths, layout }]); setFuture([])
    setHall({ width_m, height_m, total_area_sqm: width_m * height_m })
    setBooths([...kept, ...placed])
    setBackground({ url: result.imageUrl, opacity: 0.35 })
    setSel(null)
    setDirty(true)
    setMsg({ ok: true, text: L(`رُسم المخطط من الصورة: ${placed.length} بوث في قاعة ${width_m}×${height_m} م. راجع الأماكن والفتحات ثم احفظ، وجرّب المعاينة ثلاثية الأبعاد.`, `Plan built from the image: ${placed.length} booths in a ${width_m}×${height_m} m hall. Check the positions and open sides, save, then try the 3D preview.`) })
  }

  // ── Background plan ─────────────────────────────────────────────────────────
  const uploadBackground = async (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setMsg({ ok: false, text: L('ارفع المخطط كصورة (PNG أو JPG). إذا كان PDF صدّره صورة أول.', 'Upload the plan as an image (PNG or JPG). If it’s a PDF, export it as an image first.') })
    if (file.size > 10 * 1024 * 1024) return setMsg({ ok: false, text: L('الصورة أكبر من 10 ميجابايت.', 'The image is larger than 10 MB.') })
    setUploading(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error(L('سجّل دخولك أولاً', 'Please sign in first'))
      const path = `${user.id}/${exhibitionId}-${Date.now()}.${file.type.split('/')[1]}`
      const { error } = await supabase.storage.from('hall-plans').upload(path, file)
      if (error) throw error
      const url = supabase.storage.from('hall-plans').getPublicUrl(path).data.publicUrl
      setBackground(b => ({ ...b, url }))
      setDirty(true)
      setMsg({ ok: true, text: L('تم رفع المخطط. اكتب أبعاد القاعة الحقيقية لتتطابق الصورة، ثم ارسم البوثات فوقها.', 'Plan uploaded. Enter the real hall size so the image lines up, then draw the booths on top.') })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : L('تعذّر رفع الصورة', 'Couldn’t upload the image') })
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  // ── Save ────────────────────────────────────────────────────────────────────
  const save = async () => {
    setSaving(true); setMsg(null)
    const res = await saveExhibitionFloorplan({
      exhibitionId, hall: { ...hall, total_area_sqm: W * H }, booths, layout, background,
    })
    setSaving(false)
    if (res.success) { setDirty(false); setMsg({ ok: true, text: L('تم حفظ المخطط.', 'Plan saved.') }); if (onSaved) onSaved(); else window.location.reload() }
    else setMsg({ ok: false, text: res.error || L('تعذّر الحفظ', 'Couldn’t save') })
  }

  const stats = useMemo(() => ({
    count: booths.length,
    area: Math.round(booths.reduce((s, b) => s + b.width_m * b.height_m, 0)),
    pct: Math.round((booths.reduce((s, b) => s + b.width_m * b.height_m, 0) / (W * H)) * 100),
  }), [booths, W, H])

  // ── Rendering ───────────────────────────────────────────────────────────────
  const sideLine = (b: BoothInput, side: Side) => {
    const { x, y, width_m: w, height_m: h } = b
    return side === 'front' ? [x, y + h, x + w, y + h] : side === 'back' ? [x, y, x + w, y] : side === 'left' ? [x, y, x, y + h] : [x + w, y, x + w, y + h]
  }
  const openingRect = (o: Opening) => {
    const t = 0.6
    return o.wall === 'bottom' ? { x: o.at - o.width / 2, y: H - t / 2, w: o.width, h: t }
      : o.wall === 'top' ? { x: o.at - o.width / 2, y: -t / 2, w: o.width, h: t }
      : o.wall === 'left' ? { x: -t / 2, y: o.at - o.width / 2, w: t, h: o.width }
      : { x: W - t / 2, y: o.at - o.width / 2, w: t, h: o.width }
  }

  const toolBtn = (t: Tool, label: string, icon: React.ReactNode) => (
    <button type="button" onClick={() => { setTool(t); setSel(null) }} aria-pressed={tool === t}
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${tool === t ? 'bg-[#0868E9] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
      {icon}{label}
    </button>
  )
  const input = 'h-10 w-full rounded-lg border border-slate-200 px-2.5 text-base text-[#102E70] outline-none focus:border-[#0868E9] sm:text-sm'
  const numField = (label: string, value: number, onChange: (v: number) => void, step = 0.5, disabled = false) => (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold text-slate-500">{label}</span>
      <input type="number" lang="en" step={step} value={Number.isFinite(value) ? value : 0} onChange={e => onChange(Number(e.target.value))} disabled={disabled} className={`${input} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`} dir="ltr" />
    </label>
  )

  const hint = tool === 'booth' ? L('اضغط مكان البوث في القاعة', 'Tap where the booth goes in the hall')
    : tool === 'aisle' ? L('اسحب لترسم الممر', 'Drag to draw the aisle')
    : tool === 'opening' ? L('اضغط على جدار القاعة لإضافة مدخل أو مخرج', 'Tap a hall wall to add an entrance or exit')
    : tool.startsWith('service:') ? L(`اضغط مكان ${SERVICE_INFO[tool.split(':')[1] as ServiceType].label}`, `Tap where the ${serviceLabel(tool.split(':')[1] as ServiceType, 'en').toLowerCase()} goes`)
    : L('اضغط على عنصر لتعديله، واسحبه لتحريكه', 'Tap an item to edit it, drag it to move it')

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-100" dir={dirOf(lang)}>
      {/* Tools */}
      <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2">
        {toolBtn('select', L('تحديد', 'Select'), <MousePointer2 size={15} />)}
        {toolBtn('booth', L('بوث', 'Booth'), <Square size={15} />)}
        {toolBtn('aisle', L('ممر', 'Aisle'), <Grid3x3 size={15} />)}
        {toolBtn('opening', L('مدخل/مخرج', 'Entrance/exit'), <DoorOpen size={15} />)}
        <select value={tool.startsWith('service:') ? tool : ''} onChange={e => { if (e.target.value) { setTool(e.target.value as Tool); setSel(null) } }}
          className="h-10 shrink-0 rounded-xl bg-white px-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200" aria-label={L('إضافة خدمة', 'Add a facility')}>
          <option value="">{L('+ خدمة', '+ Facility')}</option>
          {(Object.keys(SERVICE_INFO) as ServiceType[]).map(t => <option key={t} value={`service:${t}`}>{serviceLabel(t, lang)}</option>)}
        </select>
        <span className="mx-1 w-px shrink-0 bg-slate-200" />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
          {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImageUp size={15} />}{L('مخطط جاهز', 'Upload plan')}
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => uploadBackground(e.target.files?.[0])} />
        <button type="button" onClick={() => setShowImport(true)}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#EDF5FF] px-3 text-xs font-bold text-[#0868E9] ring-1 ring-[#0868E9]/20 hover:bg-[#0868E9]/10">
          <ScanSearch size={15} />{L('ارسم من صورة المخطط', 'Build from plan image')}
        </button>
        {showImport && <PlanImageImport exhibitionId={exhibitionId} target="floorplan" onDone={applyImport} onClose={() => setShowImport(false)} />}
        <button type="button" onClick={undo} disabled={!past.length} aria-label={L('تراجع', 'Undo')} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 disabled:opacity-40"><Undo2 size={16} /></button>
        <button type="button" onClick={redo} disabled={!future.length} aria-label={L('إعادة', 'Redo')} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 disabled:opacity-40"><Redo2 size={16} /></button>
        <button type="button" onClick={() => setZoom(z => Math.min(4, z * 1.25))} aria-label={L('تقريب', 'Zoom in')} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200"><ZoomIn size={16} /></button>
        <button type="button" onClick={() => setZoom(z => Math.max(0.5, z / 1.25))} aria-label={L('تبعيد', 'Zoom out')} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200"><ZoomOut size={16} /></button>
        <span className="flex-1" />
        {onPreview3d && (
          <button type="button" onClick={() => { if (dirty) setMsg({ ok: false, text: L('احفظ أولاً لتظهر تعديلاتك في المعاينة.', 'Save first so your changes show in the preview.') }); else onPreview3d() }}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#FF6D5C] px-3 text-xs font-bold text-white"><Box size={15} />{L('معاينة 3D', '3D preview')}</button>
        )}
        {onCancel && (
          <button type="button" onClick={() => { if (!dirty || window.confirm(L('لديك تعديلات لم تُحفظ. هل تريد الخروج؟', 'You have unsaved changes. Leave anyway?'))) onCancel() }}
            className="inline-flex h-10 shrink-0 items-center rounded-xl px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200">{L('إغلاق', 'Close')}</button>
        )}
        <button type="button" onClick={save} disabled={saving}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#0868E9] px-4 text-xs font-bold text-white disabled:opacity-60">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}{L('حفظ', 'Save')}{dirty ? ' *' : ''}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Canvas */}
        <div ref={wrapRef} className="relative min-h-[50vh] flex-1 overflow-auto lg:min-h-0">
          <p className="pointer-events-none sticky start-3 top-3 z-10 m-3 inline-block rounded-lg bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-600 shadow-sm">{hint}</p>
          <svg
            ref={svgRef}
            width={(W + 2) * ppm}
            height={(H + 2) * ppm}
            viewBox={`-1 -1 ${W + 2} ${H + 2}`}
            className="mx-auto block touch-none select-none"
            style={{ direction: 'ltr' }}
            onPointerDown={onDownCanvas}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <rect x={0} y={0} width={W} height={H} fill="#fff" />
            {background.url && <image href={background.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" opacity={background.opacity} />}
            {/* 1 m grid */}
            {Array.from({ length: Math.floor(W) + 1 }, (_, i) => <line key={`v${i}`} x1={i} y1={0} x2={i} y2={H} stroke={i % 5 ? '#EEF2F7' : '#DCE4EF'} strokeWidth={0.04} />)}
            {Array.from({ length: Math.floor(H) + 1 }, (_, i) => <line key={`h${i}`} x1={0} y1={i} x2={W} y2={i} stroke={i % 5 ? '#EEF2F7' : '#DCE4EF'} strokeWidth={0.04} />)}

            {layout.aisles.map(a => (
              <g key={a.id} onPointerDown={e => onDownItem(e, 'aisle', a.id, a.x, a.y)} className="cursor-move">
                <rect x={a.x} y={a.y} width={a.w} height={a.h} fill="#E2E8F0" fillOpacity={0.75} stroke={sel?.id === a.id ? '#0868E9' : '#CBD5E1'} strokeWidth={sel?.id === a.id ? 0.15 : 0.06} strokeDasharray="0.4 0.3" />
                <text x={a.x + a.w / 2} y={a.y + a.h / 2} fontSize={Math.min(0.9, a.h * 0.45, a.w * 0.2)} textAnchor="middle" dominantBaseline="middle" fill="#64748B" fontWeight={700}>{a.name}</text>
              </g>
            ))}

            {layout.services.map(s => {
              const info = SERVICE_INFO[s.type]
              return (
                <g key={s.id} onPointerDown={e => onDownItem(e, 'service', s.id, s.x, s.y)} className="cursor-move">
                  <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.type === 'column' ? s.w / 2 : 0.2} fill={info.color} fillOpacity={0.18} stroke={sel?.id === s.id ? '#0868E9' : info.color} strokeWidth={sel?.id === s.id ? 0.18 : 0.08} />
                  {s.type !== 'column' && <text x={s.x + s.w / 2} y={s.y + s.h / 2} fontSize={Math.min(0.8, s.h * 0.35, s.w * 0.18)} textAnchor="middle" dominantBaseline="middle" fill={info.color} fontWeight={800}>{s.label || serviceLabel(s.type, lang)}</text>}
                </g>
              )
            })}

            {booths.map((b, i) => {
              const k = boothKey(b, i)
              const st = b.id ? bookingStatusMap[b.id] : undefined
              const selected = sel?.id === k
              const open = new Set(b.open_sides || ['front'])
              return (
                <g key={k} onPointerDown={e => onDownItem(e, 'booth', k, b.x, b.y)} className={locked(b) ? 'cursor-not-allowed' : 'cursor-move'}>
                  <rect x={b.x} y={b.y} width={b.width_m} height={b.height_m} fill={st ? STATUS_FILL[st] : b.operational_status !== 'operational' ? '#F1F5F9' : '#DCFCE7'} stroke="none" />
                  {(['front', 'back', 'left', 'right'] as Side[]).map(side => {
                    const [x1, y1, x2, y2] = sideLine(b, side)
                    return open.has(side)
                      ? <line key={side} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#22C55E" strokeWidth={0.1} strokeDasharray="0.25 0.2" />
                      : <line key={side} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#334155" strokeWidth={0.18} strokeLinecap="square" />
                  })}
                  {selected && <rect x={b.x - 0.15} y={b.y - 0.15} width={b.width_m + 0.3} height={b.height_m + 0.3} fill="none" stroke="#0868E9" strokeWidth={0.12} />}
                  <text x={b.x + b.width_m / 2} y={b.y + b.height_m / 2} fontSize={Math.min(0.9, b.width_m * 0.3)} textAnchor="middle" dominantBaseline="middle" fill="#102E70" fontWeight={800}>{b.booth_number}</text>
                </g>
              )
            })}

            {/* Hall walls, with gaps for openings */}
            <rect x={0} y={0} width={W} height={H} fill="none" stroke="#102E70" strokeWidth={0.3} />
            {layout.openings.map(o => {
              const r = openingRect(o)
              const c = o.kind === 'entrance' ? '#0868E9' : '#FF6D5C'
              return (
                <g key={o.id} onPointerDown={e => { if (tool === 'select') { e.stopPropagation(); setSel({ kind: 'opening', id: o.id }) } }} className="cursor-pointer">
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={c} stroke={sel?.id === o.id ? '#102E70' : 'none'} strokeWidth={0.12} />
                  <text
                    x={o.wall === 'left' ? 0.6 : o.wall === 'right' ? W - 0.6 : r.x + r.w / 2}
                    y={o.wall === 'bottom' ? H + 0.75 : o.wall === 'top' ? -0.45 : r.y + r.h / 2}
                    textAnchor={o.wall === 'left' ? 'start' : o.wall === 'right' ? 'end' : 'middle'}
                    fontSize={0.6} dominantBaseline="middle" fill={c} fontWeight={800}>
                    {o.name || (o.kind === 'entrance' ? L('مدخل', 'Entrance') : L('مخرج', 'Exit'))}
                  </text>
                </g>
              )
            })}
            {draft && <rect x={draft.x} y={draft.y} width={draft.w} height={draft.h} fill="#0868E9" fillOpacity={0.15} stroke="#0868E9" strokeWidth={0.08} />}
          </svg>
        </div>

        {/* Properties */}
        <aside className="max-h-[45vh] shrink-0 overflow-y-auto border-t border-slate-200 bg-white p-4 lg:max-h-none lg:w-80 lg:border-s lg:border-t-0">
          {msg && (
            <p className={`mb-3 flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-xs leading-relaxed ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
              {msg.text}<button type="button" onClick={() => setMsg(null)} aria-label={L('إغلاق', 'Close')}><X size={14} /></button>
            </p>
          )}

          {selBooth ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#102E70]">{L('بوث', 'Booth')} {selBooth.booth_number}</h3>
                {locked(selBooth) && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700"><Lock size={11} />{L('عليه حجز', 'Booked')}</span>}
              </div>
              {locked(selBooth) && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">{L('عليه حجز، فرقمه ومقاسه وسعره وحالته مقفلة. تقدر تعدّل الأضلاع المفتوحة فقط.', 'It has a booking, so its number, size, price and status are locked. You can still change its open sides.')}</p>}
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('رقم البوث', 'Booth number')}</span>
                <input value={selBooth.booth_number} onChange={e => updateBooth({ booth_number: e.target.value })} disabled={locked(selBooth)} className={`${input} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`} dir="ltr" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {numField(L('العرض (م)', 'Width (m)'), selBooth.width_m, v => updateBooth({ width_m: v }), 0.5, locked(selBooth))}
                {numField(L('العمق (م)', 'Depth (m)'), selBooth.height_m, v => updateBooth({ height_m: v }), 0.5, locked(selBooth))}
                {numField(L('السعر (ريال)', 'Price (SAR)'), selBooth.price, v => updateBooth({ price: v }), 50, locked(selBooth))}
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('الحالة', 'Status')}</span>
                  <select value={selBooth.operational_status || 'operational'} onChange={e => updateBooth({ operational_status: e.target.value as BoothInput['operational_status'] })} disabled={locked(selBooth)} className={`${input} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`}>
                    <option value="operational">{L('متاح', 'Available')}</option>
                    <option value="maintenance">{L('صيانة', 'Maintenance')}</option>
                    <option value="disabled">{L('موقوف', 'Disabled')}</option>
                  </select>
                </label>
              </div>
              <div>
                <span className="mb-1.5 block text-[11px] font-bold text-slate-500">{L('الأضلاع المفتوحة: اضغط الضلع لتفتحه أو تقفله', 'Open sides: tap a side to open or close it')}</span>
                <div className="relative mx-auto h-32 w-32">
                  <div className="absolute inset-5 rounded bg-green-50 text-center text-xs font-bold leading-[5.5rem] text-[#102E70]">{selBooth.booth_number}</div>
                  {(['back', 'front', 'right', 'left'] as Side[]).map(side => {
                    const on = (selBooth.open_sides || ['front']).includes(side)
                    const pos = side === 'back' ? 'top-0 inset-x-5 h-5' : side === 'front' ? 'bottom-0 inset-x-5 h-5' : side === 'right' ? 'right-0 inset-y-5 w-5' : 'left-0 inset-y-5 w-5'
                    return (
                      <button key={side} type="button" onClick={() => toggleSide(side)} aria-pressed={on} aria-label={L(`${on ? 'إقفال' : 'فتح'} ${sideLabel(side)}`, `${on ? 'Close' : 'Open'} ${sideLabel(side, 'en').toLowerCase()} side`)}
                        className={`absolute ${pos} rounded text-[10px] font-bold ${on ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-white/80'}`}>
                        {on ? L('مفتوح', 'Open') : L('جدار', 'Wall')}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-1 text-center text-[11px] text-slate-400">{L('الضلع المفتوح هو واجهة البوث على الممر', 'An open side is the booth’s front onto the aisle')}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={duplicateBooth} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-[#0868E9] ring-1 ring-[#0868E9]/30"><Copy size={14} />{L('نسخ', 'Duplicate')}</button>
                <button type="button" onClick={removeSelected} disabled={locked(selBooth)} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-red-600 ring-1 ring-red-200 disabled:opacity-40"><Trash2 size={14} />{L('حذف', 'Delete')}</button>
              </div>
            </div>
          ) : selAisle ? (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#102E70]">{L('ممر', 'Aisle')}</h3>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('اسم الممر', 'Aisle name')}</span>
                <input value={selAisle.name} onChange={e => updateLayout('aisles', selAisle.id, { name: e.target.value })} className={input} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {numField(L('العرض (م)', 'Width (m)'), selAisle.w, v => updateLayout('aisles', selAisle.id, { w: clamp(v, 1, W) }))}
                {numField(L('الطول (م)', 'Length (m)'), selAisle.h, v => updateLayout('aisles', selAisle.id, { h: clamp(v, 1, H) }))}
              </div>
              <button type="button" onClick={removeSelected} className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-red-600 ring-1 ring-red-200"><Trash2 size={14} />{L('حذف الممر', 'Delete aisle')}</button>
            </div>
          ) : selService ? (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#102E70]">{serviceLabel(selService.type, lang)}</h3>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('الاسم الظاهر', 'Display name')}</span>
                <input value={selService.label || ''} placeholder={serviceLabel(selService.type, lang)} onChange={e => updateLayout('services', selService.id, { label: e.target.value || undefined })} className={input} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {numField(L('العرض (م)', 'Width (m)'), selService.w, v => updateLayout('services', selService.id, { w: clamp(v, 0.5, W) }))}
                {numField(L('العمق (م)', 'Depth (m)'), selService.h, v => updateLayout('services', selService.id, { h: clamp(v, 0.5, H) }))}
              </div>
              <button type="button" onClick={removeSelected} className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-red-600 ring-1 ring-red-200"><Trash2 size={14} />{L('حذف', 'Delete')}</button>
            </div>
          ) : selOpening ? (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#102E70]">{selOpening.kind === 'entrance' ? L('مدخل', 'Entrance') : L('مخرج', 'Exit')}</h3>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('النوع', 'Type')}</span>
                  <select value={selOpening.kind} onChange={e => updateLayout('openings', selOpening.id, { kind: e.target.value as Opening['kind'] })} className={input}>
                    <option value="entrance">{L('مدخل', 'Entrance')}</option><option value="exit">{L('مخرج', 'Exit')}</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('الجدار', 'Wall')}</span>
                  <select value={selOpening.wall} onChange={e => updateLayout('openings', selOpening.id, { wall: e.target.value as Wall })} className={input}>
                    <option value="bottom">{L('السفلي', 'Bottom')}</option><option value="top">{L('العلوي', 'Top')}</option><option value="right">{L('الأيمن', 'Right')}</option><option value="left">{L('الأيسر', 'Left')}</option>
                  </select>
                </label>
                {numField(L('الموقع على الجدار (م)', 'Position on wall (m)'), selOpening.at, v => updateLayout('openings', selOpening.id, { at: v }))}
                {numField(L('العرض (م)', 'Width (m)'), selOpening.width, v => updateLayout('openings', selOpening.id, { width: clamp(v, 1, 20) }))}
              </div>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-500">{L('الاسم', 'Name')}</span>
                <input value={selOpening.name || ''} placeholder={selOpening.kind === 'entrance' ? defaultEntranceName(lang) : L('مخرج الطوارئ', 'Emergency exit')} onChange={e => updateLayout('openings', selOpening.id, { name: e.target.value || undefined })} className={input} />
              </label>
              <button type="button" onClick={removeSelected} disabled={selOpening.kind === 'entrance' && layout.openings.filter(o => o.kind === 'entrance').length === 1}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-red-600 ring-1 ring-red-200 disabled:opacity-40"><Trash2 size={14} />{L('حذف', 'Delete')}</button>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-sm font-extrabold text-[#102E70]">{L('القاعة', 'Hall')}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {numField(L('العرض (م)', 'Width (m)'), W, v => commit({ hall: { ...hall, width_m: clamp(v, 5, 400) } }), 1)}
                  {numField(L('العمق (م)', 'Depth (m)'), H, v => commit({ hall: { ...hall, height_m: clamp(v, 5, 400) } }), 1)}
                </div>
                <p className="mt-2 text-xs text-slate-500">{L(`${stats.count} بوث · ${stats.area} م² (${stats.pct}% من القاعة)`, `${stats.count} booths · ${stats.area} m² (${stats.pct}% of the hall)`)}</p>
                {background.url && (
                  <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                    <span className="block text-[11px] font-bold text-slate-500">{L('وضوح المخطط الجاهز', 'Uploaded plan opacity')}</span>
                    <input type="range" min={0.1} max={1} step={0.05} value={background.opacity} onChange={e => { setBackground(b => ({ ...b, opacity: Number(e.target.value) })); setDirty(true) }} className="w-full" />
                    <button type="button" onClick={() => { setBackground(b => ({ ...b, url: null })); setDirty(true) }} className="text-xs font-bold text-red-600">{L('إزالة المخطط الجاهز', 'Remove uploaded plan')}</button>
                  </div>
                )}
              </div>
              <div>
                <h3 className="mb-1 text-sm font-extrabold text-[#102E70]">{L('توليد صفوف تلقائياً', 'Generate rows automatically')}</h3>
                <p className="mb-2 text-xs leading-relaxed text-slate-500">{L('صفوف بوثات متقابلة بينها ممرات، وممر رئيسي بالنص. البوثات المحجوزة تبقى مكانها.', 'Back-to-back booth rows with aisles between them and a main aisle down the middle. Booked booths stay where they are.')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {numField(L('عرض البوث (م)', 'Booth width (m)'), gen.w, v => setGen(g => ({ ...g, w: clamp(v, 1, 20) })))}
                  {numField(L('عمق البوث (م)', 'Booth depth (m)'), gen.d, v => setGen(g => ({ ...g, d: clamp(v, 1, 20) })))}
                  {numField(L('عرض الممر (م)', 'Aisle width (m)'), gen.aisle, v => setGen(g => ({ ...g, aisle: clamp(v, 1.5, 10) })))}
                  {numField(L('سعر المتر (ريال)', 'Price per m² (SAR)'), gen.pricePerSqm, v => setGen(g => ({ ...g, pricePerSqm: Math.max(0, v) })), 10)}
                </div>
                <button type="button" onClick={generate} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#EDF5FF] text-xs font-bold text-[#0868E9]"><Wand2 size={14} />{L('ولّد الصفوف', 'Generate rows')}</button>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                <p className="mb-1 font-bold text-slate-600">{L('الألوان', 'Colours')}</p>
                <p><span className="font-bold text-emerald-600">{L('خط أخضر متقطع', 'Dashed green line')}</span>: {L('واجهة مفتوحة على الممر', 'open front onto the aisle')}</p>
                <p><span className="font-bold text-slate-700">{L('خط غامق', 'Dark line')}</span>: {L('جدار', 'wall')}</p>
                <p><span className="font-bold text-[#0868E9]">{L('أزرق', 'Blue')}</span> {L('مدخل', 'entrance')} · <span className="font-bold text-[#FF6D5C]">{L('أحمر', 'Red')}</span> {L('مخرج', 'exit')}</p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
