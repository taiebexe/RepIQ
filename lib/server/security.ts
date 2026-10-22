import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import type { z } from 'zod'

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
export async function guard(req: Request, scope: string, limit = 10, window = 60): Promise<void> {
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) throw new RequestError(403, 'Cross-origin requests are not allowed.')
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
  const key = `repiq:${scope}:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN
  let count: number
  if (url && token) {
    try {
      const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n", 1, key, window]), cache: 'no-store', signal: AbortSignal.timeout(5000) })
      const data: unknown = await res.json()
      if (!res.ok || !data || typeof data !== 'object' || !('result' in data) || typeof data.result !== 'number') throw new Error()
      count = data.result
    } catch { throw new RequestError(503, 'Request protection is temporarily unavailable. Try again later.') }
  } else {
    // Module-local counters are only for development. Production external calls fail closed.
    if (process.env.NODE_ENV === 'production' && process.env.REPIQ_LOCAL_TEST !== '1') throw new RequestError(503, 'Live connections are temporarily unavailable. You can still explore the demo.')
    const now = Date.now(); for (const [k, v] of counters) if (v.until < now) counters.delete(k)
    const entry = counters.get(key) || { count: 0, until: now + window * 1000 }; entry.count++; counters.set(key, entry); count = entry.count
  }
  if (count > limit) throw new RequestError(429, 'Too many requests. Please try again in a minute.')
}
export function apiError(err: unknown) { return NextResponse.json({ error: err instanceof RequestError ? err.message : 'The request could not be completed. Please retry.' }, { status: err instanceof RequestError ? err.status : 502, headers: { ...privateHeaders, ...(err instanceof RequestError && err.status === 429 ? { 'Retry-After': '60' } : {}) } }) }
