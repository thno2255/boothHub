/**
 * Turns what was read from a plan image into booths ready for the list or the hall designer:
 * sizes in metres from the hall width, positions measured from the hall's top-left wall.
 */
import type { ReadPlanResult } from './read'

export type ImportedBooth = {
  booth_number: string
  size_sqm: number
  price: number
  width_m: number
  height_m: number
  /** Position in the hall, in metres from the top-left wall (only when building a hall plan) */
  x?: number
  y?: number
  guessed?: boolean
}

const round1 = (n: number) => Math.round(n * 10) / 10
const roundHalf = (n: number) => Math.max(0.5, Math.round(n * 2) / 2)

export function toImportedBooths(
  res: Pick<ReadPlanResult, 'booths' | 'hallBounds'>,
  opts: { target: 'list' | 'floorplan'; hallWidthM?: number; defaultPrice: number },
): { booths: ImportedBooth[]; hall?: { width_m: number; height_m: number } } {
  const bounds = res.hallBounds
  const widthM = opts.hallWidthM && opts.hallWidthM > 0 ? opts.hallWidthM : 0
  const mpp = widthM && bounds ? widthM / bounds.w : null
  const place = opts.target === 'floorplan' && bounds && mpp
  const booths = res.booths.map(b => {
    const w = b.box && mpp ? roundHalf(b.box.w * mpp) : (b.width_m ?? 3)
    const h = b.box && mpp ? roundHalf(b.box.h * mpp) : (b.height_m ?? 3)
    return {
      booth_number: b.booth_number,
      size_sqm: round1(b.size_sqm ?? w * h),
      price: b.price ?? Math.max(0, opts.defaultPrice),
      width_m: w,
      height_m: h,
      x: place && b.box ? round1((b.box.x - bounds!.x) * mpp!) : undefined,
      y: place && b.box ? round1((b.box.y - bounds!.y) * mpp!) : undefined,
      guessed: b.guessed,
    }
  })
  return { booths, hall: place ? { width_m: round1(widthM), height_m: round1(bounds!.h * mpp!) } : undefined }
}
