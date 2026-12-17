import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { cookies, headers } from 'next/headers'
import { clientIpFrom } from '@/lib/client-ip'
import { sanitizeSupabaseUrl, sanitizeSupabaseKey } from './sanitize'

export async function createClient() {
  const supabaseKey = sanitizeSupabaseKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  return createCookieClient(supabaseKey)
}

/**
 * For sign-in, sign-up and code checks only (never for table reads or writes).
 *
 * These calls run on our server, so Supabase would see Vercel's address and count every visitor
 * against one shared "30 sign-ins per 5 minutes" limit. Sending the visitor's IP in Sb-Forwarded-For
 * makes the limit per visitor again. Supabase only trusts that header with a secret key (sb_secret_…)
 * and with "IP address forwarding" on under Authentication > Rate Limits. Without a secret key this
 * is the normal client. It never writes the session cookies itself (only the PKCE code verifier that
 * sign-up links need): hand the session to createClient() with adoptSession, so there is one copy of
 * it and table reads keep the user's own permissions.
 */
export async function createAuthClient() {
  const secretKey = sanitizeSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY)
  if (!secretKey?.startsWith('sb_secret_')) return createClient()
  const ip = clientIpFrom(await headers())
  return createCookieClient(secretKey, ip ? { 'Sb-Forwarded-For': ip } : undefined, name => name.endsWith('-code-verifier'))
}

/** Hand a session from createAuthClient to a createClient() client, so its reads keep the user's own permissions. */
export async function adoptSession(
  supabase: Awaited<ReturnType<typeof createClient>>,
  session: { access_token: string; refresh_token: string },
): Promise<boolean> {
  const { error } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
  if (error) console.error('adoptSession:', error.message)
  return !error
}

async function createCookieClient(
  supabaseKey: string,
  extraHeaders?: Record<string, string>,
  mayWrite: (cookieName: string) => boolean = () => true,
) {
  const cookieStore = await cookies()
  const supabaseUrl = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)

  return createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      ...(extraHeaders ? { global: { headers: extraHeaders } } : {}),
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              if (mayWrite(name)) cookieStore.set(name, value, options)
            })
          } catch {
            // The `setAll` method was called from a Server Component.
            // Can be ignored if middleware is updating sessions.
          }
        },
      },
    }
  )
}

export function createAdminClient() {
  const supabaseUrl = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const serviceRoleKey = sanitizeSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY)
  // Accept the legacy service_role JWT ("eyJ...") and the newer secret key format ("sb_secret_...")
  if (!serviceRoleKey || !supabaseUrl || !(serviceRoleKey.startsWith('eyJ') || serviceRoleKey.startsWith('sb_secret_'))) return null

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })
}
