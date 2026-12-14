import { describe, expect, it } from 'vitest'
import { cleanCrop, findBoothBoxes, type Pixels } from '@/lib/plan-reader/boxes'
import { cleanLabel, fixRows, parseBoothText, type BoxRead } from '@/lib/plan-reader/parse'
import { readPlan } from '@/lib/plan-reader/read'

/** A white image with black rectangles drawn as 2px outlines. */
function drawPlan(w: number, h: number, rects: Array<[number, number, number, number]>): Pixels {
  const data = new Uint8ClampedArray(w * h * 4).fill(255)
  const ink = (x: number, y: number) => { const p = (y * w + x) * 4; data[p] = data[p + 1] = data[p + 2] = 0 }
  for (const [x, y, rw, rh] of rects) {
    for (let t = 0; t < 2; t++) {
      for (let i = x; i < x + rw; i++) { ink(i, y + t); ink(i, y + rh - 1 - t) }
      for (let j = y; j < y + rh; j++) { ink(x + t, j); ink(x + rw - 1 - t, j) }
    }
  }
  return { width: w, height: h, data }
}

describe('plan reader: finding booth boxes', () => {
  it('finds each booth in a row, in reading order, at the middle of the shared walls', () => {
    // Hall wall, then three 60×60 booths sharing walls
    const img = drawPlan(400, 300, [[10, 10, 380, 280], [50, 50, 60, 60], [108, 50, 60, 60], [166, 50, 60, 60]])
    const boxes = findBoothBoxes(img)
    expect(boxes).toHaveLength(3)
    expect(boxes.map(b => Math.round(b.x))).toEqual([51, 109, 167])
    boxes.forEach(b => expect(Math.round(b.w)).toBeGreaterThanOrEqual(56))
  })
  it('ignores the hall itself and specks', () => {
    const img = drawPlan(400, 300, [[10, 10, 380, 280], [200, 200, 6, 6]])
    expect(findBoothBoxes(img)).toHaveLength(0)
  })
  it('makes a clean black-and-white enlarged copy for the text reader', () => {
    const img = drawPlan(200, 200, [[20, 20, 40, 30]])
    const crop = cleanCrop(img, { x: 20, y: 20, w: 40, h: 30 })
    expect(crop.height).toBeGreaterThan(30)
    const values = new Set<number>()
    for (let i = 0; i < crop.data.length; i += 4) values.add(crop.data[i])
    expect([...values].every(v => v === 0 || v === 255)).toBe(true)
  })
})

describe('plan reader: booth text', () => {
  it('reads number, size and price in common forms', () => {
    expect(parseBoothText('A12 18 m² SAR 9,500')).toMatchObject({ booth_number: 'A12', size_sqm: 18, price: 9500 })
    expect(parseBoothText('B3 4x3')).toMatchObject({ booth_number: 'B3', width_m: 4, height_m: 3, size_sqm: 12 })
    expect(parseBoothText('105 9m? 6.000 SAR')).toMatchObject({ booth_number: '105', size_sqm: 9, price: 6000 })
    expect(parseBoothText('C10 24 م² ١٢٬٠٠٠ ريال')).toMatchObject({ booth_number: 'C10', size_sqm: 24, price: 12000 })
    expect(parseBoothText('A1 9 000 SAR')).toMatchObject({ price: 9000 })
  })
  it('repairs digits read as letters, but not whole words', () => {
    expect(cleanLabel('Ad')).toBe('A4')
    expect(cleanLabel('AB')).toBe('A8')
    expect(cleanLabel('Al')).toBe('A1')
    expect(cleanLabel('STAGE')).toBe('STAGE')
    expect(parseBoothText('STAGE')).toBeNull()
    expect(parseBoothText('OFFICE')).toBeNull()
  })
})

describe('plan reader: row repair', () => {
  const box = (x: number, y = 0) => ({ x, y, w: 50, h: 50 })
  const read = (x: number, label: string | null, text = label ?? ''): BoxRead =>
    ({ box: box(x), parsed: label ? parseBoothText(label) : null, text })
  it('fills an unreadable booth between numbered ones and marks it as guessed', () => {
    const out = fixRows([read(0, 'B1'), read(50, null, 'B&'), read(100, 'B3'), read(150, 'B4')])
    expect(out.map(r => r.parsed?.booth_number)).toEqual(['B1', 'B2', 'B3', 'B4'])
    expect(out[1].parsed?.guessed).toBe(true)
  })
  it('fixes a prefix letter read as a digit (83 → B3)', () => {
    const out = fixRows([read(0, 'B1'), read(50, 'B2'), read(100, '83'), read(150, 'B4')])
    expect(out[2].parsed?.booth_number).toBe('B3')
  })
  it('leaves a stage at the end of a row out, and keeps a clear label from another series', () => {
    const out = fixRows([
      read(0, 'M10'), read(50, 'M11'), read(100, 'P7'), read(150, null, 'STAGE'),
      { box: box(0, 200), parsed: parseBoothText('P9'), text: 'P9' },
    ])
    expect(out.map(r => r.parsed?.booth_number ?? null)).toEqual(['M10', 'M11', 'P7', null, 'P9'])
  })
  it('does not invent numbers in a row that does not count up', () => {
    const out = fixRows([read(0, 'K1'), read(50, 'X7'), read(100, 'Q4')])
    expect(out.map(r => r.parsed?.booth_number)).toEqual(['K1', 'X7', 'Q4'])
  })
})

describe('plan reader: whole plan with a stand-in text reader', () => {
  it('turns boxes and their text into booths with sizes from the hall width', async () => {
    const img = drawPlan(400, 300, [[0, 0, 400, 300], [40, 40, 80, 60], [118, 40, 80, 60], [196, 40, 80, 60]])
    const texts = ['A1 SAR 5,000', 'A2', 'A3 12 m²']
    let i = 0
    const res = await readPlan(img, async () => ({ words: [], lines: [texts[i++] ?? ''] }), { hallWidthM: 40 })
    expect(res.booths.map(b => b.booth_number)).toEqual(['A1', 'A2', 'A3'])
    expect(res.booths[0].price).toBe(5000)
    expect(res.booths[1].size_sqm).toBeCloseTo(7.8 * 5.8, 0) // 78×58 px between wall centres, 10 px per metre
    expect(res.booths[2].size_sqm).toBe(12) // written size wins
  })
})

describe('plan reader: misread sizes', () => {
  it('repairs sizes with a digit read as a letter, and m² read oddly', () => {
    expect(parseBoothText('K2 3xdm')).toMatchObject({ booth_number: 'K2', width_m: 3, height_m: 4, size_sqm: 12 })
    expect(parseBoothText('C1 18 me SAR 9.000')).toMatchObject({ size_sqm: 18, price: 9000 })
    expect(parseBoothText('A2 9 m* ')).toMatchObject({ size_sqm: 9 })
  })
})
