// Runs the plan reader on sample plans and compares with the correct answers.
// Usage: npx tsx scripts/eval-plan-reader.ts <dir>
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { createWorker, PSM } from 'tesseract.js'
import { readPlan } from '../src/lib/plan-reader/read'
import type { Word } from '../src/lib/plan-reader/parse'

async function main() {
  const dir = process.argv[2]
  const cachePath = path.join(process.env.TMPDIR || '/tmp', 'boothhub-tessdata')
  fs.mkdirSync(cachePath, { recursive: true })
  const worker = await createWorker('eng', undefined, { cachePath })
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort()
  for (const f of files) {
    const truthFile = path.join(dir, f.replace(/\.png$/, '.json'))
    if (!fs.existsSync(truthFile)) continue
    type Truth = { booths: Array<{ label: string; size?: number | null; price?: number }>; hall_w?: number }
    const truth: Truth = JSON.parse(fs.readFileSync(truthFile, 'utf8'))
    const buf = fs.readFileSync(path.join(dir, f))
    const png = PNG.sync.read(buf)
    const t0 = Date.now()
    const res = await readPlan({ width: png.width, height: png.height, data: png.data }, async (pix, mode) => {
      const w = worker
      await w.setParameters({ tessedit_pageseg_mode: mode === 'block' ? PSM.SINGLE_BLOCK : PSM.AUTO })
      const out = new PNG({ width: pix.width, height: pix.height }); out.data = Buffer.from(pix.data)
      const { data } = await w.recognize(PNG.sync.write(out), {}, { blocks: true })
      const words: Word[] = []; const lines: string[] = []
      for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
        lines.push(l.text.trim())
        for (const w of l.words) if (w.text.trim()) words.push({ text: w.text.trim(), ...w.bbox })
      }
      if (process.env.DEBUG) console.log('   ', mode, JSON.stringify(lines))
      return { words, lines }
    }, { hallWidthM: truth.hall_w })
    if (process.env.SHOW) console.log(JSON.stringify(res.hallBounds), JSON.stringify(res.booths.slice(0, 3).map(b => [b.booth_number, b.size_sqm, b.width_m, b.price, b.box?.w])))
    const want = new Map(truth.booths.map(b => [String(b.label).toUpperCase(), b]))
    const got = new Map(res.booths.map(b => [b.booth_number.toUpperCase(), b]))
    let ok = 0, sizeOk = 0, sizeN = 0, priceOk = 0, priceN = 0
    const missing: string[] = [], extra: string[] = []
    for (const [k, w] of want) {
      const g = got.get(k)
      if (!g) { missing.push(k); continue }
      ok++
      if (w.size != null) { sizeN++; if (g.size_sqm != null && Math.abs(g.size_sqm - w.size) <= Math.max(1, w.size * 0.1)) sizeOk++ }
      if (w.price != null) { priceN++; if (g.price === w.price) priceOk++ }
    }
    for (const k of got.keys()) if (!want.has(k)) extra.push(k)
    const guessed = res.booths.filter(b => b.guessed).map(b => b.booth_number)
    console.log(`${f}: boxes=${res.boxesFound} method=${res.method} booths ${ok}/${want.size}` +
      (sizeN ? ` size ${sizeOk}/${sizeN}` : '') + (priceN ? ` price ${priceOk}/${priceN}` : '') +
      ` wrong-extra=${extra.length}` + (guessed.length ? ` guessed=${guessed.join(',')}` : '') + ` ${((Date.now() - t0) / 1000).toFixed(1)}s` +
      (missing.length ? `\n   missing: ${missing.join(' ')}` : '') + (extra.length ? `\n   extra: ${extra.join(' ')}` : ''))
  }
  await worker.terminate()
}
main()
