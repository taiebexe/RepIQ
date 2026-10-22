import { guard, apiError } from '@/lib/server/security'
import { NextResponse } from 'next/server'
import { generateInsights } from '@/lib/insights'
import { PlateauSignal } from '@/lib/types'

export async function POST(req: Request) {
  try {
    await guard(req, 'coach', 6)
    const { aiContext, plateaus } = (await req.json()) as {
      aiContext: string
      plateaus: PlateauSignal[]
    }

    if (!aiContext) {
      return NextResponse.json(
        { error: 'aiContext is required' },
        { status: 400 }
      )
    }

    const insights = await generateInsights(aiContext, plateaus || [])
    return NextResponse.json({ insights })
  } catch (err) {
    return apiError(err)
  }
}
