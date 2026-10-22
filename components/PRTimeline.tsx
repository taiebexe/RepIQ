'use client'

import { formatLongDate } from '@/lib/format'
import { Empty } from './ui'

interface PR {
  exercise: string
  type: string
  value: number
  date: string
}

// "best_weight" -> "Best weight"
function prettyType(type: string) {
  const t = type.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase()
  return t.replace(/\b1rm\b/, '1RM').replace(/^./, (c) => c.toUpperCase())
}

function formatValue(pr: PR) {
  const t = pr.type.toLowerCase()
  const value = Math.round(pr.value * 10) / 10
  if (t.includes('rep')) return `${value} reps`
  if (t.includes('distance')) return `${value} m`
  if (t.includes('duration') || t.includes('time')) return `${value} s`
  if (t.includes('weight') || t.includes('1rm') || t.includes('volume')) return `${value} kg`
  return String(value)
}

export default function PRTimeline({ data }: { data: PR[] }) {
  if (data.length === 0) {
    return <Empty>No personal records found in your history yet.</Empty>
  }

  const grouped: Record<string, PR[]> = {}
  for (const pr of data) {
    if (!grouped[pr.date]) grouped[pr.date] = []
    grouped[pr.date].push(pr)
  }
  const dates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  return (
    <div className="space-y-5">
      {dates.map((date) => (
        <div key={date}>
          <p className="mb-2 text-xs font-medium text-muted">{formatLongDate(date)}</p>
          <ul className="divide-y divide-line rounded-md border border-line">
            {grouped[date].map((pr, i) => (
              <li key={i} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">{pr.exercise}</p>
                  <p className="text-xs text-muted">{prettyType(pr.type)}</p>
                </div>
                <span className="tnum shrink-0 text-[13px] font-semibold text-ink">{formatValue(pr)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
