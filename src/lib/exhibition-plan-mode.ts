import { readFile } from 'fs/promises'
import path from 'path'

// Legacy, read-only registry. The plan mode now lives in exhibition_plans.plan_mode
// (migration 016). The deployed file system is read-only, so nothing writes here any more;
// the bundled file is only read as a fallback for exhibitions saved before that column existed.
const PLAN_MODES_FILE = path.join(process.cwd(), 'src', 'data', 'exhibition_plan_modes.json')

let legacyPlanModes: Record<string, 'floorplan' | 'list'> | null = null

async function getLegacyPlanModes(): Promise<Record<string, 'floorplan' | 'list'>> {
  if (legacyPlanModes) return legacyPlanModes
  try {
    const parsed = JSON.parse(await readFile(PLAN_MODES_FILE, 'utf-8'))
    legacyPlanModes = parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    legacyPlanModes = {}
  }
  return legacyPlanModes!
}

export async function getExhibitionPlanMode(exhibitionId: string): Promise<'floorplan' | 'list' | null> {
  if (!exhibitionId) return null
  const registry = await getLegacyPlanModes()
  return registry[exhibitionId] || null
}

/**
 * Robust, multifaceted resolver to determine if an exhibition has a visual floorplan or is list-only.
 * Priority:
 * 0. plan_mode saved on the exhibition_plans row
 * 1. Legacy mode in the bundled exhibition_plan_modes.json (read-only)
 * 2. Exhibition plan record (plan_file_url === 'no_floorplan' or dimensions == 0x0)
 * 3. Booth coordinate inspection: if exhibition has booths and all are at (0, 0) with no plan_id -> list mode (false)
 * 4. Fallback: true (preserving all legacy exhibitions like Kleija, Tech, Real Estate, etc.)
 */
export async function resolveExhibitionHasFloorplan(
  exhibitionId: string,
  plan?: { plan_file_url?: string | null; width?: number | string | null; height?: number | string | null; plan_mode?: string | null } | null,
  booths?: Array<{ position_x?: number | null; position_y?: number | null; plan_id?: string | null }> | null
): Promise<boolean> {
  if (!exhibitionId) return true

  // 0. Saved in the database (migration 016); the file registry below does not survive deploys
  if (plan?.plan_mode === 'list') return false
  if (plan?.plan_mode === 'floorplan') return true

  // 1. Explicit registered choice
  const registeredMode = await getExhibitionPlanMode(exhibitionId)
  if (registeredMode === 'list') {
    return false
  }
  if (registeredMode === 'floorplan') {
    return true
  }

  // 2. Check exhibition_plans table record
  if (plan) {
    const isExplicitNoPlan = plan.plan_file_url === 'no_floorplan' || 
                             (Number(plan.width) === 0 && Number(plan.height) === 0)
    if (isExplicitNoPlan) {
      return false
    }
    if (Number(plan.width) > 0 && Number(plan.height) > 0) {
      return true
    }
  }

  // 3. Inspect booths layout coordinates in database
  // An exhibition created as list-only stores all its booths at (position_x: 0, position_y: 0, plan_id: null)
  if (booths && booths.length > 0) {
    const hasAnyPositionedBooth = booths.some(b => 
      (Number(b.position_x) > 0 || Number(b.position_y) > 0 || Boolean(b.plan_id))
    )
    if (!hasAnyPositionedBooth) {
      return false
    }
    return true
  }

  // 4. Default: legacy exhibitions with interactive floorplans
  return true
}
