import type { Lang } from '@/lib/i18n'

/**
 * Hall layout shared by the organizer's designer, the 3D view and the walk mode.
 * All values are meters in plan coordinates: x grows to the right, y grows toward the bottom edge.
 * A booth's "front" is its bottom edge (larger y), "back" the top edge, "left"/"right" as drawn on the plan.
 */

export type Side = 'front' | 'back' | 'left' | 'right'
export type Wall = 'top' | 'bottom' | 'left' | 'right'

export type Aisle = { id: string; name: string; x: number; y: number; w: number; h: number }
export type Opening = { id: string; kind: 'entrance' | 'exit'; wall: Wall; at: number; width: number; name?: string }
export type ServiceType = 'stage' | 'wc' | 'prayer' | 'cafe' | 'reception' | 'column' | 'info' | 'storage'
export type Service = { id: string; type: ServiceType; x: number; y: number; w: number; h: number; label?: string }

export type HallLayout = { aisles: Aisle[]; openings: Opening[]; services: Service[] }

export type HallBooth = {
  id: string
  number: string
  x: number
  y: number
  w: number
  h: number
  openSides: Side[]
  status: 'available' | 'pending' | 'booked' | 'unavailable'
  price?: number
  sizeSqm?: number
}

export const SERVICE_INFO: Record<ServiceType, { label: string; labelEn: string; w: number; h: number; color: string }> = {
  stage: { label: 'المسرح', labelEn: 'Stage', w: 10, h: 5, color: '#6D28D9' },
  wc: { label: 'دورات المياه', labelEn: 'Restrooms', w: 4, h: 3, color: '#0891B2' },
  prayer: { label: 'المصلى', labelEn: 'Prayer room', w: 6, h: 4, color: '#15803D' },
  cafe: { label: 'المقهى', labelEn: 'Café', w: 6, h: 5, color: '#B45309' },
  reception: { label: 'الاستقبال', labelEn: 'Reception', w: 4, h: 2, color: '#0868E9' },
  column: { label: 'عمود', labelEn: 'Column', w: 0.8, h: 0.8, color: '#64748B' },
  info: { label: 'الاستعلامات', labelEn: 'Information', w: 3, h: 2, color: '#0868E9' },
  storage: { label: 'مستودع', labelEn: 'Storage', w: 4, h: 3, color: '#475569' },
}

/** A service's default name in the page language. */
export const serviceLabel = (type: ServiceType, lang: Lang = 'ar') => (lang === 'en' ? SERVICE_INFO[type].labelEn : SERVICE_INFO[type].label)

export const SIDE_LABEL: Record<Side, string> = { front: 'الأمام', back: 'الخلف', left: 'اليسار', right: 'اليمين' }
export const SIDE_LABEL_EN: Record<Side, string> = { front: 'Front', back: 'Back', left: 'Left', right: 'Right' }
export const sideLabel = (side: Side, lang: Lang = 'ar') => (lang === 'en' ? SIDE_LABEL_EN : SIDE_LABEL)[side]

/** Name given to the entrance of older plans that had none. */
export const DEFAULT_ENTRANCE_NAME = 'المدخل الرئيسي'
export const defaultEntranceName = (lang: Lang = 'ar') => (lang === 'en' ? 'Main entrance' : DEFAULT_ENTRANCE_NAME)

/** What to show on an opening: its own name, or a generic one. The stored default name follows the page language. */
export function openingLabel(o: Pick<Opening, 'kind' | 'name'>, lang: Lang = 'ar') {
  if (o.name && o.name !== DEFAULT_ENTRANCE_NAME) return o.name
  if (o.name) return defaultEntranceName(lang)
  if (lang === 'en') return o.kind === 'entrance' ? 'Entrance' : 'Exit'
  return o.kind === 'entrance' ? 'مدخل' : 'مخرج'
}

const uid = () => Math.random().toString(36).slice(2, 10)
export const newId = (prefix: string) => `${prefix}_${uid()}`

/** Older plans have no openings: they had one main entrance in the middle of the bottom edge. */
export function normalizeLayout(raw: unknown, hallW: number, lang: Lang = 'ar'): HallLayout {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<HallLayout>
  const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d)
  const aisles = Array.isArray(r.aisles) ? r.aisles.map(a => ({ id: String(a.id || newId('a')), name: String(a.name || ''), x: num(a.x), y: num(a.y), w: num(a.w, 2), h: num(a.h, 2) })) : []
  const services = Array.isArray(r.services)
    ? r.services.filter(s => s && SERVICE_INFO[s.type as ServiceType]).map(s => ({ id: String(s.id || newId('s')), type: s.type as ServiceType, x: num(s.x), y: num(s.y), w: num(s.w, 2), h: num(s.h, 2), label: s.label ? String(s.label) : undefined }))
    : []
  let openings = Array.isArray(r.openings)
    ? r.openings.filter(o => o && ['top', 'bottom', 'left', 'right'].includes(o.wall)).map(o => ({ id: String(o.id || newId('o')), kind: o.kind === 'exit' ? 'exit' as const : 'entrance' as const, wall: o.wall as Wall, at: num(o.at), width: num(o.width, 4), name: o.name ? String(o.name) : undefined }))
    : []
  if (!openings.some(o => o.kind === 'entrance')) {
    openings = [{ id: 'main', kind: 'entrance', wall: 'bottom', at: hallW / 2, width: Math.min(6, hallW * 0.3), name: defaultEntranceName(lang) }, ...openings]
  }
  return { aisles, openings, services }
}

