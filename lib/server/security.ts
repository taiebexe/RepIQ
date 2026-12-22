import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { HevyError } from '@/lib/hevy/http'

export const privateHeaders = { 'Cache-Control': 'private, no-store, max-age=0', Pragma: 'no-cache' }
export class RequestError extends Error { constructor(public status: number, message: string) { super(message) } }
export async function readJson<T>(req: Request, schema: z.ZodType<T>, maxBytes = 32000): Promise<T> {
  if (Number(req.headers.get('content-length') || 0) > maxBytes) throw new RequestError(413, 'Request is too large.')
  const reader = req.body?.getReader(); if (!reader) throw new RequestError(400, 'A JSON request body is required.')
  let bytes = 0; const chunks: Uint8Array[] = []
  while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.length; if (bytes > maxBytes) { await reader.cancel(); throw new RequestError(413, 'Request is too large.') } chunks.push(value) }
  try { return schema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { throw new RequestError(400, 'Invalid request. Check the supplied fields.') }
}
const counters = new Map<string, { count: number; until: number }>()
let warnedNoRedis = false

// In-memory counter. On serverless hosts each instance keeps its own count, so this is a
// best-effort limit. Configure Upstash Redis for a limit shared across instances.
function memoryCount(key: string, window: number): number {
  const now = Date.now()
  for (const [k, v] of counters) if (v.until < now) counters.delete(k)
  const entry = counters.get(key) || { count: 0, until: now + window * 1000 }
  entry.count++
  counters.set(key, entry)
  return entry.count
}

async function redisCount(url: string, token: string, key: string, window: number): Promise<number> {
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n", 1, key, window]), cache: 'no-store', signal: AbortSignal.timeout(5000) })
  const data: unknown = await res.json()
  if (!res.ok || !data || typeof data !== 'object' || !('result' in data) || typeof data.result !== 'number') throw new Error('Unexpected limiter response')
  return data.result
}

export async function guard(req: Request, scope: string, limit = 10, window = 60): Promise<void> {
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) throw new RequestError(403, 'Cross-origin requests are not allowed.')
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
  const key = `repiq:${scope}:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN
  let count: number
  if (url && token) {
    try {
      count = await redisCount(url, token, key, window)
    } catch {
      console.warn('[repiq] Redis rate limiter unavailable; using in-memory limit for this request.')
      count = memoryCount(key, window)
    }
  } else {
    if (process.env.NODE_ENV === 'production' && !warnedNoRedis) {
      warnedNoRedis = true
      console.warn('[repiq] UPSTASH_REDIS_REST_URL/TOKEN not set; rate limiting is per server instance only.')
    }
    count = memoryCount(key, window)
  }
  if (count > limit) throw new RequestError(429, 'Too many requests. Please try again in a minute.')
}
// Map upstream Hevy statuses to what the browser should see.
function hevyStatus(status: number) {
  if (status === 401 || status === 403) return 401
  if (status === 429 || status === 504) return status
  return 502
}

export function resolveApiError(err: unknown): { status: number; message: string } {
  let status = 502
  let message = 'The request could not be completed. Please retry.'
  if (err instanceof RequestError) {
    status = err.status
    message = err.message
  } else if (err instanceof HevyError) {
    status = hevyStatus(err.status)
    message = err.message
    if (status >= 500) console.error(`[repiq] Hevy request failed (${err.status}): ${err.message}`)
  } else {
    // Log only the message: never the request body, which can contain credentials.
    console.error('[repiq] Unexpected API error:', err instanceof Error ? err.message : String(err))
  }
  return { status, message }
}

export function apiError(err: unknown) {
  const { status, message } = resolveApiError(err)
  return NextResponse.json({ error: message }, { status, headers: { ...privateHeaders, ...(status === 429 ? { 'Retry-After': '60' } : {}) } })
}
