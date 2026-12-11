import { readFile, writeFile, mkdir } from 'fs/promises'
import path from 'path'

const PLAN_MODES_FILE = path.join(process.cwd(), 'src', 'data', 'exhibition_plan_modes.json')

// In-memory cache for ultra-fast synchronous/async lookups
let inMemoryPlanModes: Record<string, 'floorplan' | 'list'> | null = null

export async function getPlanModesRegistry(): Promise<Record<string, 'floorplan' | 'list'>> {
  if (inMemoryPlanModes) {
    return inMemoryPlanModes
  }

  try {
    const raw = await readFile(PLAN_MODES_FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      inMemoryPlanModes = parsed as Record<string, 'floorplan' | 'list'>
      return inMemoryPlanModes
    }
  } catch {
    // If file does not exist, initialize empty registry
    try {
      const dir = path.dirname(PLAN_MODES_FILE)
      await mkdir(dir, { recursive: true })
      await writeFile(PLAN_MODES_FILE, JSON.stringify({}, null, 2), 'utf-8')
    } catch (writeErr) {
      console.warn('Notice initializing exhibition_plan_modes.json:', writeErr)
    }
  }

  inMemoryPlanModes = {}
  return inMemoryPlanModes
}

export async function getExhibitionPlanMode(exhibitionId: string): Promise<'floorplan' | 'list' | null> {
  if (!exhibitionId) return null
  const registry = await getPlanModesRegistry()
  return registry[exhibitionId] || null
}

export async function setExhibitionPlanMode(exhibitionId: string, mode: 'floorplan' | 'list'): Promise<void> {
  if (!exhibitionId) return
  const registry = await getPlanModesRegistry()
  registry[exhibitionId] = mode
  inMemoryPlanModes = registry

  try {
    const dir = path.dirname(PLAN_MODES_FILE)
    await mkdir(dir, { recursive: true })
    await writeFile(PLAN_MODES_FILE, JSON.stringify(registry, null, 2), 'utf-8')
  } catch (err) {
    console.error('Error saving exhibition plan mode to file:', err)
  }
}

/**
 * Robust, multifaceted resolver to determine if an exhibition has a visual floorplan or is list-only.
 * Priority:
 * 1. Explicit registered mode in exhibition_plan_modes.json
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
