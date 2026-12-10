'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Crosshair, RotateCcw } from 'lucide-react'
import type { BoothData } from '@/app/actions/bookings'
import { buildLayout } from '@/lib/booth-layout'

/**
 * 3D view of the exhibition hall. Booths come from the same data as the 2D plan
 * (meters in the hall's coordinate system, main entrance in the middle of the bottom edge).
 * The visitor's own booths are marked with a pin and get walking directions from the entrance.
 */

type Props = {
  booths: BoothData[]
  highlightBoothIds?: string[]
  selectedBoothId?: string | null
  onSelect?: (booth: BoothData) => void
  className?: string
}

const COLORS: Record<BoothData['status'], number> = {
  available: 0x22c55e,
  pending: 0xf59e0b,
  booked: 0x94a3b8,
  unavailable: 0xcbd5e1,
}
const MINE = 0xff6d5c
const BRAND = 0x0868e9

function textSprite(text: string, opts: { color?: string; bg?: string; size?: number } = {}) {
  const size = opts.size ?? 48
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = `bold ${size}px Alexandria, Tahoma, sans-serif`
  const w = Math.ceil(ctx.measureText(text).width) + size
  canvas.width = w
  canvas.height = Math.ceil(size * 1.6)
  ctx.font = `bold ${size}px Alexandria, Tahoma, sans-serif`
  if (opts.bg) {
    ctx.fillStyle = opts.bg
    const r = canvas.height / 2
    ctx.beginPath()
    ctx.roundRect(0, 0, canvas.width, canvas.height, r)
    ctx.fill()
  }
  ctx.fillStyle = opts.color ?? '#102E70'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.direction = 'rtl'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }))
  const scale = 0.012 * (size / 48)
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1)
  sprite.renderOrder = 10
  return sprite
}