export function parseSides(v: unknown): Side[] {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.replace(/[{}]/g, '').split(',') : []
  const s = arr.map(x => String(x).trim()).filter((x): x is Side => ['front', 'back', 'left', 'right'].includes(x))
  return s.length ? Array.from(new Set(s)) : ['front']
}

/** Point in the middle of an opening, just inside the hall. */
export function openingPoint(o: Opening, hallW: number, hallH: number, inset = 0.8) {
  switch (o.wall) {
    case 'bottom': return { x: o.at, y: hallH - inset }
    case 'top': return { x: o.at, y: inset }
    case 'left': return { x: inset, y: o.at }
    case 'right': return { x: hallW - inset, y: o.at }
  }
}

/** Where a visitor stands to face a booth: in front of its first open side. */
export function boothApproach(b: HallBooth, gap = 0.9) {
  const side = b.openSides[0] || 'front'
  switch (side) {
    case 'front': return { x: b.x + b.w / 2, y: b.y + b.h + gap }
    case 'back': return { x: b.x + b.w / 2, y: b.y - gap }
    case 'left': return { x: b.x - gap, y: b.y + b.h / 2 }
    case 'right': return { x: b.x + b.w + gap, y: b.y + b.h / 2 }
  }
}

// ── Walkable grid and shortest path ────────────────────────────────────────────

export type NavGrid = { cell: number; cols: number; rows: number; blocked: Uint8Array }

export function buildNavGrid(hallW: number, hallH: number, booths: HallBooth[], layout: HallLayout, cell = 0.5): NavGrid {
  const cols = Math.max(1, Math.ceil(hallW / cell))
  const rows = Math.max(1, Math.ceil(hallH / cell))
  const blocked = new Uint8Array(cols * rows)
  const block = (x: number, y: number, w: number, h: number, pad: number) => {
    const c0 = Math.max(0, Math.floor((x - pad) / cell)), c1 = Math.min(cols - 1, Math.ceil((x + w + pad) / cell) - 1)
    const r0 = Math.max(0, Math.floor((y - pad) / cell)), r1 = Math.min(rows - 1, Math.ceil((y + h + pad) / cell) - 1)
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) blocked[r * cols + c] = 1
  }
  for (const b of booths) block(b.x, b.y, b.w, b.h, 0.2)
  for (const s of layout.services) if (s.type !== 'prayer') block(s.x, s.y, s.w, s.h, 0.2)
  return { cell, cols, rows, blocked }
}

const key = (c: number, r: number, cols: number) => r * cols + c

function nearestFree(g: NavGrid, x: number, y: number) {
  const c0 = Math.min(g.cols - 1, Math.max(0, Math.floor(x / g.cell)))
  const r0 = Math.min(g.rows - 1, Math.max(0, Math.floor(y / g.cell)))
  if (!g.blocked[key(c0, r0, g.cols)]) return { c: c0, r: r0 }
  for (let d = 1; d < Math.max(g.cols, g.rows); d++) {
    for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
      if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue
      const c = c0 + dc, r = r0 + dr
      if (c >= 0 && r >= 0 && c < g.cols && r < g.rows && !g.blocked[key(c, r, g.cols)]) return { c, r }
    }
  }
  return null
}

