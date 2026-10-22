'use client'

import { RepRangeBreakdown } from '@/lib/types'
import { formatNumber } from '@/lib/format'
import { Empty } from './ui'

// "Strength (1-5)" -> { name: "Strength", reps: "1–5 reps" }
function splitLabel(range: string) {
  const match = range.match(/^(.*?)\s*\((.*)\)$/)
  if (!match) return { name: range, reps: '' }
  return { name: match[1], reps: `${match[2].replace('-', '–')} reps` }
}

export default function RepRangeChart({ data }: { data: RepRangeBreakdown[] }) {
  if (data.length === 0) {
    return <Empty>No rep data yet.</Empty>
  }

  const top = data.reduce((best, d) => (d.count > best.count ? d : best), data[0])
  const max = Math.max(...data.map((d) => d.count), 1)

  return (
    <div>
      <p className="text-xs text-muted">Most of your sets</p>
      <p className="text-2xl font-semibold tracking-tight text-ink">{splitLabel(top.range).reps}</p>

      <ul className="mt-5 space-y-3.5">
        {data.map((d) => {
          const { name, reps } = splitLabel(d.range)
          return (
            <li key={d.range}>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                <span className="text-ink-2">
                  {name}
                  <span className="ml-1.5 text-xs text-faint">{reps}</span>
                </span>
                <span className="tnum text-muted">
                  {formatNumber(d.count)}
                  <span className="ml-2 inline-block w-9 text-right font-medium text-ink">{d.percentage}%</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.max((d.count / max) * 100, 1)}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
