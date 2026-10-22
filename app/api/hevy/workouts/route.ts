import { NextResponse } from 'next/server'
import { z } from 'zod'
import { syncPublic } from '@/lib/hevy/public'
import { fetchAllWorkoutsInternal } from '@/lib/hevy-internal'
import { analyze } from '@/lib/analytics'
import { datasetSchema } from '@/lib/domain/normalize'
import { guard, readJson, apiError, privateHeaders } from '@/lib/server/security'
import { validTimezone, type Dataset } from '@/lib/metrics'
const schema = z.object({ authType: z.enum(['api_key', 'credentials']).default('api_key'), apiKey: z.string().max(300).optional(), accessToken: z.string().max(10000).optional(), username: z.string().max(300).optional(), timezone: z.string().max(100).default('UTC'), estimator: z.enum(['epley', 'brzycki', 'average']).default('epley'), manualBodyweight: z.number().positive().max(600).optional(), previous: datasetSchema.optional() })
export const maxDuration = 60
export async function POST(req: Request) {
  try {
    await guard(req, 'sync', 4)
    const body = await readJson(req, schema, 8_000_000)
    let dataset: Dataset
    if (body.authType === 'credentials') {
      if (!body.accessToken || !body.username) throw new Error('Missing session')
      dataset = { workouts: await fetchAllWorkoutsInternal(body.accessToken, body.username), bodyweights: [], warnings: ['Internal Hevy integration: metadata and dated bodyweight may be unavailable.'], syncedAt: new Date().toISOString() }
    } else {
      if (!body.apiKey) throw new Error('Missing key')
      // Cached workouts are validated by the client cache loader and treated as untrusted metric input only.
      dataset = await syncPublic(body.apiKey, body.previous)
    }
    const context = { now: new Date().toISOString(), timezone: validTimezone(body.timezone), estimator: body.estimator, bodyweights: dataset.bodyweights, manualBodyweight: body.manualBodyweight }
    return NextResponse.json({ ...analyze(dataset.workouts, context), dataset }, { headers: privateHeaders })
  } catch (err) { return apiError(err) }
}
