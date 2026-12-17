import { NextRequest, NextResponse } from 'next/server'
import { clientIpFrom } from './client-ip'

const WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS = 15
const MAX_TRACKED_CLIENTS = 5000
export const MAX_AI_INPUT_LENGTH = 4000

const hits = new Map<string, { count: number; resetAt: number }>()

/**
 * Limits AI requests per client. Counters live in this server instance's memory, so on
 * serverless hosting this slows abuse down; the hard cost ceiling is the Gemini quota.
 * Returns a ready 429 response when the client is over the limit, otherwise null.
 */
export function limitAiRequests(req: NextRequest): NextResponse | null {
  const now = Date.now()
  const client = clientIpFrom(req.headers) || 'unknown'

  if (hits.size >= MAX_TRACKED_CLIENTS) {
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key)
    if (hits.size >= MAX_TRACKED_CLIENTS) hits.clear()
  }

  const entry = hits.get(client)
  if (!entry || entry.resetAt <= now) {
    hits.set(client, { count: 1, resetAt: now + WINDOW_MS })
    return null
  }

  entry.count += 1
  if (entry.count <= MAX_REQUESTS) return null

  const message = 'وصلت للحد المسموح من الأسئلة حالياً، يرجى المحاولة بعد عدة دقائق.'
  return NextResponse.json(
    { error: message, text: message },
    { status: 429, headers: { 'Retry-After': String(Math.ceil((entry.resetAt - now) / 1000)) } }
  )
}
