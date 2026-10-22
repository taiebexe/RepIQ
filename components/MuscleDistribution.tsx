'use client'

import { MuscleDistribution as MuscleDistData } from '@/lib/types'
import { muscleColor } from '@/lib/theme'
import { formatNumber } from '@/lib/format'
import { Empty } from './ui'

export default function MuscleDistribution({ data }: { data: MuscleDistData[] }) {
  if (data.length === 0) {
    return <Empty height={280}>No muscle group data yet.</Empty>
  }

  const sorted = [...data].sort((a, b) => b.sets - a.sets)
  const max = Math.max(...sorted.map((d) => d.sets), 1)

  return (
    <ul className="space-y-3.5">
      {sorted.map((d) => (
        <li key={d.group}>
          <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
            <span className="flex items-center gap-2 text-ink-2">
              <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: muscleColor(d.group) }} />
              {d.group}
            </span>
            <span className="tnum text-muted">
              {formatNumber(d.sets)} sets
              <span className="ml-2 inline-block w-9 text-right font-medium text-ink">{d.percentage}%</span>
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full rounded-full"
              style={{ width: `${(d.sets / max) * 100}%`, backgroundColor: muscleColor(d.group) }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