/** A* over the walkable grid (8 directions, no corner cutting). Returns plan points in meters. */
export function findPath(g: NavGrid, from: { x: number; y: number }, to: { x: number; y: number }) {
  const s = nearestFree(g, from.x, from.y), t = nearestFree(g, to.x, to.y)
  if (!s || !t) return null
  const N = g.cols * g.rows
  const gScore = new Float32Array(N).fill(Infinity)
  const came = new Int32Array(N).fill(-1)
  const closed = new Uint8Array(N)
  const open: number[] = []
  const f = new Float32Array(N).fill(Infinity)
  const h = (k: number) => { const c = k % g.cols, r = (k / g.cols) | 0; return Math.hypot(c - t.c, r - t.r) }
  const sk = key(s.c, s.r, g.cols), tk = key(t.c, t.r, g.cols)
  gScore[sk] = 0; f[sk] = h(sk); open.push(sk)
  while (open.length) {
    let bi = 0
    for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i
    const cur = open.splice(bi, 1)[0]
    if (cur === tk) break
    closed[cur] = 1
    const cc = cur % g.cols, cr = (cur / g.cols) | 0
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const nc = cc + dc, nr = cr + dr
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue
      const nk = key(nc, nr, g.cols)
      if (closed[nk] || g.blocked[nk]) continue
      if (dr && dc && (g.blocked[key(cc + dc, cr, g.cols)] || g.blocked[key(cc, cr + dr, g.cols)])) continue
      const ng = gScore[cur] + (dr && dc ? Math.SQRT2 : 1)
      if (ng < gScore[nk]) {
        came[nk] = cur; gScore[nk] = ng; f[nk] = ng + h(nk)
        if (!open.includes(nk)) open.push(nk)
      }
    }
  }
  if (came[tk] === -1 && sk !== tk) return null
  const cells: number[] = []
  for (let k = tk; k !== -1; k = came[k]) cells.unshift(k)
  const pts = cells.map(k => ({ x: ((k % g.cols) + 0.5) * g.cell, y: (((k / g.cols) | 0) + 0.5) * g.cell }))
  return simplify(smooth(g, pts))
}

/** True when the straight segment between two points stays on free floor. */
function lineOfSight(g: NavGrid, a: { x: number; y: number }, b: { x: number; y: number }) {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const steps = Math.max(1, Math.ceil(len / (g.cell / 3)))
  for (let i = 0; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps, y = a.y + ((b.y - a.y) * i) / steps
    const c = Math.floor(x / g.cell), r = Math.floor(y / g.cell)
    if (c < 0 || r < 0 || c >= g.cols || r >= g.rows || g.blocked[r * g.cols + c]) return false
  }
  return true
}

/** Replaces the grid staircase with straight walks between visible points. */
function smooth(g: NavGrid, pts: { x: number; y: number }[]) {
  if (pts.length < 3) return pts
  const out = [pts[0]]
  let i = 0
  while (i < pts.length - 1) {
    let j = pts.length - 1
    while (j > i + 1 && !lineOfSight(g, pts[i], pts[j])) j--
    out.push(pts[j])
    i = j
  }
  return out
}

/** Keeps only the corners of the path. */
function simplify(pts: { x: number; y: number }[]) {
  if (pts.length < 3) return pts
  const out = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1], b = pts[i], c = pts[i + 1]
    const d1 = Math.atan2(b.y - a.y, b.x - a.x), d2 = Math.atan2(c.y - b.y, c.x - b.x)
    if (Math.abs(d1 - d2) > 0.01) out.push(b)
  }
  out.push(pts[pts.length - 1])
  return out
}

/**
 * Turn-by-turn directions for someone walking the path, starting while facing into the hall.
 * Plan "up" (smaller y) is forward when entering from the bottom wall.
 */
export function describePath(path: { x: number; y: number }[], startHeading: { x: number; y: number }, lang: Lang = 'ar'): string[] {
  const en = lang === 'en'
  if (path.length < 2) return [en ? 'The booth is right in front of you.' : 'البوث أمامك مباشرة.']
  const walk = (first: boolean, m: number) =>
    en ? `${first ? 'Walk' : 'Keep going'} ${m} m straight ahead` : `${first ? 'امشِ' : 'تابع'} ${m} م للأمام`
  const steps: string[] = []
  let heading = Math.atan2(startHeading.y, startHeading.x)
  let pending = 0
  let first = true
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x, dy = path[i].y - path[i - 1].y
    const len = Math.hypot(dx, dy)
    if (len < 0.3) continue
    const dir = Math.atan2(dy, dx)
    let turn = dir - heading
    while (turn > Math.PI) turn -= 2 * Math.PI
    while (turn < -Math.PI) turn += 2 * Math.PI
    if (Math.abs(turn) < 0.35) {
      pending += len
    } else {
      if (pending > 0.5) steps.push(walk(first, Math.round(pending)))
      first = false
      // On the plan, y points down, so a positive angle is a turn to the right
      steps.push(Math.abs(turn) > 2.5 ? (en ? 'Turn around' : 'استدر للخلف') : turn > 0 ? (en ? 'Turn right' : 'انعطف يميناً') : (en ? 'Turn left' : 'انعطف يساراً'))
      pending = len
    }
    heading = dir
  }
  if (pending > 0.5) steps.push(walk(first, Math.round(pending)))
  steps.push(en ? 'The booth is in front of you' : 'البوث أمامك')
  return steps
}

/** Heading (plan vector) of someone who just walked in through an opening. */
export function inwardHeading(o: Opening) {
  return o.wall === 'bottom' ? { x: 0, y: -1 } : o.wall === 'top' ? { x: 0, y: 1 } : o.wall === 'left' ? { x: 1, y: 0 } : { x: -1, y: 0 }
}
