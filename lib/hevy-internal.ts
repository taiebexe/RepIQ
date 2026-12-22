import { HevyWorkout, LoginResponse, UserBiometrics } from './types'
import { normalizeWorkout } from './domain/normalize'
import { hevyFetch, HevyError } from './hevy/http'

const BASE_URL = 'https://api.hevyapp.com'
const INTERNAL_API_KEY = 'klean_kanteen_insulated'

function internalHeaders(accessToken?: string): HeadersInit {
  const h: HeadersInit = {
    'x-api-key': INTERNAL_API_KEY,
    'Content-Type': 'application/json',
    'Hevy-Platform': 'web',
  }
  if (accessToken) {
    h['Authorization'] = `Bearer ${accessToken}`
  }
  return h
}

/** Hevy may send expiry as epoch seconds, epoch ms, or an ISO date string. Normalize to epoch ms. */
export function toEpochMs(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value < 1e12 ? value * 1000 : value
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value)
    if (Number.isFinite(n)) return toEpochMs(n)
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

export async function loginWithCredentials(
  emailOrUsername: string,
  password: string,
  recaptchaToken: string
): Promise<LoginResponse> {
  let res: Response
  try {
    res = await hevyFetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: internalHeaders(),
      body: JSON.stringify({
        emailOrUsername,
        password,
        recaptchaToken,
        useAuth2_0: true,
      }),
    })
  } catch (err) {
    // Hevy answers a wrong email/password with a 4xx; say so plainly.
    if (err instanceof HevyError && [400, 401, 403, 404, 422].includes(err.status)) {
      throw new HevyError(401, 'Incorrect email/username or password.')
    }
    throw err
  }

  const data = await res.json()
  return {
    access_token: data.access_token || data.auth_token,
    refresh_token: data.refresh_token,
    user_id: data.user_id,
    expires_at: toEpochMs(data.expires_at),
    username: data.username,
  }
}

export async function refreshToken(
  refreshTok: string
): Promise<LoginResponse> {
  const res = await hevyFetch(`${BASE_URL}/refresh_token`, {
    method: 'POST',
    headers: internalHeaders(),
    body: JSON.stringify({ refresh_token: refreshTok }),
  })

  if (!res.ok) throw new Error('Token refresh failed')

  const data = await res.json()
  return {
    access_token: data.access_token || data.auth_token,
    refresh_token: data.refresh_token,
    user_id: data.user_id,
    expires_at: toEpochMs(data.expires_at),
  }
}

export async function fetchUserAccount(accessToken: string) {
  const res = await hevyFetch(`${BASE_URL}/user/account`, {
    headers: internalHeaders(accessToken),
  })
  if (!res.ok) throw new Error('Failed to fetch user account')
  return res.json()
}

export async function fetchUserBiometrics(accessToken: string): Promise<UserBiometrics> {
  try {
    const account = await fetchUserAccount(accessToken)
    return {
      weightKg: account.weight_kg ?? account.body_weight_kg ?? null,
      heightCm: account.height_cm ?? null,
      age: account.date_of_birth
        ? Math.floor(
            (Date.now() - new Date(account.date_of_birth).getTime()) /
              (365.25 * 24 * 60 * 60 * 1000)
          )
        : null,
      gender: account.gender ?? null,
    }
  } catch {
    return { weightKg: null, heightCm: null, age: null, gender: null }
  }
}

export interface InternalSyncOptions {
  onProgress?: (info: { loaded: number }) => void
  onPartial?: (workouts: HevyWorkout[]) => void
}

const INTERNAL_PAGE_SIZE = 5
const INTERNAL_WAVE_CONCURRENCY = 5

async function fetchWorkoutPageInternal(
  accessToken: string,
  username: string,
  offset: number,
  signal?: AbortSignal
): Promise<unknown[]> {
  const res = await hevyFetch(
    `${BASE_URL}/user_workouts_paged?offset=${offset}&username=${encodeURIComponent(username)}`,
    { headers: internalHeaders(accessToken), signal }
  )
  const data: unknown = await res.json()
  const workouts = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && 'workouts' in data
      ? (data as { workouts: unknown }).workouts
      : null
  if (!Array.isArray(workouts)) throw new Error('Hevy returned an invalid workout page.')
  return workouts
}

function sortedWorkouts(map: Map<string, HevyWorkout>): HevyWorkout[] {
  return [...map.values()].sort((a, b) => a.start_time.localeCompare(b.start_time))
}

export async function fetchAllWorkoutsInternal(
  accessToken: string,
  username: string,
  options?: InternalSyncOptions
): Promise<HevyWorkout[]> {
  const allWorkouts = new Map<string, HevyWorkout>()

  // Fetch offset 0 alone first so auth errors, empty accounts, and tiny histories fail/finish fast.
  const firstPage = await fetchWorkoutPageInternal(accessToken, username, 0)
  if (!firstPage.length) return []
  for (const raw of firstPage) {
    const w = normalizeWorkout(raw)
    allWorkouts.set(w.id, w)
  }
  options?.onProgress?.({ loaded: allWorkouts.size })
  if (firstPage.length < INTERNAL_PAGE_SIZE) return sortedWorkouts(allWorkouts)

  let emittedPartial = false

  for (let baseOffset = INTERNAL_PAGE_SIZE; baseOffset < 50000; baseOffset += INTERNAL_PAGE_SIZE * INTERNAL_WAVE_CONCURRENCY) {
    const offsets: number[] = []
    for (let i = 0; i < INTERNAL_WAVE_CONCURRENCY; i++) {
      const nextOffset = baseOffset + i * INTERNAL_PAGE_SIZE
      if (nextOffset < 50000) offsets.push(nextOffset)
    }

    const waveController = new AbortController()
    const wavePromises = offsets.map((offset) => {
      const p = fetchWorkoutPageInternal(accessToken, username, offset, waveController.signal)
      // Prevent unhandled rejections if an earlier page in this wave hits EOF or throws and aborts trailing requests.
      p.catch(() => {})
      return p
    })

    try {
      for (const promise of wavePromises) {
        const page = await promise
        if (!page.length) {
          waveController.abort()
          return sortedWorkouts(allWorkouts)
        }
        let added = 0
        for (const raw of page) {
          const w = normalizeWorkout(raw)
          if (!allWorkouts.has(w.id)) added++
          allWorkouts.set(w.id, w)
        }
        if (!added) throw new Error('Hevy pagination did not advance.')
        if (page.length < INTERNAL_PAGE_SIZE) {
          waveController.abort()
          return sortedWorkouts(allWorkouts)
        }
      }
    } catch (err) {
      waveController.abort()
      throw err
    }

    options?.onProgress?.({ loaded: allWorkouts.size })

    // After the first full concurrent wave (~30 newest workouts), let the UI hydrate immediately
    // while the remaining historical waves continue loading.
    if (!emittedPartial) {
      emittedPartial = true
      options?.onPartial?.(sortedWorkouts(allWorkouts))
    }
  }

  throw new Error('Hevy workout history exceeds the supported import size.')
}
