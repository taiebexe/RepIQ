import { NextResponse } from 'next/server'
import { z } from 'zod'
import { hevyFetch } from '@/lib/hevy/http'
import { guard, readJson, apiError, privateHeaders } from '@/lib/server/security'
export async function POST(req: Request) {
  try {
    await guard(req, 'validate', 8)
    const { apiKey } = await readJson(req, z.object({ apiKey: z.string().trim().min(1).max(300) }))
    await hevyFetch('https://api.hevyapp.com/v1/workouts/count', { headers: { 'api-key': apiKey } })
    return NextResponse.json({ valid: true }, { headers: privateHeaders })
  } catch (err) { return apiError(err) }
}
