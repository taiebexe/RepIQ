'use client'

import { PlateauSignal } from '@/lib/types'

const TREND = {
  plateau: { label: 'Stalled', arrow: '→', className: 'text-caution' },
  declining: { label: 'Declining', arrow: '↓', className: 'text-negative' },
  gaining: { label: 'Rising', arrow: '↑', className: 'text-positive' },
}

export default function PlateauSection({ plateaus }: { plateaus: PlateauSignal[] }) {
  if (plateaus.length === 0) {
    return (
      <div className="px-5 pb-4">
        <p className="text-[13px] font-medium text-ink">Nothing to flag</p>
        <p className="mt-1 text-[13px] text-muted">
          No supported stall signal. At least four sessions across three weeks are needed.
        </p>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-line border-t border-line">
      {plateaus.map((p) => {
        const trend = TREND[p.trend] || TREND.plateau
        return (
          <li key={p.exercise} className="flex items-start justify-between gap-4 px-5 py-3.5">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink">{p.exercise}</p>
              <p className="mt-0.5 text-xs text-muted">
                {p.sessionsStalled} sessions over {p.weeks?.toFixed(1)} weeks · slope {p.slope?.toFixed(2)}%/wk · {p.confidence} confidence.
                Best e1RM: {p.lastPRWeightKg.toFixed(1)} kg

              </p>
            </div>
            <span className={`shrink-0 text-xs font-medium ${trend.className}`}>
              <span aria-hidden="true" className="mr-1">{trend.arrow}</span>
              {trend.label}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
