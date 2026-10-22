'use client'

import { useState } from 'react'
import { NutritionHint, SummaryStats } from '@/lib/types'
import { Button, Skeleton } from './ui'

const LABELS: Record<string, string> = {
  calories: 'Calories',
  protein: 'Protein',
  recovery: 'Recovery',
  hydration: 'Hydration',
  timing: 'Timing',
}

export default function NutritionHints({
  aiContext,
  biometrics,
  summary,
}: {
  aiContext: string
  biometrics?: { weightKg: number | null; heightCm: number | null; age: number | null; gender: string | null }
  summary: SummaryStats
}) {
  const [hints, setHints] = useState<NutritionHint[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function generate() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/nutrition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiContext, biometrics, summary }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setHints(data.hints || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load guidance.')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i}>
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-2 h-3 w-full" />
            <Skeleton className="mt-1.5 h-3 w-4/5" />
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div>
        <p className="text-[13px] text-negative">{error}</p>
        <Button variant="secondary" onClick={generate} className="mt-3">
          Try again
        </Button>
      </div>
    )
  }

  if (!hints) {
    const stats = [
      biometrics?.weightKg && `${biometrics.weightKg} kg`,
      biometrics?.heightCm && `${biometrics.heightCm} cm`,
      biometrics?.age && `${biometrics.age} years`,
    ].filter(Boolean)

    return (
      <div>
        <p className="text-[13px] leading-relaxed text-muted">
          {stats.length > 0
            ? `Based on your training load and body stats from Hevy (${stats.join(', ')}).`
            : 'Based on your training load. Add your weight and height in Hevy for specific calorie and protein numbers.'}
        </p>
        <Button onClick={generate} className="mt-4">
          Get guidance
        </Button>
      </div>
    )
  }

  if (hints.length === 0) {
    return <p className="text-[13px] text-muted">No guidance available right now.</p>
  }

  return (
    <div>
      <dl className="divide-y divide-line">
        {hints.map((hint, i) => (
          <div key={i} className="py-3.5 first:pt-0">
            <dt className="flex items-baseline gap-2">
              <span className="text-xs font-medium text-accent">{LABELS[hint.type] || 'Note'}</span>
              <span className="text-[13px] font-medium text-ink">{hint.title}</span>
            </dt>
            <dd className="mt-1 text-[13px] leading-relaxed text-muted">{hint.body}</dd>
          </div>
        ))}
      </dl>
      <Button variant="ghost" onClick={generate} className="-ml-3 mt-1">
        Regenerate
      </Button>
    </div>
  )
}
