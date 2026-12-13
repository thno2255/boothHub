import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { sanitizeSupabaseUrl, sanitizeSupabaseKey } from './sanitize'
import { LANG_COOKIE, hasEnglish, isEnPath } from '@/lib/i18n'

/** Remember the language of the public page being visited, so dashboards and actions follow it. */
function rememberLang(request: NextRequest, response: NextResponse) {
  // Link prefetches (e.g. the language switch) are not visits
  const h = request.headers
  if (h.get('next-router-prefetch') || h.get('purpose') === 'prefetch' || (h.get('sec-purpose') || '').includes('prefetch')) return response
  const path = request.nextUrl.pathname
  const lang = isEnPath(path) ? 'en' : hasEnglish(path) ? 'ar' : null
  if (lang && request.cookies.get(LANG_COOKIE)?.value !== lang && !(lang === 'ar' && !request.cookies.get(LANG_COOKIE))) {
    response.cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  }
  return response
}

export async function updateSession(request: NextRequest) {
  return rememberLang(request, await refreshSession(request))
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
