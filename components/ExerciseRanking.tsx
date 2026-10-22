'use client'

import { ExerciseRank } from '@/lib/types'
import { muscleColor } from '@/lib/theme'
import { formatNumber } from '@/lib/format'
import { Empty } from './ui'

const TREND = {
  up: { arrow: '↑', label: 'Rising', className: 'text-positive' },
  down: { arrow: '↓', label: 'Falling', className: 'text-negative' },
  stable: { arrow: '→', label: 'Steady', className: 'text-muted' },
}

export default function ExerciseRanking({ data }: { data: ExerciseRank[] }) {
  if (data.length === 0) {
    return (
      <div className="px-5 pb-4">
        <Empty>No exercises logged yet.</Empty>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-[13px]">
        <thead>
          <tr className="border-y border-line text-xs text-muted">
            <th scope="col" className="w-10 py-2.5 pl-5 pr-2 font-medium">#</th>
            <th scope="col" className="py-2.5 pr-4 font-medium">Exercise</th>
            <th scope="col" className="py-2.5 pr-4 text-right font-medium">Sessions</th>
            <th scope="col" className="py-2.5 pr-4 text-right font-medium">Volume</th>
            <th scope="col" className="py-2.5 pr-4 text-right font-medium">Best est. 1RM</th>
            <th scope="col" className="py-2.5 pr-5 text-right font-medium">Trend</th>
          </tr>
        </thead>
        <tbody className="tnum">
          {data.map((ex, i) => {
            const trend = TREND[ex.trend]
            return (
              <tr key={ex.title} className="border-b border-line/60 last:border-0 hover:bg-raised/40">
                <td className="py-3 pl-5 pr-2 text-faint">{i + 1}</td>
                <td className="py-3 pr-4">
                  <p className="font-medium text-ink">{ex.title}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: muscleColor(ex.muscleGroup) }} />
                    {ex.muscleGroup}
                  </p>
                </td>
                <td className="py-3 pr-4 text-right text-ink-2">{ex.sessions}</td>
                <td className="py-3 pr-4 text-right text-ink-2">
                  {ex.totalVolume > 0 ? `${formatNumber(Math.round(ex.totalVolume / 100) / 10)} t` : '—'}
                </td>
                <td className="py-3 pr-4 text-right font-medium text-ink">
                  {ex.best1RM > 0 ? `${ex.best1RM} kg` : '—'}
                </td>
                <td className={`py-3 pr-5 text-right ${trend.className}`}>
                  <span aria-hidden="true" className="mr-1">{trend.arrow}</span>
                  {trend.label}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
