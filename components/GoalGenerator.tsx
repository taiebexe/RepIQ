'use client'

import { useState } from 'react'
import { StrengthGoal } from '@/lib/types'
import { Button, Skeleton } from './ui'

export default function GoalGenerator({
  aiContext,
  topLifts,
  biometrics,
}: {
  aiContext: string
  topLifts: Record<string, import('@/lib/types').LiftSession[]>
  biometrics?: { weightKg: number | null; heightCm: number | null; age: number | null; gender: string | null }
}) {
  const [goals, setGoals] = useState<StrengthGoal[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function generate() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiContext, topLifts, biometrics }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setGoals(data.goals || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create targets.')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i}>
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-2.5 h-1.5 w-full" />
            <Skeleton className="mt-2.5 h-3 w-2/3" />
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

  if (!goals) {
    return (
      <div>
        <p className="text-[13px] leading-relaxed text-muted">
          Get a target for each of your main lifts, based on how fast they have been moving.
        </p>
        <Button onClick={generate} className="mt-4">
          Create targets
        </Button>
      </div>
    )
  }

  if (goals.length === 0) {
    return <p className="text-[13px] text-muted">Not enough data yet. Log a few more sessions of your main lifts.</p>
  }

  return (
    <div>
      <ul className="divide-y divide-line">
        {goals.map((goal, i) => {
          const pct = goal.current1RM > 0 ? ((goal.target1RM - goal.current1RM) / goal.current1RM) * 100 : 0
          const progress = goal.target1RM > 0 ? Math.min((goal.current1RM / goal.target1RM) * 100, 100) : 0
          return (
            <li key={i} className="py-4 first:pt-0">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[13px] font-medium text-ink">{goal.exercise}</p>
                <p className="tnum shrink-0 text-[13px] text-muted">
                  {goal.current1RM} → <span className="font-semibold text-ink">{goal.target1RM} kg</span>
                  <span className="ml-2 text-xs text-positive">+{pct.toFixed(1)}%</span>
                </p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
                <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">{goal.weeklyPlan}</p>
            </li>
          )
        })}
      </ul>
      <Button variant="ghost" onClick={generate} className="-ml-3 mt-1">
        Regenerate
      </Button>
    </div>
  )
}
