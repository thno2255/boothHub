import type { BoothData } from '@/app/actions/bookings'

export type Layout = {
  hallW: number
  hallD: number
  items: { booth: BoothData; cx: number; cz: number; w: number; d: number; rot: number }[]
}

/** Converts plan coordinates to meters. Older plans were drawn in pixels on a 420px canvas. */
export function buildLayout(booths: BoothData[]): Layout {
  const hallW = Number(booths[0]?.hallWidth) || 40
  const hallH = Number(booths[0]?.hallHeight) || 30
  const maxX = Math.max(...booths.map(b => b.x + b.width), 0)
  const isMeter = maxX <= hallW + 5
  const k = isMeter ? 1 : 0.1
  const W = isMeter ? hallW : 42
  const D = isMeter ? hallH : 42
  return {
    hallW: W,
    hallD: D,
    items: booths.map(b => ({
      booth: b,
      w: Math.max(b.width * k, 0.5),
      d: Math.max(b.height * k, 0.5),
      // center, with the hall centered on the origin; plan y grows toward the entrance (+z)
      cx: (b.x + b.width / 2) * k - W / 2,
      cz: (b.y + b.height / 2) * k - D / 2,
      rot: ((b.rotation || 0) * Math.PI) / 180,
    })),
  }
}

/** Plain-language directions from the main entrance (bottom middle of the plan). */
export function directionsTo(booth: BoothData, booths: BoothData[]): string {
  const { hallD, items } = buildLayout(booths)
  const item = items.find(i => i.booth.id === booth.id)
  if (!item) return ''
  const forward = Math.max(0, Math.round(hallD / 2 - item.cz))
  const side = Math.round(item.cx)
  const sideText = Math.abs(side) < 2 ? 'تقريباً في المنتصف' : `${Math.abs(side)} م على ${side > 0 ? 'يمينك' : 'يسارك'}`
  return `من المدخل الرئيسي: امشِ حوالي ${forward} م للأمام، والبوث ${sideText}.`
}

