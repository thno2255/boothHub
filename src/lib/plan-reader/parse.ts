/**
 * Turns the words read from a plan into booths: number, size and price.
 * Each box's words are read together; without boxes, each text line is tried as one booth.
 */
import type { Box } from './boxes'

export type Word = { text: string; x0: number; y0: number; x1: number; y1: number }

export type ReadBooth = {
  booth_number: string
  size_sqm?: number
  width_m?: number
  height_m?: number
  price?: number
  /** Where it is in the image, in pixels (only when boxes were found) */
  box?: Box
  /** The number wasn't readable and was inferred from its row: the organizer should check it */
  guessed?: boolean
  /** The label's digits were read as look-alike letters (Ad → A4): kept only if its row confirms it */
  repaired?: boolean
}

const toLatinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٬/g, ',').replace(/٫/g, '.')
const num = (s: string) => Number(s.replace(/,/g, '.'))

const DIMS = /(\d+(?:[.,]\d+)?)\s*(?:m|م)?\s*[x×X*]\s*(\d+(?:[.,]\d+)?)\s*(?:m|م)?(?![\d²])/
// m² often comes back as m?, m2, rm? or rn2
const AREA = /(\d+(?:[.,]\d+)?)\s*(?:(?:r?[mn]|rn)\s?[²2?³*’'!e](?![a-z])|sqm|sq\.?\s?m|م²|م2|م\s?٢|متر(?:\s*مربع)?)/i
// 9,000 / 9.000 / 9 000 / 9000; SAR is often misread (S8AR, 3AR)
const MONEY = '(\\d{1,3}(?:[ ,.]\\d{3})+|\\d+)'
// The number must stand alone (the 1 in A1 is not a price)
const PRICE_AFTER = new RegExp('(?<![A-Za-z\\u0621-\\u064A\\d])' + MONEY + '\\s*(?:[S5$38]{0,2}[A4]R\\b|SR\\b|ريال|ر\\.?\\s?س)', 'i')
const PRICE_BEFORE = new RegExp('(?:[S5$3][A4]R|SR|ريال)\\s*' + MONEY, 'i')
// A1, A-12, B12a, 105, ب12
const LABEL = /^(?:[A-Za-zء-ي]{1,3}[-\s]?\d{1,4}[A-Za-z]?|\d{1,4})$/

// Letters OCR commonly returns for digits in a booth label (A4 read as "Ad", A8 as "AB")
const LOOKS_LIKE_DIGIT: Record<string, string> = {
  l: '1', I: '1', i: '1', '|': '1', '!': '1', ']': '1', Z: '2', z: '2', E: '3',
  d: '4', A: '4', S: '5', s: '5', $: '5', b: '6', G: '6', T: '7', B: '8', g: '9', q: '9',
  O: '0', o: '0', D: '0', Q: '0',
}

/** A booth label from one OCR token, repairing digits read as letters. */
export function cleanLabel(raw: string): string {
  const t = raw.replace(/[()[\]{}.,:;'"]/g, '').trim()
  if (/^[A-Za-z\u0621-\u064A]{1,3}-?\d{1,4}[A-Za-z]?$/.test(t) || /^\d{1,4}$/.test(t)) return t.toUpperCase()
  // Letter prefix, then characters that should all be digits
  for (const prefixLen of [1, 2, 0]) {
    const prefix = t.slice(0, prefixLen)
    if (prefixLen && !/^[A-Za-z\u0621-\u064A]+$/.test(prefix)) continue
    let rest = t.slice(prefixLen)
    const dash = rest.startsWith('-') ? '-' : ''
    rest = rest.slice(dash.length)
    if (!rest || rest.length > 4) continue
    // A whole word (STAGE, EXIT) isn't a label: without a real digit, allow at most two repairs
    if (!/\d/.test(rest) && rest.length > 2) continue
    const digits = [...rest].map(c => (/\d/.test(c) ? c : LOOKS_LIKE_DIGIT[c] ?? '')).join('')
    if (digits.length === rest.length) return (prefix.toUpperCase() + dash + digits)
  }
  return t
}

/** Booth number, size and price from one booth's text. */
export function parseBoothText(text: string): Omit<ReadBooth, 'box'> | null {
  let t = toLatinDigits(text).replace(/\s+/g, ' ').trim()
  const out: Omit<ReadBooth, 'box'> = { booth_number: '' }

  const price = t.match(PRICE_AFTER) || t.match(PRICE_BEFORE)
  if (price) { out.price = Number(price[1].replace(/[ ,.]/g, '')); t = t.replace(price[0], ' ') }

  // Sizes like 3x4m with a digit read as a letter (3xdm, 9xAm): repair before reading them
  t = t.replace(/(^|\s)([0-9lIoOdSsbTBgqZ]{1,3})([x×X*])([0-9lIoOdSsbTBgqZ]{1,3})(m|م)?(?=\s|$)/g,
    (all, pre, a, x, b, unit) => {
      const fix = (v: string) => [...v].map(c => (/\d/.test(c) ? c : LOOKS_LIKE_DIGIT[c] ?? c)).join('')
      const fa = fix(a), fb = fix(b)
      return /^\d+$/.test(fa) && /^\d+$/.test(fb) && (/\d/.test(a) || /\d/.test(b)) ? `${pre}${fa}${x}${fb}${unit ?? ''}` : all
    })
  const dims = t.match(DIMS)
  if (dims) {
    out.width_m = num(dims[1]); out.height_m = num(dims[2])
    out.size_sqm = Math.round(out.width_m * out.height_m * 10) / 10
    t = t.replace(dims[0], ' ')
  }
  const area = t.match(AREA)
  if (area) { out.size_sqm = num(area[1]); t = t.replace(area[0], ' ') }

  const tokens = t.split(/\s+/).map(cleanLabel).filter(Boolean)
  // Prefer a token with letters (A12) over a bare number
  const label = tokens.find(x => LABEL.test(x) && /\D/.test(x)) || tokens.find(x => LABEL.test(x))
  if (!label) return null
  out.booth_number = label.replace(/\s/g, '')
  const rawToken = t.split(/\s+/).find(x => cleanLabel(x) === label)
  if (rawToken && !/\d/.test(rawToken)) out.repaired = true
  if (out.price == null) {
    // A number written with thousands separators in a booth is its price, even if the currency
    // word wasn't readable (ريال often isn't)
    const money = t.match(/(?:^|\s)(\d{1,3}(?:[,.]\d{3})+)(?=\s|$)/)
    if (money) out.price = Number(money[1].replace(/[,.]/g, ''))
  }
  return out
}

const center = (w: Word) => ({ x: (w.x0 + w.x1) / 2, y: (w.y0 + w.y1) / 2 })
const inside = (p: { x: number; y: number }, b: Box) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h

/** Words in reading order: lines top to bottom, words left to right. */
function readingOrder(words: Word[]): string {
  const sorted = [...words].sort((a, b) => {
    const ha = a.y1 - a.y0
    return Math.abs(center(a).y - center(b).y) > ha * 0.6 ? center(a).y - center(b).y : a.x0 - b.x0
  })
  return sorted.map(w => w.text).join(' ')
}

/**
 * Booths from boxes and words. Boxes without a readable number are left out (a stage or a
 * corridor drawn as a room); the same number twice keeps the first.
 */
export function boothsFromBoxes(boxes: Box[], words: Word[]): ReadBooth[] {
  const seen = new Set<string>()
  const out: ReadBooth[] = []
  for (const box of boxes) {
    const mine = words.filter(w => inside(center(w), box))
    if (!mine.length) continue
    const parsed = parseBoothText(readingOrder(mine))
    if (!parsed || seen.has(parsed.booth_number.toUpperCase())) continue
    seen.add(parsed.booth_number.toUpperCase())
    out.push({ ...parsed, box })
  }
  return out
}

/** Without boxes (a table or a list in the image): one booth per text line. */
export function boothsFromLines(lines: string[]): ReadBooth[] {
  const seen = new Set<string>()
  const out: ReadBooth[] = []
  for (const line of lines) {
    const parsed = parseBoothText(line)
    if (!parsed || seen.has(parsed.booth_number.toUpperCase())) continue
    seen.add(parsed.booth_number.toUpperCase())
    out.push(parsed)
  }
  return out
}

/** Box sizes in metres, when the hall's real width is known. */
export function withMetres(booths: ReadBooth[], metresPerPixel: number): ReadBooth[] {
  return booths.map(b => {
    if (!b.box) return b
    const w = Math.round(b.box.w * metresPerPixel * 10) / 10
    const h = Math.round(b.box.h * metresPerPixel * 10) / 10
    return { ...b, width_m: b.width_m ?? w, height_m: b.height_m ?? h, size_sqm: b.size_sqm ?? Math.round(w * h * 10) / 10 }
  })
}

const LETTER_AS_DIGIT: Record<string, string> = { B: '8', S: '5', O: '0', D: '0', I: '1', G: '6', Z: '2', A: '4', T: '7', E: '3' }
const splitLabel = (label: string) => {
  const m = label.match(/^([A-Z\u0621-\u064A]*)-?(\d+)([A-Z]?)$/)
  return m ? { prefix: m[1], n: Number(m[2]), suffix: m[3] } : null
}

export type BoxRead = { box: Box; parsed: Omit<ReadBooth, 'box'> | null; text?: string }

/**
 * Fixes labels using their row: booths in a row usually share a prefix and count up (A1, A2…).
 * A label read with its letter as a digit (83 for B3), a repeated or unreadable one is replaced by
 * the number its place in the row implies, and marked as guessed. Rows that don't count up are
 * left as read.
 */
export function fixRows(reads: BoxRead[]): BoxRead[] {
  if (!reads.length) return reads
  const heights = reads.map(r => r.box.h).sort((a, b) => a - b)
  const tol = heights[Math.floor(heights.length / 2)] / 2
  const rows: BoxRead[][] = []
  for (const r of [...reads].sort((a, b) => (a.box.y + a.box.h / 2) - (b.box.y + b.box.h / 2))) {
    const cy = r.box.y + r.box.h / 2
    const row = rows.find(rw => Math.abs(rw[0].box.y + rw[0].box.h / 2 - cy) <= tol)
    if (row) row.push(r); else rows.push([r])
  }
  // Letters used by more than one label across the plan (P7, P9, P21): a real series
  const prefixUse = new Map<string, number>()
  for (const r of reads) {
    const l = r.parsed && !r.parsed.repaired ? splitLabel(r.parsed.booth_number) : null
    if (l?.prefix) prefixUse.set(l.prefix, (prefixUse.get(l.prefix) ?? 0) + 1)
  }
  const labelUse = new Map<string, number>()
  for (const r of reads) if (r.parsed) labelUse.set(r.parsed.booth_number, (labelUse.get(r.parsed.booth_number) ?? 0) + 1)
  const out = new Map<BoxRead, BoxRead>()
  for (const row of rows) {
    row.sort((a, b) => a.box.x - b.box.x)
    const labels = row.map(r => (r.parsed ? splitLabel(r.parsed.booth_number) : null))
    const prefixes = labels.filter(Boolean).map(l => l!.prefix)
    // Most common prefix; on a tie, one with letters (B over a bare number whose B was misread)
    const score = (p: string) => prefixes.filter(x => x === p).length + (p ? 0.5 : 0)
    const prefix = [...prefixes].sort((a, b) => score(b) - score(a))[0]
    if (prefix === undefined) { row.forEach(r => out.set(r, r)); continue }
    // Undo a prefix letter read as a digit: 83 → B3, B82 → B2
    const nums = labels.map(l => {
      if (!l) return null
      if (l.prefix === prefix) {
        const d = prefix && LETTER_AS_DIGIT[prefix.slice(-1)]
        const ns = String(l.n)
        if (d && ns.length >= 2 && ns.startsWith(d) && prefixes.filter(x => x === prefix).length > 1) {
          // Only when the shorter number fits the row better (checked below through the sequence)
          return { n: l.n, alt: Number(ns.slice(1)) }
        }
        return { n: l.n }
      }
      if (!l.prefix && prefix) {
        const d = LETTER_AS_DIGIT[prefix.slice(-1)]
        const ns = String(l.n)
        if (d && ns.length >= 2 && ns.startsWith(d)) return { n: Number(ns.slice(1)) }
      }
      return null
    })
    // Best counting sequence: start + i*step
    let best = { start: 0, step: 1, hits: 0 }
    for (let i = 0; i < nums.length; i++) {
      for (const cand of [nums[i]?.n, nums[i]?.alt]) {
        if (cand == null) continue
        for (const step of [1, -1, 2, -2]) {
          const start = cand - i * step
          const hits = nums.filter((x, j) => x && (x.n === start + j * step || x.alt === start + j * step)).length
          if (hits > best.hits) best = { start, step, hits }
        }
      }
    }
    const counts = best.hits >= 2 && best.hits >= Math.ceil(row.length * 0.6)
    // Positions of booths that fit the sequence: only gaps between them are filled
    const fits = nums.map((x, j) => !!x && (x.n === best.start + j * best.step || x.alt === best.start + j * best.step))
    const first = fits.indexOf(true), last = fits.lastIndexOf(true)
    const taken = new Set(row.map((r, j) => (fits[j] ? null : r.parsed?.booth_number)).filter(Boolean))
    row.forEach((r, j) => {
      if (!counts) { out.set(r, r); return }
      if (fits[j] && r.parsed?.booth_number === prefix + String(best.start + j * best.step)) {
        out.set(r, { box: r.box, parsed: { ...r.parsed, repaired: undefined } })
        return
      }
      const want = best.start + j * best.step
      const label = prefix + String(want)
      if (want <= 0 || r.parsed?.booth_number === label) { out.set(r, r); return }
      const l = labels[j]
      // A clear label with another letter (P7 in a row of M booths) is never changed
      if (l && l.prefix && l.prefix !== prefix && !r.parsed?.repaired && (prefixUse.get(l.prefix) ?? 0) > 1 && labelUse.get(r.parsed!.booth_number) === 1) { out.set(r, r); return }
      if (fits[j]) {
        // Read well but with the letter as a digit (83 → B3)
        out.set(r, { box: r.box, parsed: { ...r.parsed!, booth_number: label, repaired: undefined } })
        return
      }
      // Unreadable, or a number that doesn't fit: replace it, once per label. At a row's ends only
      // when its text looks like this row's label (B& in a row of B booths), not a word like
      // OFFICE or STAGE
      const looksLikeRowLabel = (r.text || '').split(/\s+/).some(tok =>
        tok.length <= 4 && (prefix ? tok.toUpperCase().startsWith(prefix) : /\d/.test(tok)))
      if (taken.has(label) || ((j < first || j > last) && !looksLikeRowLabel)) {
        out.set(r, l && !l.prefix && prefix ? { box: r.box, parsed: null } : r)
        return
      }
      out.set(r, { box: r.box, parsed: { ...(r.parsed ?? {}), booth_number: label, guessed: true, repaired: undefined } })
    })
  }
  // A repaired label its row didn't confirm is more likely a word (Cal, Qi) than a booth
  return reads.map(r => out.get(r) ?? r).map(r => (r.parsed?.repaired ? { box: r.box, parsed: null } : r))
}
