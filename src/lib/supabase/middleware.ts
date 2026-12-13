import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { sanitizeSupabaseUrl, sanitizeSupabaseKey } from './sanitize'
import { LANG_COOKIE, hasEnglish, isEnPath } from '@/lib/i18n'

/**
 * Language to remember for this visit (null = keep the cookie as it is): /en pages → en, public Arabic
 * pages → ar (only once a choice exists), and ?lang=en|ar from email links into dashboards.
 */
function langToRemember(request: NextRequest): 'ar' | 'en' | null {
  // Link prefetches (e.g. the language switch) are not visits
  const h = request.headers
  if (h.get('next-router-prefetch') || h.get('purpose') === 'prefetch' || (h.get('sec-purpose') || '').includes('prefetch')) return null
  const path = request.nextUrl.pathname
  const q = request.nextUrl.searchParams.get('lang')
  const current = request.cookies.get(LANG_COOKIE)?.value
  const lang = q === 'en' || q === 'ar' ? q : isEnPath(path) ? 'en' : hasEnglish(path) ? 'ar' : null
  if (!lang || lang === current || (lang === 'ar' && !q && !current)) return null
  return lang
}

export async function updateSession(request: NextRequest) {
  const lang = langToRemember(request)
  // Set on the request too, so this very render (server components, actions) already sees it
  if (lang) request.cookies.set(LANG_COOKIE, lang)
  const response = await refreshSession(request)
  if (lang) response.cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  return response
}

async function refreshSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseUrl = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const supabaseKey = sanitizeSupabaseKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Do not run Supabase code if keys are missing
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Protected routes check
    const path = request.nextUrl.pathname
    if (!user && (path.startsWith('/dashboard') || path.startsWith('/admin'))) {
      const url = request.nextUrl.clone()
      url.pathname = request.cookies.get(LANG_COOKIE)?.value === 'en' ? '/en/login' : '/login'
      url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`
      return NextResponse.redirect(url)
    }
  } catch (err) {
    console.error('Middleware auth check error:', err)
  }

  return supabaseResponse
}
