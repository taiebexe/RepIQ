'use client'

import { z } from 'zod'
import { datasetSchema } from '@/lib/domain/normalize'
import type { Dataset } from '@/lib/metrics'
import type { HevyExercise, HevySet, HevyWorkout } from '@/lib/types'

export const authSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('api_key'),
    apiKey: z.string().min(1),
    username: z.string().optional(),
  }),
  z.object({
    type: z.literal('credentials'),
    accessToken: z.string().min(1),
    username: z.string().min(1),
    expiresAt: z
      .union([z.number(), z.string(), z.null()])
      .optional()
      .transform((v) =>
        v == null
          ? undefined
          : typeof v === 'number'
            ? v
            : Number.isFinite(Number(v))
              ? Number(v)
              : Date.parse(v) || undefined
      ),
  }),
])

export type ParsedAuth = z.infer<typeof authSchema>

export interface SyncProgress {
  loaded: number
  total?: number
}

export interface SyncListeners {
  onProgress?: (progress: SyncProgress) => void
  onPartial?: (dataset: Dataset, progress: SyncProgress) => void
}

const SET_TYPES: HevySet['set_type'][] = ['normal', 'warmup', 'failure', 'dropset']

// Compact tuple encoding trims ~70% off sessionStorage JSON size so multi-year histories fit easily.
type CompactSet = (number | null)[]
interface CompactExercise {
  i: number
  t: string
  n?: string
  id?: string
  m?: string
  sm?: string[]
  eq?: string
  ty?: string
  av?: 1
  s: CompactSet[]
}
interface CompactWorkout {
  id: string
  t: string
  d?: string
  st: string
  et: string
  ua?: string
  ca?: string
  ex: CompactExercise[]
}
interface CompactDataset {
  v: 2
  w: CompactWorkout[]
  bw: [string, number][]
  wn: string[]
  sa?: string
}

export function compactDataset(dataset: Dataset): CompactDataset {
  return {
    v: 2,
    w: dataset.workouts.map((w) => {
      const cw: CompactWorkout = {
        id: w.id,
        t: w.title,
        st: w.start_time,
        et: w.end_time,
        ex: w.exercises.map((ex) => {
          const ce: CompactExercise = {
            i: ex.index,
            t: ex.title,
            s: ex.sets.map((s) => {
              const typeCode = Math.max(0, SET_TYPES.indexOf(s.set_type))
              const tuple: CompactSet = [
                s.index,
                typeCode,
                s.weight_kg,
                s.reps,
                s.rpe,
                s.distance_meters,
                s.duration_seconds,
              ]
              while (tuple.length > 2 && tuple[tuple.length - 1] == null) tuple.pop()
              return tuple
            }),
          }
          if (ex.notes) ce.n = ex.notes
          if (ex.exercise_template_id) ce.id = ex.exercise_template_id
          if (ex.muscle_group) ce.m = ex.muscle_group
          if (ex.secondary_muscles?.length) ce.sm = ex.secondary_muscles
          if (ex.equipment) ce.eq = ex.equipment
          if (ex.exercise_type) ce.ty = ex.exercise_type
          if (ex.assistance_verified) ce.av = 1
          return ce
        }),
      }
      if (w.description) cw.d = w.description
      if (w.updated_at) cw.ua = w.updated_at
      if (w.created_at) cw.ca = w.created_at
      return cw
    }),
    bw: dataset.bodyweights.map((b) => [b.date, b.weightKg]),
    wn: dataset.warnings,
    ...(dataset.syncedAt ? { sa: dataset.syncedAt } : {}),
  }
}

