'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { Crosshair, Footprints, Map as MapIcon, Navigation, RotateCcw } from 'lucide-react'
import {
  SERVICE_INFO, boothApproach, buildNavGrid, describePath, findPath, inwardHeading, openingLabel, openingPoint, serviceLabel,
  type HallBooth, type HallLayout, type Opening,
} from '@/lib/hall-layout'
import { dirOf, fmtSAR, tr } from '@/lib/i18n'
import { useLang } from '@/lib/use-lang'

export type Hall3DScene = {
  hallW: number
  hallH: number
  layout: HallLayout
  background?: { url: string | null; opacity: number }
  booths: HallBooth[]
}

type Props = {
  scene: Hall3DScene
  highlightBoothIds?: string[]
  selectedBoothId?: string | null
  onSelect?: (boothId: string) => void
  className?: string
}

const STATUS = {
  available: { carpet: 0xd9f2e3, accent: 0x16a34a, label: 'متاح', labelEn: 'Available', dot: '#16A34A' },
  pending: { carpet: 0xfdf0cf, accent: 0xd97706, label: 'قيد المراجعة', labelEn: 'Under review', dot: '#D97706' },
  booked: { carpet: 0xe2e8f0, accent: 0x64748b, label: 'محجوز', labelEn: 'Booked', dot: '#64748B' },
  unavailable: { carpet: 0xf1f5f9, accent: 0x94a3b8, label: 'غير متاح', labelEn: 'Unavailable', dot: '#94A3B8' },
} as const
const MINE = { carpet: 0xffd9d3, accent: 0xff6d5c }
const EYE = 1.65

