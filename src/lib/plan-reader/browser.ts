'use client'
/**
 * Reads a plan image in the organizer's browser. The text reader (tesseract.js, open source)
 * runs on the device; the image is not sent to an AI or any other service. Only the reader's
 * language data is downloaded, once, and then cached by the browser.
 */
import type { Pixels } from './boxes'
import type { Word } from './parse'
import { readPlan, type ReadPlanResult } from './read'

const MAX_SIDE = 2400

async function loadImage(src: File | Blob | string): Promise<HTMLImageElement> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src)
  const img = new Image()
  img.crossOrigin = 'anonymous'
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('IMAGE_LOAD'))
      img.src = url
    })
  } finally {
    if (typeof src !== 'string') setTimeout(() => URL.revokeObjectURL(url), 0)
  }
  return img
}

function toCanvas(p: Pixels): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = p.width
  c.height = p.height
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0)
  return c
}

export type BrowserReadResult = ReadPlanResult & { scale: number }

/**
 * Reads booths from a plan image. `scale` is how much the image was resized for reading:
 * divide box positions by it to get the original image's pixels.
 */
export async function readPlanInBrowser(
  src: File | Blob | string,
  opts: { hallWidthM?: number; onProgress?: (share: number) => void } = {},
): Promise<BrowserReadResult> {
  const img = await loadImage(src)
  // Large images are scaled down for speed. Small ones are not enlarged here: each booth is
  // enlarged on its own before reading, which reads better than enlarging the whole image
  const longest = Math.max(img.naturalWidth, img.naturalHeight)
  const scale = longest > MAX_SIDE ? MAX_SIDE / longest : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)

  const { createWorker, PSM } = await import('tesseract.js')
  const worker = await createWorker('eng')
  try {
    const result = await readPlan(pixels, async (pix, mode) => {
      await worker.setParameters({ tessedit_pageseg_mode: mode === 'block' ? PSM.SINGLE_BLOCK : PSM.AUTO })
      const { data } = await worker.recognize(toCanvas(pix), {}, { blocks: true })
      const words: Word[] = []
      const lines: string[] = []
      for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
        lines.push(l.text.trim())
        for (const w of l.words) if (w.text.trim()) words.push({ text: w.text.trim(), ...w.bbox })
      }
      return { words, lines }
    }, { hallWidthM: opts.hallWidthM, onProgress: opts.onProgress })
    return { ...result, scale }
  } finally {
    await worker.terminate()
  }
}
