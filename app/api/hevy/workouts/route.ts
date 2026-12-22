import { NextResponse } from 'next/server'
import { z } from 'zod'
import { syncPublic } from '@/lib/hevy/public'
import { fetchAllWorkoutsInternal } from '@/lib/hevy-internal'
import { datasetSchema } from '@/lib/domain/normalize'
import { guard, readJson, apiError, resolveApiError, privateHeaders, RequestError } from '@/lib/server/security'
import type { Dataset } from '@/lib/metrics'

const INTERNAL_WARNINGS = ['Internal Hevy integration: metadata and dated bodyweight may be unavailable.']

const schema = z.object({
  authType: z.enum(['api_key', 'credentials']).default('api_key'),
  apiKey: z.string().max(300).optional(),
  accessToken: z.string().max(10000).optional(),
  username: z.string().max(300).optional(),
  timezone: z.string().max(100).default('UTC'),
  estimator: z.enum(['epley', 'brzycki', 'average']).default('epley'),
  manualBodyweight: z.number().positive().max(600).optional(),
  previous: datasetSchema.optional(),
  partial: z.boolean().default(false),
})

export const maxDuration = 60

export async function POST(req: Request) {
  try {
    await guard(req, 'sync', 4)
    const body = await readJson(req, schema, 8_000_000)

    if (body.authType === 'credentials') {
      if (!body.accessToken || !body.username) throw new RequestError(400, 'Missing session.')
    } else if (!body.apiKey) {
      throw new RequestError(400, 'Missing API key.')
    }

    const wantsStream = req.headers.get('accept')?.includes('application/x-ndjson') ?? false

    if (!wantsStream) {
      const dataset = await loadDataset(body)
      return NextResponse.json({ dataset }, { headers: privateHeaders })
    }

    const encoder = new TextEncoder()
    let closed = false

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (payload: Record<string, unknown>) => {
          if (closed) return
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`))
          } catch {
            closed = true
          }
        }

        try {
          const dataset = await loadDataset(body, {
            onProgress: (info) => send({ type: 'progress', ...info }),
            onPartial: body.partial
              ? (partialDataset, info) => send({ type: 'partial', dataset: partialDataset, ...info })
              : undefined,
          })
          send({ type: 'done', dataset })
        } catch (err) {
          const { status, message } = resolveApiError(err)
          send({ type: 'error', status, error: message })
        } finally {
          if (!closed) {
            closed = true
            try {
              controller.close()
            } catch {
              /* Already closed by client disconnect. */
            }
          }
        }
      },
      cancel() {
        closed = true
      },
    })

    return new Response(stream, {
      status: 200,
      headers: {
        ...privateHeaders,
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (err) {
    return apiError(err)
  }
}

async function loadDataset(
  body: z.infer<typeof schema>,
  callbacks?: {
    onProgress?: (info: { loaded: number; total?: number }) => void
    onPartial?: (dataset: Dataset, info: { loaded: number; total?: number }) => void
  }
): Promise<Dataset> {
  if (body.authType === 'credentials') {
    const syncedAt = new Date().toISOString()
    const workouts = await fetchAllWorkoutsInternal(body.accessToken!, body.username!, {
      onProgress: callbacks?.onProgress,
      onPartial: callbacks?.onPartial
        ? (partialWorkouts) =>
            callbacks.onPartial?.(
              { workouts: partialWorkouts, bodyweights: [], warnings: INTERNAL_WARNINGS, syncedAt },
              { loaded: partialWorkouts.length }
            )
        : undefined,
    })
    return { workouts, bodyweights: [], warnings: INTERNAL_WARNINGS, syncedAt }
  }

  // Cached workouts are validated by the client cache loader and treated as untrusted metric input only.
  return syncPublic(body.apiKey!, body.previous, callbacks)
}
