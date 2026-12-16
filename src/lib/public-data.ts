import { unstable_cache } from 'next/cache'
import { SEARCH_COLUMNS, searchTerms } from '@/lib/search'
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/server'
import { sanitizeSupabaseKey, sanitizeSupabaseUrl } from '@/lib/supabase/sanitize'

/**
 * Cached reads of public exhibition data.
 *
 * The site's server runs far from the database, so every query costs a long round trip.
 * Data that is the same for every visitor (published exhibitions, booth layouts) is cached
 * here for a minute and cleared at once by the organizer actions that change it
 * (see refreshPublicExhibitions). Booking status is never cached.
 *
 * Nothing in this file may read cookies or headers: a cached result is shared by all visitors.
 */

export const PUBLIC_EXHIBITIONS_TAG = 'public-exhibitions'

/**
 * Booths that already have a request under review or a confirmed booking, in these exhibitions.
 * Read live with the service role (visitors can't read bookings) and only booth ids leave this function.
 */
export async function getTakenBoothIds(exhibitionIds: string[]): Promise<Set<string>> {
  const client = createAdminClient()
  if (!client || !exhibitionIds.length) return new Set()
  const { data } = await client
    .from('bookings')
    .select('booth_id')
    .in('exhibition_id', exhibitionIds)
    .in('status', ['pending', 'confirmed'])
  return new Set((data || []).map(r => r.booth_id as string).filter(Boolean))
}

/** Booths a visitor can still request: open for use and not already requested or booked. */
export function countAvailableBooths(booths: { id: string; operational_status?: string | null }[] | null | undefined, taken: Set<string>): number {
  return (booths || []).filter(b => b.operational_status === 'operational' && !taken.has(b.id)).length
}
const CACHE_SECONDS = 60

function createPublicClient(): SupabaseClient | null {
  const url = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const key = sanitizeSupabaseKey(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  if (!url || !key) return null
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Throws instead of returning an error, so a failed query is never cached. */
function rowsOrThrow<T>(result: { data: T | null; error: { message: string } | null }): T | null {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

export type PublishedExhibitionFilters = {
  city?: string
  category?: string
  search?: string
}

/** Columns a visitor may read (migration 021 grants only these to anon). Review notes stay private. */
const PUBLIC_EXHIBITION_COLUMNS =
  'id, organization_id, title, description, category, city, venue, start_date, end_date, booking_start_date, booking_end_date, cover_image_url, status, created_at, updated_at, organizer_name, admin_hidden, review_status, booking_management'

export const getPublishedExhibitionRows = unstable_cache(
  async (filters: PublishedExhibitionFilters): Promise<any[]> => {
    const supabase = createPublicClient()
    if (!supabase) return []

    let query = supabase
      .from('exhibitions')
      .select(`
        ${PUBLIC_EXHIBITION_COLUMNS},
        organizations (name),
        booths (id, operational_status)
      `)
      .eq('status', 'published')

    if (filters.city && filters.city !== 'الكل' && filters.city !== 'المدينة') {
      // Drop characters that carry meaning in a PostgREST filter, so a typed city can't break or widen the query
      const c = filters.city.trim().replace(/[,()"'\\*%:]/g, '').slice(0, 40)
      if (c === 'القصيم' || c === 'بريدة') {
        query = query.or(`city.eq.القصيم,city.eq.بريدة,city.ilike.%القصيم%,city.ilike.%بريدة%,venue.ilike.%بريدة%,venue.ilike.%القصيم%`)
      } else if (c) {
        query = query.or(`city.eq.${c},city.ilike.%${c}%,venue.ilike.%${c}%`)
      }
    }

    if (filters.category && filters.category !== 'الكل' && filters.category !== 'النوع') {
      const catFilter = filters.category.trim()
      if (catFilter === 'ثقافة وكتب' || catFilter === 'ثقافة') {
        query = query.or('category.eq.ثقافة وكتب,category.eq.ثقافة,category.ilike.%ثقافة%')
      } else if (catFilter === 'قهوة ومشروبات' || catFilter === 'قهوة') {
        query = query.or('category.eq.قهوة ومشروبات,category.eq.قهوة,category.ilike.%قهوة%')
      } else if (catFilter === 'عطور وتجميل' || catFilter === 'عطور') {
        query = query.or('category.eq.عطور وتجميل,category.eq.عطور,category.ilike.%عطور%')
      } else if (catFilter === 'أزياء وملابس' || catFilter === 'ملابس' || catFilter === 'أزياء') {
        query = query.or('category.eq.أزياء وملابس,category.eq.أزياء,category.eq.ملابس,category.ilike.%أزياء%,category.ilike.%ملابس%')
      } else if (catFilter === 'تراث وثقافة' || catFilter === 'تراث') {
        query = query.or('category.eq.تراث وثقافة,category.eq.تراث,category.ilike.%تراث%')
      } else {
        query = query.eq('category', catFilter)
      }
    }

    const terms = searchTerms(filters.search)
    if (terms.length) {
      // Title, description, place, organizer and category; English words also find the Arabic city or category
      query = query.or(terms.flatMap(t => SEARCH_COLUMNS.map(col => `${col}.ilike.%${t}%`)).join(','))
    }

    return rowsOrThrow(await query.order('start_date', { ascending: true })) || []
  },
  ['published-exhibitions'],
  { tags: [PUBLIC_EXHIBITIONS_TAG], revalidate: CACHE_SECONDS }
)

/** The plan and booth rows of one exhibition, loaded together. */
export const getBoothLayout = unstable_cache(
  async (exhibitionId: string): Promise<{ plan: any | null; booths: any[] }> => {
    const client = createAdminClient() || createPublicClient()
    if (!client) return { plan: null, booths: [] }

    const [plan, booths] = await Promise.all([
      client
        .from('exhibition_plans')
        .select('width, height, plan_file_url, title, layout, plan_mode, background_url, background_opacity')
        .eq('exhibition_id', exhibitionId)
        .maybeSingle(),
      client.from('booths').select('*').eq('exhibition_id', exhibitionId),
    ])

    return { plan: rowsOrThrow(plan), booths: rowsOrThrow(booths) || [] }
  },
  ['booth-layout'],
  { tags: [PUBLIC_EXHIBITIONS_TAG], revalidate: CACHE_SECONDS }
)

/**
 * A published exhibition with its organizer name, or null when it is not public
 * (hidden, draft or missing). The caller then falls back to a per-visitor read.
 */
export const getPublishedExhibitionRow = unstable_cache(
  async (id: string): Promise<any | null> => {
    const supabase = createPublicClient()
    if (!supabase) return null

    const row = rowsOrThrow(
      await supabase
        .from('exhibitions')
        .select(`
          ${PUBLIC_EXHIBITION_COLUMNS},
          organizations (name)
        `)
        .eq('id', id)
        .eq('status', 'published')
        .maybeSingle()
    )
    return row || null
  },
  ['published-exhibition'],
  { tags: [PUBLIC_EXHIBITIONS_TAG], revalidate: CACHE_SECONDS }
)