export function expandDataset(raw: unknown): Dataset {
  if (raw && typeof raw === 'object' && 'v' in raw && (raw as { v?: unknown }).v === 2) {
    const c = raw as CompactDataset
    const workouts: HevyWorkout[] = (c.w || []).map((w) => ({
      id: w.id,
      title: w.t,
      description: w.d || '',
      start_time: w.st,
      end_time: w.et,
      ...(w.ua ? { updated_at: w.ua } : {}),
      ...(w.ca ? { created_at: w.ca } : {}),
      exercises: (w.ex || []).map((ex): HevyExercise => ({
        index: ex.i,
        title: ex.t,
        notes: ex.n || '',
        ...(ex.id ? { exercise_template_id: ex.id } : {}),
        ...(ex.m ? { muscle_group: ex.m } : {}),
        secondary_muscles: ex.sm || [],
        ...(ex.eq ? { equipment: ex.eq } : {}),
        ...(ex.ty ? { exercise_type: ex.ty } : {}),
        assistance_verified: ex.av === 1,
        sets: (ex.s || []).map((t): HevySet => ({
          index: Number(t[0] ?? 0),
          set_type: SET_TYPES[Number(t[1] ?? 0)] || 'normal',
          weight_kg: t[2] ?? null,
          reps: t[3] ?? null,
          rpe: t[4] ?? null,
          distance_meters: t[5] ?? null,
          duration_seconds: t[6] ?? null,
        })),
      })),
    }))
    return datasetSchema.parse({
      workouts,
      bodyweights: (c.bw || []).map(([date, weightKg]) => ({ date, weightKg })),
      warnings: c.wn || [],
      ...(c.sa ? { syncedAt: c.sa } : {}),
    })
  }
  return datasetSchema.parse(raw)
}

export function parseAuthString(authString: string): ParsedAuth | null {
  let parsed: unknown = null
  try {
    parsed = JSON.parse(authString)
  } catch {
    return null
  }
  const checked = authSchema.safeParse(parsed)
  return checked.success ? checked.data : null
}

async function identity(value: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    return Array.from(new Uint8Array(digest))
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback deterministic hash for non-secure origins where WebCrypto subtle is unavailable.
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  return `${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`
}

interface PendingSync {
  promise: Promise<Dataset>
  controller: AbortController
  progress: SyncProgress | null
  partial: Dataset | null
  listeners: Set<SyncListeners>
}

const cache = new Map<string, Dataset>()
const authToKey = new Map<string, string>()
const pending = new Map<string, PendingSync>()

export function getCachedDatasetSync(authString: string | null): Dataset | null {
  if (!authString) return null
  const key = authToKey.get(authString)
  return key ? cache.get(key) ?? null : null
}

function readStoredDataset(key: string): Dataset | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const parsed = JSON.parse(sessionStorage.getItem('repiq_dataset') || 'null')
    if (parsed?.identity !== key) return null
    const data = expandDataset(parsed.compact ?? parsed.dataset)
    cache.set(key, data)
    return data
  } catch {
    sessionStorage.removeItem('repiq_dataset')
    return null
  }
}

function writeStoredDataset(key: string, data: Dataset) {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem('repiq_dataset', JSON.stringify({ identity: key, compact: compactDataset(data) }))
  } catch {
    /* In-memory session cache remains available when storage is full. */
  }
}

