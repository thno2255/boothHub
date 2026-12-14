/**
 * Reads a hall plan image into booths. Works anywhere: the caller supplies the pixels and a
 * text reader (OCR). In the browser see ./browser.ts; the sample-plan check uses Node.
 */
import { cleanCrop, cleanPage, findBoothBoxes, inkBounds, type Box, type Pixels } from './boxes'
import { boothsFromLines, fixRows, parseBoothText, withMetres, type BoxRead, type ReadBooth, type Word } from './parse'

export type OcrResult = { words: Word[]; lines: string[] }
/**
 * Reads the text in an image. 'block': one booth's text. 'page': a whole page.
 * Labels are read with the English model; sizes written in Arabic come from the drawing instead
 * (the Arabic model reads small plan text too poorly to help).
 */
export type Ocr = (img: Pixels, mode: 'block' | 'page') => Promise<OcrResult>

export type ReadPlanResult = {
  imageWidth: number
  imageHeight: number
  /** Booth-shaped rooms found in the drawing */
  boxesFound: number
  booths: ReadBooth[]
  /** 'boxes': read from the drawing; 'lines': read as a list of text lines */
  method: 'boxes' | 'lines'
  /** Hall outline in the image (the outer walls), in pixels */
  hallBounds: Box | null
}

const MAX_BOXES = 400

export async function readPlan(
  img: Pixels, ocr: Ocr,
  opts: { hallWidthM?: number; onProgress?: (share: number) => void } = {},
): Promise<ReadPlanResult> {
  const boxes = findBoothBoxes(img).slice(0, MAX_BOXES)
  const reads: BoxRead[] = []
  // Each box is read on its own: a clean, enlarged copy reads far better than the whole page
  for (let i = 0; i < boxes.length; i++) {
    const crop = cleanCrop(img, boxes[i])
    const r = await ocr(crop, 'block')
    const parsed = parseBoothText(r.lines.join(' '))
    reads.push({ box: boxes[i], parsed, text: r.lines.join(' ') })
    opts.onProgress?.((i + 1) / (boxes.length + 1))
  }
  // Rooms with no booth text at all in a row that doesn't count up (a stage, an office) drop out here
  let booths: ReadBooth[] = []
  const taken = new Set<string>()
  for (const r of fixRows(reads)) {
    if (!r.parsed) continue
    const key = r.parsed.booth_number.toUpperCase()
    if (taken.has(key)) continue
    taken.add(key)
    booths.push({ ...r.parsed, box: r.box })
  }

  let method: ReadPlanResult['method'] = 'boxes'
  if (booths.length < 2) {
    // No drawn booths: maybe a printed list or table
    const page = await ocr(cleanPage(img), 'page')
    const fromLines = boothsFromLines(page.lines)
    if (fromLines.length > booths.length) { booths = fromLines; method = 'lines' }
  }
  opts.onProgress?.(1)

  const hallBounds = inkBounds(img)
  if (opts.hallWidthM && opts.hallWidthM > 0 && hallBounds && method === 'boxes') {
    booths = withMetres(booths, opts.hallWidthM / hallBounds.w)
  }
  return { imageWidth: img.width, imageHeight: img.height, boxesFound: boxes.length, booths, method, hallBounds }
}
