import { z } from 'zod'
import { normalizeWorkout, templateSchema, datasetSchema, type Template } from '../domain/normalize'
import type { Dataset } from '../metrics/types'
import { hevyFetch, HevyError } from './http'

const BASE = 'https://api.hevyapp.com/v1'
const MAX_PAGES = 10000
const DEFAULT_CONCURRENCY = 5

const pageSchema = z.object({
  page: z.number().int().positive(),
  page_count: z.number().int().nonnegative(),
})

const bodyweightSchema = z.object({
  date: z.iso.date(),
  weight_kg: z.number().positive().max(600).nullable(),
})

const workoutEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('updated'), workout: z.unknown() }),
  z.object({ type: z.literal('deleted'), id: z.string() }),
])

export interface PublicSyncOptions {
  onProgress?: (info: { loaded: number; total?: number }) => void
  onPartial?: (dataset: Dataset, info: { loaded: number; total?: number }) => void
}

async function get(path: string, key: string) {
  return (await hevyFetch(`${BASE}${path}`, { headers: { 'api-key': key } })).json() as Promise<unknown>
}

async function fetchPage(path: string, key: string, field: string, page: number, pageSize: number) {
  const sep = path.includes('?') ? '&' : '?'
  const raw = await get(`${path}${sep}page=${page}&pageSize=${pageSize}`, key)
  const parsed = pageSchema.passthrough().parse(raw)
  const items = z.array(z.unknown()).parse(parsed[field])
  if (parsed.page !== page) throw new Error('Hevy pagination did not advance.')
  if (page < parsed.page_count && !items.length) {
    throw new Error('Hevy returned an incomplete page. Retry sync.')
  }
  return { pageCount: parsed.page_count, items }
}

async function pages(
  path: string,
  key: string,
  field: string,
  opts?: {
    pageSize?: number
    concurrency?: number
    onWave?: (itemsSoFar: unknown[], pageCount: number, done: boolean) => void
  }
): Promise<unknown[]> {
  const pageSize = opts?.pageSize ?? 10
  const concurrency = opts?.concurrency ?? DEFAULT_CONCURRENCY

  const first = await fetchPage(path, key, field, 1, pageSize)
  const result: unknown[] = [...first.items]
  if (1 >= first.pageCount) {
    opts?.onWave?.(result, first.pageCount, true)
    return result
  }
  if (first.pageCount > MAX_PAGES) {
    throw new Error('Workout history exceeds the supported import size.')
  }
  opts?.onWave?.(result, first.pageCount, false)

  for (let start = 2; start <= first.pageCount; start += concurrency) {
    const end = Math.min(start + concurrency - 1, first.pageCount)
    const wavePages: number[] = []
    for (let p = start; p <= end; p++) wavePages.push(p)

    const waveResults = await Promise.all(
      wavePages.map((p) => fetchPage(path, key, field, p, pageSize))
    )
    for (const page of waveResults) {
      result.push(...page.items)
    }
    opts?.onWave?.(result, first.pageCount, end >= first.pageCount)
  }

  return result
}

async function fetchTemplates(key: string): Promise<{ templates: Map<string, Template>; warning?: string }> {
  const templates = new Map<string, Template>()
  try {
    // Hevy's /v1/exercise_templates supports up to 100 templates per page.
    for (const raw of await pages('/exercise_templates', key, 'exercise_templates', { pageSize: 100 })) {
      const t = templateSchema.parse(raw)
      templates.set(t.id, t)
    }
    return { templates }
  } catch (err) {
    if (err instanceof HevyError && err.status === 401) throw err
    return {
      templates,
      warning: 'Exercise metadata unavailable. Unknown exercise types and muscles are shown explicitly.',
    }
  }
}

async function fetchBodyweights(key: string): Promise<{ bodyweights: Dataset['bodyweights']; warning?: string }> {
  const bodyweights: Dataset['bodyweights'] = []
  try {
    for (const raw of await pages('/body_measurements', key, 'body_measurements')) {
      const b = bodyweightSchema.parse(raw)
      if (b.weight_kg) bodyweights.push({ date: b.date, weightKg: b.weight_kg })
    }
    return { bodyweights }
  } catch {
    return {
      bodyweights,
      warning: 'Dated bodyweight unavailable. Enter a bodyweight override for estimates.',
    }
  }
}

