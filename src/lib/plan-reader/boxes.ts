/**
 * Finds booth boxes in a hall plan image, without AI: the plan's lines are dark, so every
 * closed light area surrounded by lines is a room. Small, rectangular rooms are booth candidates.
 * Works best on plans drawn by a computer (clear lines); text inside a booth is fine.
 */

export type Pixels = { width: number; height: number; data: Uint8ClampedArray | Uint8Array } // RGBA
export type Box = { x: number; y: number; w: number; h: number }

/** Luminance 0–255 for every pixel. */
export function toGray(img: Pixels): Uint8Array {
  const g = new Uint8Array(img.width * img.height)
  for (let i = 0, p = 0; i < g.length; i++, p += 4) {
    const a = img.data[p + 3] / 255
    // Transparent pixels count as white paper
    g[i] = Math.round((0.299 * img.data[p] + 0.587 * img.data[p + 1] + 0.114 * img.data[p + 2]) * a + 255 * (1 - a))
  }
  return g
}

/** Otsu's threshold: the gray level that best splits ink from paper. */
export function otsu(gray: Uint8Array): number {
  const hist = new Array(256).fill(0)
  for (const v of gray) hist[v]++
  const total = gray.length
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * hist[i]
  let sumB = 0, wB = 0, best = 0, threshold = 128
  for (let t = 0; t < 256; t++) {
    wB += hist[t]
    if (!wB) continue
    const wF = total - wB
    if (!wF) break
    sumB += t * hist[t]
    const mB = sumB / wB, mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) ** 2
    if (between > best) { best = between; threshold = t }
  }
  return threshold
}

/** Ink cutoff: Otsu's level, but never so light that pale booth colors count as ink. */
export function inkThreshold(gray: Uint8Array): number {
  return Math.min(otsu(gray), 170)
}

/** Dark pixels (lines and text) as 1. A light-colored fill stays paper. */
export function inkMask(gray: Uint8Array, threshold: number): Uint8Array {
  const m = new Uint8Array(gray.length)
  for (let i = 0; i < gray.length; i++) m[i] = gray[i] <= threshold ? 1 : 0
  return m
}

/** Thickens ink by r pixels so small gaps in lines don't merge two rooms. */
export function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return mask
  const tmp = new Uint8Array(mask.length), out = new Uint8Array(mask.length)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let on = 0
      for (let d = -r; d <= r && !on; d++) { const xx = x + d; if (xx >= 0 && xx < w && mask[y * w + xx]) on = 1 }
      tmp[y * w + x] = on
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let on = 0
      for (let d = -r; d <= r && !on; d++) { const yy = y + d; if (yy >= 0 && yy < h && tmp[yy * w + x]) on = 1 }
      out[y * w + x] = on
    }
  }
  return out
}

type Region = Box & { area: number; touchesEdge: boolean }

/** Every closed light area (4-connected), with its bounding box and size. */
export function lightRegions(mask: Uint8Array, w: number, h: number): Region[] {
  const label = new Int32Array(mask.length).fill(-1)
  const queue = new Int32Array(mask.length)
  const regions: Region[] = []
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] || label[start] !== -1) continue
    const id = regions.length
    let head = 0, tail = 0
    queue[tail++] = start; label[start] = id
    let minX = w, minY = h, maxX = 0, maxY = 0, area = 0, edge = false
    while (head < tail) {
      const i = queue[head++]
      const x = i % w, y = (i - x) / w
      area++
      if (x < minX) minX = x; if (x > maxX) maxX = x
      if (y < minY) minY = y; if (y > maxY) maxY = y
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true
      if (x > 0 && !mask[i - 1] && label[i - 1] === -1) { label[i - 1] = id; queue[tail++] = i - 1 }
      if (x < w - 1 && !mask[i + 1] && label[i + 1] === -1) { label[i + 1] = id; queue[tail++] = i + 1 }
      if (y > 0 && !mask[i - w] && label[i - w] === -1) { label[i - w] = id; queue[tail++] = i - w }
      if (y < h - 1 && !mask[i + w] && label[i + w] === -1) { label[i + w] = id; queue[tail++] = i + w }
    }
    regions.push({ x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, area, touchesEdge: edge })
  }
  return regions
}

export type FindBoxesOptions = {
  /** Smallest booth side, as a share of the image's shorter side (default 1.5%) */
  minSide?: number
  /** Largest booth, as a share of the image area (default 20%) */
  maxArea?: number
  /** How much of its bounding box a room must fill to count as a rectangle (default 0.6; text makes holes) */
  minFill?: number
  /** Gap closing, in pixels (default 1) */
  closeGaps?: number
}

/**
 * A room's light inside, grown to the middle of the wall lines around it, so booth sizes match
 * the drawing (two booths sharing a line meet in its middle).
 */
