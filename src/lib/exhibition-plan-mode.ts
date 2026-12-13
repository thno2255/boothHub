/**
 * Robust, multifaceted resolver to determine if an exhibition has a visual floorplan or is list-only.
 * Priority:
 * 1. plan_mode saved on the exhibition plan (database)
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

  // 1. Saved in the database (migration 016)
  if (plan?.plan_mode === 'list') return false
  if (plan?.plan_mode === 'floorplan') return true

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