export async function syncPublic(
  key: string,
  previous?: Dataset,
  options?: PublicSyncOptions
): Promise<Dataset> {
  const syncedAt = new Date().toISOString()

  if (previous?.syncedAt) {
    const cache = datasetSchema.parse(previous)
    const [rawEvents, bwResult] = await Promise.all([
      pages(`/workouts/events?since=${encodeURIComponent(cache.syncedAt!)}`, key, 'events'),
      fetchBodyweights(key),
    ])

    const parsedEvents = rawEvents.map((raw) => workoutEventSchema.parse(raw))
    const hasUpdates = parsedEvents.some((e) => e.type === 'updated')

    // Skip fetching the full exercise template catalog when no workouts were added or edited.
    const tplResult = hasUpdates
      ? await fetchTemplates(key)
      : { templates: new Map<string, Template>(), warning: undefined }

    const warnings = [tplResult.warning, bwResult.warning].filter((w): w is string => !!w)
    // Re-enrich cached domain data without throwing away normalized exercise metadata.
    const map = new Map(previous.workouts.map((w) => [w.id, w]))
    const seen = new Set<string>()
    for (const event of parsedEvents) {
      const w = event.type === 'updated' ? normalizeWorkout(event.workout, tplResult.templates) : null
      const id = w ? w.id : (event as { id: string }).id
      if (seen.has(id)) continue
      seen.add(id)
      if (w) map.set(id, w)
      else map.delete(id)
    }

    const workouts = [...map.values()].sort((a, b) => a.start_time.localeCompare(b.start_time))
    return { workouts, bodyweights: bwResult.bodyweights, warnings, syncedAt }
  }

  // Full sync: fetch exercise templates, body measurements, and workouts concurrently.
  const templatesPromise = fetchTemplates(key)
  const bodyweightsPromise = fetchBodyweights(key)
  // Attach no-op catch handlers so if workouts fails early, parallel promises never become unhandled rejections.
  templatesPromise.catch(() => {})
  bodyweightsPromise.catch(() => {})

  let emittedPartial = false
  let finished = false
  let pendingPartial: Promise<void> | null = null

  const rawWorkouts = await pages('/workouts', key, 'workouts', {
    pageSize: 10,
    onWave: (itemsSoFar, pageCount, done) => {
      const total = done ? itemsSoFar.length : pageCount * 10
      options?.onProgress?.({ loaded: itemsSoFar.length, total })

      // Once we have the first batch of recent workouts (e.g. >= 20) and more pages are still
      // loading, emit a partial snapshot so the dashboard becomes interactive right away.
      if (!done && !emittedPartial && options?.onPartial && itemsSoFar.length >= 20) {
        emittedPartial = true
        const snapshotRaw = [...itemsSoFar]
        pendingPartial = Promise.all([templatesPromise, bodyweightsPromise])
          .then(([tplRes, bwRes]) => {
            if (finished) return
            const warnings = [tplRes.warning, bwRes.warning].filter((w): w is string => !!w)
            const normalized = snapshotRaw.map((w) => normalizeWorkout(w, tplRes.templates))
            const unique = [...new Map(normalized.map((w) => [w.id, w])).values()].sort((a, b) =>
              a.start_time.localeCompare(b.start_time)
            )
            options.onPartial?.(
              { workouts: unique, bodyweights: bwRes.bodyweights, warnings, syncedAt },
              { loaded: unique.length, total }
            )
          })
          .catch(() => {})
      }
    },
  })

  finished = true
  const [tplResult, bwResult] = await Promise.all([templatesPromise, bodyweightsPromise])
  if (pendingPartial) await pendingPartial

  const warnings = [tplResult.warning, bwResult.warning].filter((w): w is string => !!w)
  const normalized = rawWorkouts.map((w) => normalizeWorkout(w, tplResult.templates))
  const workouts = [...new Map(normalized.map((w) => [w.id, w])).values()].sort((a, b) =>
    a.start_time.localeCompare(b.start_time)
  )

  return { workouts, bodyweights: bwResult.bodyweights, warnings, syncedAt }
}