function toWallCentres(b: Box, ink: Uint8Array, w: number, h: number): Box {
  const run = (x: number, y: number, dx: number, dy: number) => {
    let n = 0
    while (n < 16) {
      const xx = x + dx * (n + 1), yy = y + dy * (n + 1)
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || !ink[yy * w + xx]) break
      n++
    }
    return n
  }
  // Wall thickness on each side, sampled at a few points along it (text can touch one)
  const side = (pts: Array<[number, number]>, dx: number, dy: number) => {
    const runs = pts.map(([x, y]) => run(x, y, dx, dy)).sort((a, c) => a - c)
    return runs[Math.floor(runs.length / 2)] / 2
  }
  const xs = [0.25, 0.5, 0.75].map(f => Math.round(b.x + b.w * f))
  const ys = [0.25, 0.5, 0.75].map(f => Math.round(b.y + b.h * f))
  const left = side(ys.map(y => [b.x, y]), -1, 0), right = side(ys.map(y => [b.x + b.w - 1, y]), 1, 0)
  const top = side(xs.map(x => [x, b.y]), 0, -1), bottom = side(xs.map(x => [x, b.y + b.h - 1]), 0, 1)
  return { x: b.x - left, y: b.y - top, w: b.w + left + right, h: b.h + top + bottom }
}

/** Booth-shaped rooms in the plan, top-to-bottom then left-to-right. */
export function findBoothBoxes(img: Pixels, opts: FindBoxesOptions = {}): Box[] {
  const { width: w, height: h } = img
  const gray = toGray(img)
  const raw = inkMask(gray, inkThreshold(gray))
  const mask = dilate(raw, w, h, opts.closeGaps ?? 1)
  const minSide = Math.max(10, Math.round(Math.min(w, h) * (opts.minSide ?? 0.015)))
  const maxArea = w * h * (opts.maxArea ?? 0.2)
  const minFill = opts.minFill ?? 0.6
  const pad = (opts.closeGaps ?? 1) // give back what dilation took from each side
  const boxes = lightRegions(mask, w, h)
    .filter(r => !r.touchesEdge)
    .filter(r => r.w >= minSide && r.h >= minSide)
    .filter(r => r.w * r.h <= maxArea)
    .filter(r => r.area / (r.w * r.h) >= minFill)
    .filter(r => Math.max(r.w / r.h, r.h / r.w) <= 8)
    .map(r => toWallCentres({ x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad }, raw, w, h))
  // Rows first (with tolerance), then left to right
  const rowTol = minSide / 2
  return boxes.sort((a, b) => (Math.abs(a.y - b.y) > rowTol ? a.y - b.y : a.x - b.x))
}

/** Bounding box of all ink: usually the hall's outer walls. */
export function inkBounds(img: Pixels): Box | null {
  const gray = toGray(img)
  const t = inkThreshold(gray)
  let minX = img.width, minY = img.height, maxX = -1, maxY = -1
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (gray[y * img.width + x] <= t) {
        if (x < minX) minX = x; if (x > maxX) maxX = x
        if (y < minY) minY = y; if (y > maxY) maxY = y
      }
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/**
 * A clean copy of one area for the text reader: cut out, enlarged (small text reads badly),
 * turned to pure black on white (colored fills and noise vanish), with a white margin.
 */
export function cleanCrop(img: Pixels, box: Box, opts: { targetHeight?: number; margin?: number; threshold?: number } = {}): Pixels {
  const gray = toGray(img)
  const t = opts.threshold ?? inkThreshold(gray)
  const inset = 3 // skip the booth's own border lines
  const x0 = Math.max(0, Math.round(box.x + inset)), y0 = Math.max(0, Math.round(box.y + inset))
  const x1 = Math.min(img.width, Math.round(box.x + box.w - inset)), y1 = Math.min(img.height, Math.round(box.y + box.h - inset))
  const cw = Math.max(1, x1 - x0), ch = Math.max(1, y1 - y0)
  const scale = Math.min(4, Math.max(1, (opts.targetHeight ?? 160) / ch))
  const margin = opts.margin ?? 20
  const W = Math.round(cw * scale) + 2 * margin, H = Math.round(ch * scale) + 2 * margin
  const data = new Uint8ClampedArray(W * H * 4).fill(255)
  // Smooth (bilinear) enlargement first, then black/white: keeps letter shapes clean
  const at = (x: number, y: number) => gray[Math.min(img.height - 1, Math.max(0, y)) * img.width + Math.min(img.width - 1, Math.max(0, x))]
  for (let y = 0; y < H - 2 * margin; y++) {
    const fy = y0 + (y + 0.5) / scale - 0.5, iy = Math.floor(fy), dy = fy - iy
    for (let x = 0; x < W - 2 * margin; x++) {
      const fx = x0 + (x + 0.5) / scale - 0.5, ix = Math.floor(fx), dx = fx - ix
      const g = at(ix, iy) * (1 - dx) * (1 - dy) + at(ix + 1, iy) * dx * (1 - dy) + at(ix, iy + 1) * (1 - dx) * dy + at(ix + 1, iy + 1) * dx * dy
      const v = g <= t ? 0 : 255
      const p = ((y + margin) * W + (x + margin)) * 4
      data[p] = data[p + 1] = data[p + 2] = v
    }
  }
  return { width: W, height: H, data }
}

/** The whole image as pure black on white. */
export function cleanPage(img: Pixels): Pixels {
  return cleanCrop(img, { x: -3, y: -3, w: img.width + 6, h: img.height + 6 }, { targetHeight: img.height, margin: 0 })
}