export async function consumeSyncResponse(
  res: Response,
  callbacks?: {
    onProgress?: (progress: SyncProgress) => void
    onPartial?: (dataset: Dataset, progress: SyncProgress) => void
  }
): Promise<Dataset> {
  if (!res.ok) {
    let message = 'Could not load Hevy workouts.'
    try {
      const body = await res.json()
      if (body?.error && typeof body.error === 'string') message = body.error
    } catch {
      /* Use generic fallback message. */
    }
    throw new Error(message)
  }

  const contentType = res.headers.get('content-type') || ''
  if (!contentType.includes('application/x-ndjson') || !res.body) {
    const body = await res.json()
    return datasetSchema.parse(body.dataset)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finalDataset: Dataset | null = null

  const handleLine = (line: string) => {
    const trimmed = line.trim()
    if (!trimmed) return
    const msg = JSON.parse(trimmed) as {
      type: string
      dataset?: unknown
      loaded?: number
      total?: number
      error?: string
    }
    if (msg.type === 'progress' && typeof msg.loaded === 'number') {
      callbacks?.onProgress?.({ loaded: msg.loaded, total: msg.total })
    } else if (msg.type === 'partial' && msg.dataset) {
      const partial = datasetSchema.parse(msg.dataset)
      callbacks?.onPartial?.(partial, { loaded: msg.loaded ?? partial.workouts.length, total: msg.total })
    } else if (msg.type === 'done' && msg.dataset) {
      finalDataset = datasetSchema.parse(msg.dataset)
    } else if (msg.type === 'error') {
      throw new Error(msg.error || 'Could not load Hevy workouts.')
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) handleLine(line)
    }
    buffer += decoder.decode()
    if (buffer.trim()) handleLine(buffer)
  } finally {
    reader.releaseLock()
  }

  if (!finalDataset) throw new Error('Hevy sync ended before completing. Please retry.')
  return finalDataset
}

export async function loadLive(
  authString: string,
  options?: {
    refresh?: boolean
    onProgress?: (progress: SyncProgress) => void
    onPartial?: (dataset: Dataset, progress: SyncProgress) => void
  }
): Promise<Dataset> {
  const auth = parseAuthString(authString)
  if (!auth) {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('hevy_auth')
      sessionStorage.removeItem('repiq_dataset')
    }
    throw new Error('Your session is no longer valid. Please sign in again.')
  }

  const key = await identity(authString)
  authToKey.set(authString, key)

  if (!cache.has(key)) readStoredDataset(key)
  if (!options?.refresh && cache.has(key)) return cache.get(key)!

  const listener: SyncListeners = {
    onProgress: options?.onProgress,
    onPartial: options?.onPartial,
  }

  const existing = pending.get(key)
  if (existing) {
    existing.listeners.add(listener)
    if (existing.progress) listener.onProgress?.(existing.progress)
    if (existing.partial) {
      listener.onPartial?.(existing.partial, existing.progress ?? { loaded: existing.partial.workouts.length })
    }
    return existing.promise.finally(() => {
      existing.listeners.delete(listener)
    })
  }

  const controller = new AbortController()
  const existingDataset = cache.get(key)
  const allowPartial = !existingDataset

  const entry: PendingSync = {
    promise: Promise.resolve() as unknown as Promise<Dataset>,
    controller,
    progress: null,
    partial: null,
    listeners: new Set([listener]),
  }

  entry.promise = (async () => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const res = await fetch('/api/hevy/workouts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson, application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        authType: auth.type,
        ...auth,
        timezone,
        previous: auth.type === 'api_key' ? existingDataset : undefined,
        partial: allowPartial,
      }),
    })

    const data = await consumeSyncResponse(res, {
      onProgress: (progress) => {
        entry.progress = progress
        for (const l of entry.listeners) l.onProgress?.(progress)
      },
      onPartial: (partial, progress) => {
        entry.partial = partial
        entry.progress = progress
        for (const l of entry.listeners) l.onPartial?.(partial, progress)
      },
    })

    cache.set(key, data)
    writeStoredDataset(key, data)
    return data
  })().finally(() => {
    if (pending.get(key) === entry) pending.delete(key)
  })

  pending.set(key, entry)
  return entry.promise.finally(() => {
    entry.listeners.delete(listener)
  })
}

/** Kick off live workout sync immediately after login so data is already arriving during route transition. */
export function prefetchLive(authString: string) {
  loadLive(authString).catch(() => {
    /* Error will be surfaced cleanly when AppShell mounts and retries if needed. */
  })
}

export function clearSessionCache() {
  for (const entry of pending.values()) entry.controller.abort()
  pending.clear()
  cache.clear()
  authToKey.clear()
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('hevy_auth')
    sessionStorage.removeItem('repiq_dataset')
    sessionStorage.removeItem('repiq_settings')
  }
}