function label(html: string, className: string) {
  const div = document.createElement('div')
  div.className = className
  div.innerHTML = html
  return new CSS2DObject(div)
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export default function Hall3D({ scene: data, highlightBoothIds = [], selectedBoothId, onSelect, className }: Props) {
  const lang = useLang()
  const mountRef = useRef<HTMLDivElement>(null)
  const api = useRef<{ focus: (id: string) => void; reset: () => void; setWalk: (on: boolean) => void; guide: () => void; joy: (x: number, y: number) => void } | null>(null)
  const onSelectRef = useRef(onSelect)
  const [walk, setWalk] = useState(false)
  const [steps, setSteps] = useState<string[] | null>(null)
  const [webglOk] = useState(() => {
    if (typeof document === 'undefined') return true
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
  })
  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])

  const mine = useMemo(() => data.booths.find(b => highlightBoothIds.includes(b.id)), [data.booths, highlightBoothIds])
  const highlightKey = highlightBoothIds.join(',')

  // Route from the first entrance to the visitor's booth, along free floor
  const route = useMemo(() => {
    if (!mine) return null
    const entrance = data.layout.openings.find(o => o.kind === 'entrance')
    if (!entrance) return null
    const grid = buildNavGrid(data.hallW, data.hallH, data.booths, data.layout)
    const path = findPath(grid, openingPoint(entrance, data.hallW, data.hallH), boothApproach(mine))
    return path ? { path, entrance, steps: describePath(path, inwardHeading(entrance), lang) } : null
  }, [data, mine, lang])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount || !webglOk || data.booths.length === 0) return
    // The scene works on its own copy, never on the props
    const d = structuredClone(data)
    const routePath = route ? route.path.map(p => ({ ...p })) : null
    const { hallW: W, hallH: H, layout } = d
    const span = Math.max(W, H)
    const wx = (x: number) => x - W / 2
    const wz = (y: number) => y - H / 2
    const highlight = new Set(highlightKey ? highlightKey.split(',') : [])

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.domElement.style.touchAction = 'none'
    mount.appendChild(renderer.domElement)
    const labels = new CSS2DRenderer()
    labels.domElement.className = 'hall3d-labels'
    labels.domElement.style.position = 'absolute'
    labels.domElement.style.inset = '0'
    labels.domElement.style.pointerEvents = 'none'
    // CSS2DRenderer positions labels from the top-left corner; in an RTL page they would anchor to the right
    labels.domElement.dir = 'ltr'
    mount.appendChild(labels.domElement)

    const world = new THREE.Scene()
    world.background = new THREE.Color(0xf3f6fb)
    world.fog = new THREE.Fog(0xf3f6fb, span * 1.8, span * 4.5)
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, span * 12)
    const home = new THREE.Vector3(0, span * 0.78, H / 2 + span * 0.62)
    camera.position.copy(home)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = Math.PI / 2.1
    controls.minDistance = 3
    controls.maxDistance = span * 2.6

    // Light
    world.add(new THREE.HemisphereLight(0xffffff, 0xd9e2ee, 1.25))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6)
    sun.position.set(-span * 0.35, span * 1.1, span * 0.5)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.bias = -0.0004
    Object.assign(sun.shadow.camera, { left: -span * 0.8, right: span * 0.8, top: span * 0.8, bottom: -span * 0.8, far: span * 4 })
    world.add(sun)

    const toDispose: { dispose: () => void }[] = []
    const keep = <T extends { dispose: () => void }>(x: T) => { toDispose.push(x); return x }
    const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }))
    const box = keep(new THREE.BoxGeometry(1, 1, 1))
    const cyl = keep(new THREE.CylinderGeometry(0.5, 0.5, 1, 24))
    const addBox = (parent: THREE.Object3D, m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, shadow = true) => {
      const mesh = new THREE.Mesh(box, m)
      mesh.scale.set(sx, sy, sz)
      mesh.position.set(x, y, z)
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }

    // Floor (and the uploaded plan on top of it, if any)
    const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(span * 6, span * 6)), mat(0xe8edf4))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.02
    ground.receiveShadow = true
    world.add(ground)
    const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(W, H)), mat(0xfafaf7, { roughness: 0.6 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    world.add(floor)
    if (d.background?.url) {
      new THREE.TextureLoader().setCrossOrigin('anonymous').load(d.background.url, tex => {
        tex.colorSpace = THREE.SRGBColorSpace
        keep(tex)
        const plan = new THREE.Mesh(keep(new THREE.PlaneGeometry(W, H)), keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: Math.min(0.5, d.background!.opacity) })))
        plan.rotation.x = -Math.PI / 2
        plan.position.y = 0.006
        world.add(plan)
      })
    }

    // Hall walls with gaps for entrances and exits
    const wallH = 3.2
    const wallMat = mat(0xe9e2d4)
    const wallNear = mat(0xe9e2d4, { transparent: true, opacity: 0.35 })
    const wallsByEdge: Record<string, Opening[]> = { top: [], bottom: [], left: [], right: [] }
    layout.openings.forEach(o => wallsByEdge[o.wall].push(o))
    const buildWall = (edge: 'top' | 'bottom' | 'left' | 'right') => {
      const horizontal = edge === 'top' || edge === 'bottom'
      const len = horizontal ? W : H
      const gaps = wallsByEdge[edge].map(o => [Math.max(0, o.at - o.width / 2), Math.min(len, o.at + o.width / 2)]).sort((a, b) => a[0] - b[0])
      let cur = 0
      const segs: [number, number][] = []
      for (const [a, b] of gaps) { if (a > cur) segs.push([cur, a]); cur = Math.max(cur, b) }
      if (cur < len) segs.push([cur, len])
      for (const [a, b] of segs) {
        const mid = (a + b) / 2, l = b - a
        const m = edge === 'bottom' ? wallNear : wallMat
        if (horizontal) addBox(world, m, l, wallH, 0.25, wx(mid), wallH / 2, wz(edge === 'top' ? 0 : H), edge !== 'bottom')
        else addBox(world, m, 0.25, wallH, l, wx(edge === 'left' ? 0 : W), wallH / 2, wz(mid))
      }
      // Skirting line inside
      if (horizontal) addBox(world, mat(0xc9bfae), W, 0.12, 0.27, 0, 0.06, wz(edge === 'top' ? 0 : H), false)
      else addBox(world, mat(0xc9bfae), 0.27, 0.12, H, wx(edge === 'left' ? 0 : W), 0.06, 0, false)
    }
    ;(['top', 'bottom', 'left', 'right'] as const).forEach(buildWall)

    // Entrances and exits: a gate frame with a label
    for (const o of layout.openings) {
      const color = o.kind === 'entrance' ? 0x0868e9 : 0xff6d5c
      const m = mat(color, { roughness: 0.5 })
      const horizontal = o.wall === 'top' || o.wall === 'bottom'
      const cx = horizontal ? wx(o.at) : wx(o.wall === 'left' ? 0 : W)
      const cz = horizontal ? wz(o.wall === 'top' ? 0 : H) : wz(o.at)
      const g = new THREE.Group()
      g.position.set(cx, 0, cz)
      if (!horizontal) g.rotation.y = Math.PI / 2
      addBox(g, m, 0.3, wallH + 0.4, 0.4, -o.width / 2, (wallH + 0.4) / 2, 0)
      addBox(g, m, 0.3, wallH + 0.4, 0.4, o.width / 2, (wallH + 0.4) / 2, 0)
      addBox(g, m, o.width + 0.3, 0.5, 0.4, 0, wallH + 0.4, 0)
      const name = openingLabel(o, lang)
      const tag = label(`<span>${esc(name)}</span>`, `h3d-pill ${o.kind === 'entrance' ? 'h3d-pill-in' : 'h3d-pill-out'}`)
      tag.position.set(0, wallH + 1.2, 0)
      g.add(tag)
      // Doormat
      const mesh = new THREE.Mesh(box, mat(color, { transparent: true, opacity: 0.18 }))
      mesh.scale.set(o.width, 0.02, 1.6)
      mesh.position.set(0, 0.01, horizontal ? (o.wall === 'bottom' ? -0.9 : 0.9) : (o.wall === 'right' ? -0.9 : 0.9))
      g.add(mesh)
      world.add(g)
    }

    // Aisles: a slightly darker carpet with its name
    const aisleMat = mat(0xdde3ec, { roughness: 0.95 })
    for (const a of layout.aisles) {
      addBox(world, aisleMat, a.w, 0.02, a.h, wx(a.x + a.w / 2), 0.01, wz(a.y + a.h / 2), false)
      if (a.name) {
        const tag = label(`<span>${esc(a.name)}</span>`, 'h3d-pill h3d-pill-aisle')
        tag.position.set(wx(a.x + a.w / 2), 0.25, wz(a.y + a.h / 2))
        world.add(tag)
      }
    }

    // Hall services
    for (const s of layout.services) {
      const info = SERVICE_INFO[s.type]
      const color = new THREE.Color(info.color).getHex()
      const g = new THREE.Group()
      g.position.set(wx(s.x + s.w / 2), 0, wz(s.y + s.h / 2))
      const tint = mat(color, { roughness: 0.6 })
      const light = mat(new THREE.Color(info.color).lerp(new THREE.Color(0xffffff), 0.75).getHex())
      if (s.type === 'column') {
        const c = new THREE.Mesh(cyl, mat(0xd6d0c4))
        c.scale.set(s.w, wallH, s.w)
        c.position.y = wallH / 2
        c.castShadow = true
        g.add(c)
      } else if (s.type === 'stage') {
        addBox(g, tint, s.w, 0.6, s.h, 0, 0.3, 0)
        addBox(g, mat(0x1e1b4b), s.w, 2.8, 0.15, 0, 2, -s.h / 2 + 0.1)
        addBox(g, light, s.w * 0.6, 1.4, 0.05, 0, 2.2, -s.h / 2 + 0.2, false)
      } else if (s.type === 'wc' || s.type === 'storage') {
        addBox(g, light, s.w, 2.6, s.h, 0, 1.3, 0)
        addBox(g, tint, 1, 2.1, 0.06, 0, 1.05, s.h / 2 + 0.02, false)
      } else if (s.type === 'prayer') {
        addBox(g, mat(0x2f7a55, { roughness: 1 }), s.w, 0.03, s.h, 0, 0.015, 0, false)
        addBox(g, light, s.w, 1.2, 0.08, 0, 0.6, -s.h / 2)
        addBox(g, light, 0.08, 1.2, s.h, -s.w / 2, 0.6, 0)
        addBox(g, light, 0.08, 1.2, s.h, s.w / 2, 0.6, 0)
      } else if (s.type === 'cafe') {
        addBox(g, tint, s.w * 0.8, 1.05, 0.6, 0, 0.525, -s.h / 2 + 0.5)
        for (let i = 0; i < Math.max(1, Math.floor(s.w / 2.2)); i++) {
          const t = new THREE.Mesh(cyl, mat(0xffffff))
          t.scale.set(0.8, 0.75, 0.8)
          t.position.set(-s.w / 2 + 1.1 + i * 2.2, 0.375, s.h / 4)
          t.castShadow = true
          g.add(t)
        }
      } else {
        addBox(g, tint, s.w, 1.05, s.h * 0.6, 0, 0.525, 0)
      }
      if (s.type !== 'column') {
        const tag = label(`<span>${esc(s.label || serviceLabel(s.type, lang))}</span>`, 'h3d-chip')
        tag.position.set(0, s.type === 'stage' ? 3.8 : 3, 0)
        g.add(tag)
      }
      world.add(g)
    }

    // Booths
    const pickables: THREE.Object3D[] = []
    const panel = mat(0xffffff, { roughness: 0.7 })
    const frame = mat(0xcfd6e0, { roughness: 0.5 })
    const tableTop = mat(0xf8fafc)
    const chairMat = mat(0x334155)
    const boothLabels = new Map<string, HTMLElement>()
    const allLabels: CSS2DObject[] = []
    const pins: THREE.Object3D[] = []
    const pH = 2.5
    for (const b of d.booths) {
      const isMine = highlight.has(b.id)
      const st = STATUS[b.status] || STATUS.available
      const carpetColor = isMine ? MINE.carpet : st.carpet
      const accent = isMine ? MINE.accent : st.accent
      const g = new THREE.Group()
      g.position.set(wx(b.x + b.w / 2), 0, wz(b.y + b.h / 2))
      g.userData.boothId = b.id

      const carpet = addBox(g, mat(carpetColor, { roughness: 1 }), b.w - 0.08, 0.05, b.h - 0.08, 0, 0.025, 0, false)
      carpet.userData.boothId = b.id
      pickables.push(carpet)

      const open = new Set(b.openSides)
      const sides = {
        back: { sx: b.w, sz: 0.08, x: 0, z: -b.h / 2 },
        front: { sx: b.w, sz: 0.08, x: 0, z: b.h / 2 },
        left: { sx: 0.08, sz: b.h, x: -b.w / 2, z: 0 },
        right: { sx: 0.08, sz: b.h, x: b.w / 2, z: 0 },
      } as const
      for (const [side, d] of Object.entries(sides)) {
        if (open.has(side as keyof typeof sides)) {
          // Open side: a header beam in the booth's color on top
          addBox(g, mat(accent, { roughness: 0.4 }), d.sx || 0.08, 0.32, d.sz || 0.08, d.x, pH + 0.16, d.z)
        } else {
          const wall = addBox(g, panel, d.sx, pH, d.sz, d.x, pH / 2, d.z)
          wall.userData.boothId = b.id
          pickables.push(wall)
          addBox(g, frame, d.sx + 0.02, 0.06, d.sz + 0.02, d.x, pH, d.z, false)
        }
      }
      // Corner posts
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBox(g, frame, 0.07, pH + 0.32, 0.07, (px * b.w) / 2, (pH + 0.32) / 2, (pz * b.h) / 2)

      // Furniture: a counter behind the first open side, a small table with two chairs
      const first = b.openSides[0] || 'front'
      const dir = first === 'front' ? [0, 1] : first === 'back' ? [0, -1] : first === 'left' ? [-1, 0] : [1, 0]
      const along = dir[0] === 0 ? b.w : b.h
      const cLen = Math.min(along * 0.55, 2)
      const off = (dir[0] === 0 ? b.h : b.w) / 2 - 0.55
      const counter = addBox(g, mat(0xffffff), dir[0] === 0 ? cLen : 0.5, 1, dir[0] === 0 ? 0.5 : cLen, dir[0] * off, 0.5, dir[1] * off)
      counter.userData.boothId = b.id
      addBox(g, mat(accent, { roughness: 0.4 }), dir[0] === 0 ? cLen : 0.52, 0.18, dir[0] === 0 ? 0.52 : cLen, dir[0] * off, 0.85, dir[1] * off, false)
      if (b.w >= 2.5 && b.h >= 2.5) {
        const t = new THREE.Mesh(cyl, tableTop)
        t.scale.set(0.7, 0.72, 0.7)
        t.position.set(-dir[0] * 0.3, 0.36, -dir[1] * 0.3)
        t.castShadow = true
        g.add(t)
        for (const s of [-1, 1]) {
          const ox = dir[0] === 0 ? s * 0.55 : -dir[0] * 0.3, oz = dir[0] === 0 ? -dir[1] * 0.3 : s * 0.55
          addBox(g, chairMat, 0.4, 0.45, 0.4, ox - dir[0] * 0.25, 0.225, oz - dir[1] * 0.25)
        }
      }

      const card = label(
        `<b>${esc(b.number)}</b><i style="background:${isMine ? '#FF6D5C' : st.dot}"></i><span class="h3d-more">${isMine ? tr(lang, 'بوثك', 'Your booth') : tr(lang, st.label, st.labelEn)}${b.sizeSqm ? ` · ${b.sizeSqm} ${tr(lang, 'م²', 'm²')}` : ''}${b.price && b.status === 'available' ? ` · ${fmtSAR(lang, Math.round(b.price))}` : ''}</span>`,
        `h3d-booth${isMine ? ' h3d-mine' : ''}`
      )
      card.position.set(0, pH + 0.75, 0)
      g.add(card)
      allLabels.push(card)
      boothLabels.set(b.id, card.element)

      if (isMine) {
        const pin = new THREE.Group()
        const pm = mat(MINE.accent, { emissive: MINE.accent, emissiveIntensity: 0.35, roughness: 0.4 })
        const head = new THREE.Mesh(keep(new THREE.SphereGeometry(0.45, 24, 16)), pm)
        head.position.y = 0.9
        const tip = new THREE.Mesh(keep(new THREE.ConeGeometry(0.28, 0.8, 24)), pm)
        tip.rotation.x = Math.PI
        tip.position.y = 0.4
        pin.add(head, tip)
        pin.position.y = pH + 1.6
        pin.userData.baseY = pin.position.y
        g.add(pin)
        pins.push(pin)
        const ring = new THREE.Mesh(keep(new THREE.RingGeometry(Math.max(b.w, b.h) * 0.62, Math.max(b.w, b.h) * 0.7, 48)), keep(new THREE.MeshBasicMaterial({ color: MINE.accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide })))
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.06
        ring.userData.pulse = true
        g.add(ring)
        pins.push(ring)
      }
      world.add(g)
    }

    // Route to the visitor's booth
    let routeLine: THREE.Object3D | null = null
    const routeWorld = routePath?.map(p => new THREE.Vector3(wx(p.x), 0.08, wz(p.y))) || []
    if (routeWorld.length > 1) {
      const curve = new THREE.CurvePath<THREE.Vector3>()
      for (let i = 1; i < routeWorld.length; i++) curve.add(new THREE.LineCurve3(routeWorld[i - 1], routeWorld[i]))
      const tube = new THREE.Mesh(keep(new THREE.TubeGeometry(curve, Math.max(8, routeWorld.length * 8), 0.32, 8, false)), keep(new THREE.MeshBasicMaterial({ color: 0xff6d5c })))
      tube.scale.y = 0.15
      const grp = new THREE.Group()
      grp.add(tube)
      const chevron = new THREE.Shape()
      chevron.moveTo(0, 0.35); chevron.lineTo(0.32, -0.15); chevron.lineTo(0.14, -0.15); chevron.lineTo(0, 0.08); chevron.lineTo(-0.14, -0.15); chevron.lineTo(-0.32, -0.15); chevron.closePath()
      const arrowGeo = keep(new THREE.ShapeGeometry(chevron))
      const arrowMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }))
      const total = curve.getLength()
      for (let d = 1.5; d < total - 0.5; d += 2.5) {
        const t = d / total
        const p = curve.getPointAt(t), tan = curve.getTangentAt(t)
        const a = new THREE.Mesh(arrowGeo, arrowMat)
        a.position.copy(p).setY(0.2)
        // Lay the chevron flat on the floor, pointing along the route
        a.rotation.set(-Math.PI / 2, 0, Math.atan2(-tan.x, -tan.z))
        grp.add(a)
      }
      routeLine = grp
      routeLine.visible = false
      world.add(routeLine)
    }

    // Selection highlight on the label
    const markSelected = (id?: string | null) => boothLabels.forEach((el, k) => el.classList.toggle('h3d-selected', k === id))
    markSelected(selectedBoothId)

    // ── Walk mode ─────────────────────────────────────────────────────────────
    const grid = buildNavGrid(W, H, d.booths, layout, 0.5)
    const free = (x: number, y: number) => {
      if (x < 0.4 || y < 0.4 || x > W - 0.4 || y > H - 0.4) return false
      const c = Math.floor(x / grid.cell), r = Math.floor(y / grid.cell)
      return !grid.blocked[r * grid.cols + c]
    }
    const entrance = layout.openings.find(o => o.kind === 'entrance')!
    const startPos = openingPoint(entrance, W, H, 1.2)
    const startHead = inwardHeading(entrance)
    const walker = { on: false, x: startPos.x, y: startPos.y, yaw: Math.atan2(startHead.y, startHead.x), pitch: -0.05, fwd: 0, turn: 0, auto: null as null | { pts: { x: number; y: number }[]; i: number } }
    const keys = new Set<string>()
    const placeWalker = () => {
      camera.position.set(wx(walker.x), EYE, wz(walker.y))
      const look = new THREE.Vector3(wx(walker.x) + Math.cos(walker.yaw), EYE + Math.tan(walker.pitch), wz(walker.y) + Math.sin(walker.yaw))
      camera.lookAt(look)
    }
    const setWalkMode = (on: boolean) => {
      walker.on = on
      walker.auto = null
      controls.enabled = !on
      camera.fov = on ? 70 : 50
      camera.updateProjectionMatrix()
      world.fog = on ? new THREE.Fog(0xf3f6fb, 18, 60) : new THREE.Fog(0xf3f6fb, span * 1.8, span * 4.5)
      if (on) { walker.x = startPos.x; walker.y = startPos.y; walker.yaw = Math.atan2(startHead.y, startHead.x); placeWalker() }
      else { anim = { from: camera.position.clone(), to: home.clone(), tFrom: controls.target.clone(), tTo: new THREE.Vector3(), t: 0 } }
    }

    // Camera fly-to for the overview
    let anim: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null = null
    const focusBooth = (id: string) => {
      const b = d.booths.find(x => x.id === id)
      if (!b) return
      const t = new THREE.Vector3(wx(b.x + b.w / 2), 1, wz(b.y + b.h / 2))
      anim = { from: camera.position.clone(), to: new THREE.Vector3(t.x, 10, t.z + 11), tFrom: controls.target.clone(), tTo: t, t: 0 }
    }

    api.current = {
      focus: id => { if (walker.on) setWalkMode(false); focusBooth(id) },
      reset: () => { if (walker.on) setWalkMode(false); else anim = { from: camera.position.clone(), to: home.clone(), tFrom: controls.target.clone(), tTo: new THREE.Vector3(), t: 0 } },
      setWalk: setWalkMode,
      guide: () => {
        if (!routePath) return
        if (routeLine) routeLine.visible = true
        if (!walker.on) setWalkMode(true)
        walker.x = routePath![0].x; walker.y = routePath![0].y
        walker.auto = { pts: routePath!, i: 1 }
      },
      joy: (x, y) => { walker.fwd = -y; walker.turn = x },
    }
    if (routeLine) routeLine.visible = true

    // Input
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let down: { x: number; y: number; yaw: number; pitch: number } | null = null
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, yaw: walker.yaw, pitch: walker.pitch } }
    const onMovePtr = (e: PointerEvent) => {
      if (!walker.on || !down) return
      walker.yaw = down.yaw + (e.clientX - down.x) * 0.005
      walker.pitch = Math.max(-0.6, Math.min(0.5, down.pitch - (e.clientY - down.y) * 0.004))
      walker.auto = null
    }
    const onUp = (e: PointerEvent) => {
      const d = down
      down = null
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(pickables, false)[0]
      const id = hit?.object.userData.boothId as string | undefined
      if (id) { markSelected(id); onSelectRef.current?.(id) }
    }
    const onKey = (e: KeyboardEvent) => {
      if (!walker.on) return
      const k = e.key.toLowerCase()
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        e.preventDefault()
        if (e.type === 'keydown') { keys.add(k); walker.auto = null } else keys.delete(k)
      }
    }
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointermove', onMovePtr)
    renderer.domElement.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)

    const resize = () => {
      const w = mount.clientWidth || 1, h = mount.clientHeight || 1
      renderer.setSize(w, h)
      labels.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(mount)

    const clock = new THREE.Clock()
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(clock.getDelta(), 0.05)
      const t = clock.elapsedTime
      for (const p of pins) {
        if (p.userData.pulse) { const s = 1 + 0.12 * Math.sin(t * 3); p.scale.set(s, s, 1) }
        else { p.position.y = p.userData.baseY + 0.2 * Math.sin(t * 2.4); p.rotation.y = t }
      }
      if (walker.on) {
        if (walker.auto) {
          const target = walker.auto.pts[walker.auto.i]
          const dx = target.x - walker.x, dy = target.y - walker.y
          const dist = Math.hypot(dx, dy)
          const want = Math.atan2(dy, dx)
          let dyaw = want - walker.yaw
          while (dyaw > Math.PI) dyaw -= 2 * Math.PI
          while (dyaw < -Math.PI) dyaw += 2 * Math.PI
          walker.yaw += dyaw * Math.min(1, dt * 4)
          const step = Math.min(dist, 1.6 * dt)
          if (Math.abs(dyaw) < 0.6) { walker.x += (dx / (dist || 1)) * step; walker.y += (dy / (dist || 1)) * step }
          if (dist < 0.15) {
            walker.auto.i++
            if (walker.auto.i >= walker.auto.pts.length) {
              // Arrived: face the booth
              if (mine) walker.yaw = Math.atan2(mine.y + mine.h / 2 - walker.y, mine.x + mine.w / 2 - walker.x)
              walker.auto = null
            }
          }
        } else {
          const f = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0) + walker.fwd
          const r = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0) + walker.turn
          // Screen right is a turn to the right when walking
          walker.yaw += r * dt * 1.6
          if (f) {
            const nx = walker.x + Math.cos(walker.yaw) * f * dt * 2.2
            const ny = walker.y + Math.sin(walker.yaw) * f * dt * 2.2
            if (free(nx, walker.y)) walker.x = nx
            if (free(walker.x, ny)) walker.y = ny
          }
        }
        placeWalker()
        // Only nearby booth cards while walking, so far ones behind walls don't crowd the view
        const tmp = new THREE.Vector3()
        for (const l of allLabels) l.visible = l.getWorldPosition(tmp).distanceTo(camera.position) < 15 || l.element.classList.contains('h3d-mine')
      } else {
        for (const l of allLabels) l.visible = true
        if (anim) {
          anim.t = Math.min(1, anim.t + dt * 1.6)
          const e = 1 - Math.pow(1 - anim.t, 3)
          camera.position.lerpVectors(anim.from, anim.to, e)
          controls.target.lerpVectors(anim.tFrom, anim.tTo, e)
          if (anim.t >= 1) anim = null
        }
        controls.update()
      }
      renderer.render(world, camera)
      labels.render(world, camera)
    }
    loop()
    if (mine) setTimeout(() => focusBooth(mine.id), 500)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointermove', onMovePtr)
      renderer.domElement.removeEventListener('pointerup', onUp)
      controls.dispose()
      toDispose.forEach(d => d.dispose())
      renderer.dispose()
      mount.innerHTML = ''
      api.current = null
    }
    // selectedBoothId only seeds the highlight; taps update it directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, highlightKey, route, mine, webglOk, lang])

  // Joystick for phones (walk mode)
  const joyRef = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const joyMove = (e: React.PointerEvent) => {
    if (!(e.buttons & 1) && e.pointerType === 'mouse') return
    const r = joyRef.current!.getBoundingClientRect()
    const x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)))
    const y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)))
    setKnob({ x, y })
    api.current?.joy(x, y)
  }
  const joyEnd = () => { setKnob({ x: 0, y: 0 }); api.current?.joy(0, 0) }

  if (!webglOk) {
    return <div className={`flex items-center justify-center bg-slate-50 p-6 text-center text-sm text-slate-500 ${className || ''}`}>{tr(lang, 'جهازك ما يدعم العرض الثلاثي الأبعاد. استخدم المخطط العادي.', 'Your device can’t show the 3D view. Use the regular plan instead.')}</div>
  }

  const btn = 'pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold shadow-md'
  return (
    <div className={`relative overflow-hidden ${className || ''}`} dir={dirOf(lang)}>
      <style>{`
        .hall3d-labels>div{left:0;top:0}
        .h3d-booth{display:flex;direction:${dirOf(lang)};align-items:center;gap:5px;background:rgba(255,255,255,.95);border:1px solid #E2E8F0;border-radius:10px;padding:3px 8px;font:700 12px Alexandria,Tahoma,sans-serif;color:#102E70;box-shadow:0 2px 8px rgba(16,46,112,.12);white-space:nowrap;transform:translateY(-4px)}
        .h3d-booth i{width:7px;height:7px;border-radius:9px;display:inline-block}
        .h3d-booth .h3d-more{display:none;font-weight:600;color:#475569;font-size:11px}
        .h3d-booth.h3d-selected,.h3d-booth.h3d-mine{border-color:#0868E9;box-shadow:0 4px 14px rgba(8,104,233,.25)}
        .h3d-booth.h3d-selected .h3d-more,.h3d-booth.h3d-mine .h3d-more{display:inline}
        .h3d-booth.h3d-mine{border-color:#FF6D5C;background:#FFF5F3}
        .h3d-pill{padding:4px 12px;border-radius:999px;font:700 12px Alexandria,Tahoma,sans-serif;color:#fff;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.15)}
        .h3d-pill-in{background:#0868E9}.h3d-pill-out{background:#FF6D5C}
        .h3d-pill-aisle{background:rgba(16,46,112,.82);font-size:11px;padding:3px 10px}
        .h3d-chip{background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:3px 8px;font:700 11px Alexandria,Tahoma,sans-serif;color:#334155;white-space:nowrap}
      `}</style>
      <div ref={mountRef} className="absolute inset-0" role="img" aria-label={tr(lang, 'القاعة ثلاثية الأبعاد', '3D view of the hall')} />

      {/* Directions */}
      {mine && route && steps && (
        <div className="absolute inset-x-3 top-3 z-10 max-w-sm rounded-2xl bg-white/95 p-3 text-xs shadow-lg backdrop-blur sm:start-3 sm:end-auto">
          <div className="mb-1.5 flex items-center justify-between">
            <b className="text-[#102E70]">{tr(lang, 'الطريق لبوث', 'Route to booth')} {mine.number}</b>
            <button type="button" onClick={() => setSteps(null)} className="text-slate-400" aria-label={tr(lang, 'إخفاء', 'Hide')}>✕</button>
          </div>
          <ol className="list-inside list-decimal space-y-0.5 text-slate-600">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
      )}

      {/* Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-between gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          {mine && route && (
            <button type="button" className={`${btn} bg-[#FF6D5C] text-white`} onClick={() => { setWalk(true); setSteps(route.steps); api.current?.guide() }}>
              <Navigation size={15} />{tr(lang, 'دُلّني على بوثي', 'Guide me to my booth')}
            </button>
          )}
          {mine && !walk && (
            <button type="button" className={`${btn} bg-white text-[#FF6D5C]`} onClick={() => api.current?.focus(mine.id)}><Crosshair size={15} />{tr(lang, 'موقعي', 'My spot')}</button>
          )}
          <button type="button" className={`${btn} ${walk ? 'bg-white text-[#102E70]' : 'bg-[#0868E9] text-white'}`} onClick={() => { const on = !walk; setWalk(on); api.current?.setWalk(on) }}>
            {walk ? <><MapIcon size={15} />{tr(lang, 'عرض من الأعلى', 'Top view')}</> : <><Footprints size={15} />{tr(lang, 'تجوّل داخل القاعة', 'Walk around the hall')}</>}
          </button>
          {!walk && <button type="button" className={`${btn} w-10 justify-center bg-white px-0 text-slate-600`} aria-label={tr(lang, 'إعادة المنظر', 'Reset view')} onClick={() => api.current?.reset()}><RotateCcw size={15} /></button>}
        </div>
        {walk && (
          <div ref={joyRef} className="pointer-events-auto relative h-28 w-28 touch-none rounded-full bg-white/70 shadow-lg ring-1 ring-slate-200 backdrop-blur"
            onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); joyMove(e) }} onPointerMove={joyMove} onPointerUp={joyEnd} onPointerCancel={joyEnd} aria-label={tr(lang, 'عصا التحكم بالمشي', 'Walking joystick')}>
            <span className="absolute h-11 w-11 rounded-full bg-[#0868E9] shadow" style={{ left: `calc(50% - 22px + ${knob.x * 34}px)`, top: `calc(50% - 22px + ${knob.y * 34}px)` }} />
          </div>
        )}
      </div>
      <p className="pointer-events-none absolute end-3 top-3 z-10 hidden rounded-lg bg-white/85 px-2 py-1 text-[11px] text-slate-500 sm:block">
        {walk
          ? tr(lang, 'الأسهم أو W A S D للمشي · اسحب للالتفات', 'Arrow keys or W A S D to walk · drag to look around')
          : tr(lang, 'اسحب للتدوير · قرّب بالعجلة أو بإصبعين · اضغط بوث', 'Drag to rotate · zoom with the wheel or two fingers · tap a booth')}
      </p>
    </div>
  )
}