export default function Booth3DView({ booths, highlightBoothIds = [], selectedBoothId, onSelect, className }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<{ focus: (id: string) => void; reset: () => void } | null>(null)
  const onSelectRef = useRef(onSelect)
  // The component is client-only (loaded with ssr: false), so this runs in the browser
  const [webglError] = useState(() => {
    try {
      const c = document.createElement('canvas')
      return !(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      return true
    }
  })

  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])

  const layout = useMemo(() => buildLayout(booths), [booths])
  const highlightKey = highlightBoothIds.join(',')
  const mineFirst = highlightBoothIds.find(id => booths.some(b => b.id === id))

  useEffect(() => {
    const mount = mountRef.current
    if (!mount || booths.length === 0 || webglError) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.touchAction = 'none'

    const { hallW, hallD, items } = layout
    const span = Math.max(hallW, hallD)
    const highlight = new Set(highlightKey ? highlightKey.split(',') : [])

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xeef4fc)
    scene.fog = new THREE.Fog(0xeef4fc, span * 1.6, span * 4)

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, span * 10)
    const home = new THREE.Vector3(0, span * 0.85, hallD / 2 + span * 0.75)
    camera.position.copy(home)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = Math.PI / 2.15
    controls.minDistance = 4
    controls.maxDistance = span * 2.5
    controls.target.set(0, 0, 0)
    controls.update()

    // Light
    scene.add(new THREE.HemisphereLight(0xffffff, 0xdbe7f7, 1.6))
    const sun = new THREE.DirectionalLight(0xffffff, 1.4)
    sun.position.set(-span * 0.4, span, span * 0.6)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera as THREE.OrthographicCamera
    sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.far = span * 4
    scene.add(sun)

    const disposables: { dispose: () => void }[] = []
    const track = <T extends { dispose: () => void }>(x: T) => { disposables.push(x); return x }

    // Hall floor, grid (1 m) and low perimeter walls
    const floor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(hallW, hallD)),
      track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }))
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
    const grid = new THREE.GridHelper(span, Math.round(span), 0xd6e2f2, 0xe8eff8)
    grid.position.y = 0.005
    grid.scale.set(hallW / span, 1, hallD / span)
    scene.add(grid)

    const wallMat = track(new THREE.MeshStandardMaterial({ color: 0xc7d6ea, transparent: true, opacity: 0.55 }))
    const wallH = 1.2
    const entranceW = Math.min(6, hallW * 0.3)
    const addWall = (w: number, x: number, z: number, ry = 0) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, wallH, 0.2)), wallMat)
      m.position.set(x, wallH / 2, z)
      m.rotation.y = ry
      scene.add(m)
    }
    addWall(hallW, 0, -hallD / 2)
    addWall(hallD, -hallW / 2, 0, Math.PI / 2)
    addWall(hallD, hallW / 2, 0, Math.PI / 2)
    const side = (hallW - entranceW) / 2
    addWall(side, -hallW / 2 + side / 2, hallD / 2)
    addWall(side, hallW / 2 - side / 2, hallD / 2)

    // Main entrance gate
    const gateMat = track(new THREE.MeshStandardMaterial({ color: BRAND }))
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 3, 0.3)), gateMat)
      post.position.set((sx * entranceW) / 2, 1.5, hallD / 2)
      post.castShadow = true
      scene.add(post)
    }
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(entranceW + 0.3, 0.4, 0.3)), gateMat)
    beam.position.set(0, 3, hallD / 2)
    scene.add(beam)
    const gateLabel = textSprite('المدخل الرئيسي', { color: '#ffffff', bg: '#0868E9', size: 40 })
    gateLabel.position.set(0, 3.9, hallD / 2)
    scene.add(gateLabel)

    // Booths: floor slab, back wall and side walls, number label
    const pickables: THREE.Object3D[] = []
    const byId = new Map<string, THREE.Group>()
    const pins: THREE.Group[] = []
    const slabGeo = track(new THREE.BoxGeometry(1, 0.12, 1))
    const panelGeo = track(new THREE.BoxGeometry(1, 1, 1))
    const panelMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }))

    for (const it of items) {
      const mine = highlight.has(it.booth.id)
      const color = mine ? MINE : COLORS[it.booth.status] ?? COLORS.available
      const g = new THREE.Group()
      g.position.set(it.cx, 0, it.cz)
      g.rotation.y = -it.rot
      g.userData.boothId = it.booth.id

      const slabMat = track(new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: mine ? MINE : 0x000000, emissiveIntensity: mine ? 0.25 : 0 }))
      const slab = new THREE.Mesh(slabGeo, slabMat)
      slab.scale.set(it.w * 0.96, 1, it.d * 0.96)
      slab.position.y = 0.06
      slab.receiveShadow = true
      slab.userData.boothId = it.booth.id
      g.add(slab)
      pickables.push(slab)

      const h = 2.4
      const back = new THREE.Mesh(panelGeo, panelMat)
      back.scale.set(it.w * 0.96, h, 0.08)
      back.position.set(0, h / 2, -it.d * 0.48)
      back.castShadow = true
      back.userData.boothId = it.booth.id
      g.add(back)
      pickables.push(back)
      for (const sx of [-1, 1]) {
        const wall = new THREE.Mesh(panelGeo, panelMat)
        wall.scale.set(0.06, h * 0.45, it.d * 0.5)
        wall.position.set((sx * it.w * 0.96) / 2, (h * 0.45) / 2, -it.d * 0.23)
        wall.castShadow = true
        g.add(wall)
      }
      // Colored fascia strip on top of the back wall
      const fascia = new THREE.Mesh(panelGeo, slabMat)
      fascia.scale.set(it.w * 0.96, 0.3, 0.1)
      fascia.position.set(0, h + 0.15, -it.d * 0.48)
      g.add(fascia)

      const label = textSprite(it.booth.number, { color: '#102E70', bg: 'rgba(255,255,255,0.92)', size: 44 })
      label.position.set(0, h + 0.9, -it.d * 0.3)
      g.add(label)

      if (mine) {
        const pin = new THREE.Group()
        const pinMat = track(new THREE.MeshStandardMaterial({ color: MINE, emissive: MINE, emissiveIntensity: 0.4 }))
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.55, 24, 16)), pinMat)
        head.position.y = 1.2
        const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.35, 1, 24)), pinMat)
        tip.rotation.x = Math.PI
        tip.position.y = 0.5
        pin.add(head, tip)
        const tag = textSprite('موقعك', { color: '#ffffff', bg: '#FF6D5C', size: 40 })
        tag.position.y = 2.2
        pin.add(tag)
        pin.position.set(0, h + 1.4, 0)
        g.add(pin)
        pins.push(pin)

        const ring = new THREE.Mesh(
          track(new THREE.RingGeometry(Math.max(it.w, it.d) * 0.6, Math.max(it.w, it.d) * 0.68, 48)),
          track(new THREE.MeshBasicMaterial({ color: MINE, transparent: true, opacity: 0.6, side: THREE.DoubleSide }))
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.02
        ring.userData.pulse = true
        g.add(ring)
        pins.push(ring as unknown as THREE.Group)
      }

      byId.set(it.booth.id, g)
      scene.add(g)
    }

    // Selection outline
    const outline = new THREE.LineSegments(
      track(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 2.6, 1))),
      track(new THREE.LineBasicMaterial({ color: BRAND }))
    )
    outline.visible = false
    scene.add(outline)
    const showSelection = (id?: string | null) => {
      const it = id ? items.find(i => i.booth.id === id) : undefined
      if (!it) { outline.visible = false; return }
      outline.visible = true
      outline.position.set(it.cx, 1.3, it.cz)
      outline.rotation.y = -it.rot
      outline.scale.set(it.w, 1, it.d)
    }
    showSelection(selectedBoothId)

    // Camera moves
    let anim: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null = null
    const flyTo = (pos: THREE.Vector3, target: THREE.Vector3) => {
      anim = { from: camera.position.clone(), to: pos, tFrom: controls.target.clone(), tTo: target, t: 0 }
    }
    apiRef.current = {
      focus: (id: string) => {
        const it = items.find(i => i.booth.id === id)
        if (!it) return
        const target = new THREE.Vector3(it.cx, 1, it.cz)
        // Look from the entrance side so left/right match the visitor's view
        flyTo(new THREE.Vector3(it.cx, 9, it.cz + 12), target)
      },
      reset: () => flyTo(home.clone(), new THREE.Vector3(0, 0, 0)),
    }

    // Tap to select (ignore drags)
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return }
      down = null
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(pickables, false)[0]
      const id = hit?.object.userData.boothId as string | undefined
      const booth = id ? booths.find(b => b.id === id) : undefined
      if (booth) {
        showSelection(booth.id)
        onSelectRef.current?.(booth)
      }
    }
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointerup', onUp)

    // Size
    const resize = () => {
      const w = mount.clientWidth || 1
      const h = mount.clientHeight || 1
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(mount)

    // Loop
    const clock = new THREE.Clock()
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const t = clock.getElapsedTime()
      for (const p of pins) {
        if (p.userData.pulse) {
          const s = 1 + 0.15 * Math.sin(t * 3)
          p.scale.set(s, s, 1)
        } else {
          p.position.y = 3.8 + 0.25 * Math.sin(t * 2.5)
          p.rotation.y = t * 0.8
        }
      }
      if (anim) {
        anim.t = Math.min(1, anim.t + 0.025)
        const e = 1 - Math.pow(1 - anim.t, 3)
        camera.position.lerpVectors(anim.from, anim.to, e)
        controls.target.lerpVectors(anim.tFrom, anim.tTo, e)
        if (anim.t >= 1) anim = null
      }
      controls.update()
      renderer.render(scene, camera)
    }
    loop()

    if (mineFirst) setTimeout(() => apiRef.current?.focus(mineFirst), 600)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointerup', onUp)
      controls.dispose()
      scene.traverse(o => {
        if (o instanceof THREE.Sprite) {
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
      disposables.forEach(d => d.dispose())
      renderer.dispose()
      mount.removeChild(renderer.domElement)
      apiRef.current = null
    }
    // selectedBoothId is applied on creation only; later taps update the outline directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, highlightKey, booths, mineFirst, webglError])

  if (webglError) {
    return (
      <div className={`flex items-center justify-center bg-slate-50 p-6 text-center text-sm text-slate-500 ${className || ''}`}>
        جهازك ما يدعم العرض الثلاثي الأبعاد. استخدم المخطط العادي.
      </div>
    )
  }

  return (
    <div className={`relative ${className || ''}`}>
      <div ref={mountRef} className="absolute inset-0" aria-label="مخطط القاعة ثلاثي الأبعاد" role="img" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
        <div className="pointer-events-auto flex flex-wrap gap-1.5 rounded-xl bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm backdrop-blur">
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#22c55e]" />متاح</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#f59e0b]" />قيد المراجعة</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#94a3b8]" />محجوز</span>
          {highlightBoothIds.length > 0 && <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#FF6D5C]" />بوثك</span>}
        </div>
        <div className="pointer-events-auto flex gap-1.5">
          {mineFirst && (
            <button type="button" onClick={() => apiRef.current?.focus(mineFirst)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FF6D5C] px-3 text-xs font-bold text-white shadow-md">
              <Crosshair size={15} />موقعي
            </button>
          )}
          <button type="button" onClick={() => apiRef.current?.reset()} aria-label="إعادة المنظر"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-600 shadow-md">
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <p className="pointer-events-none absolute right-3 top-3 rounded-lg bg-white/85 px-2 py-1 text-[11px] text-slate-500 backdrop-blur">
        اسحب للتدوير · قرّب بإصبعين أو بالعجلة
      </p>
    </div>
  )
}
