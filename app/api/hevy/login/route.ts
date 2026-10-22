import { NextResponse } from 'next/server'
import { z } from 'zod'
import { loginWithCredentials, fetchUserAccount } from '@/lib/hevy-internal'
import { getRecaptchaToken } from '@/lib/recaptcha'
import { guard, readJson, apiError, privateHeaders, RequestError } from '@/lib/server/security'
export const maxDuration = 30
export async function POST(req: Request) {
  try {
    await guard(req, 'login', 4)
    const { emailOrUsername, password } = await readJson(req, z.object({ emailOrUsername: z.string().trim().min(1).max(300), password: z.string().min(1).max(1000) }))
    let recaptchaToken: string
    try {
      recaptchaToken = await getRecaptchaToken()
    } catch (err) {
      console.error('[repiq] reCAPTCHA token failed:', err instanceof Error ? err.message : String(err))
      throw new RequestError(503, 'Hevy sign-in is unavailable right now. Try again in a moment, or connect with an API key.')
    }
    const data = await loginWithCredentials(emailOrUsername, password, recaptchaToken)
    let username = data.username
    if (!username) { try { username = (await fetchUserAccount(data.access_token)).username } catch { /* Optional profile data. */ } }
    return NextResponse.json({ accessToken: data.access_token, expiresAt: data.expires_at, username: username || emailOrUsername }, { headers: privateHeaders })
  } catch (err) { return apiError(err) }
}
