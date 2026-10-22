'use client'

import { useEffect, useRef, useState } from 'react'
import { FrequencyDay } from '@/lib/types'
import { accentShade, colors } from '@/lib/theme'

function cellColor(count: number): string {
  if (count <= 0) return colors.line
  if (count === 1) return accentShade(0.55)
  if (count === 2) return accentShade(0.8)
  return colors.accent
}

const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun']

function describe(date: string, count: number) {
  const d = new Date(date + 'T00:00:00')
  const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  if (count === 0) return `${day} — rest day`
  return `${day} — ${count} workout${count === 1 ? '' : 's'}`
}

export default function FrequencyGrid({ data }: { data: FrequencyDay[] }) {
  const [hovered, setHovered] = useState<{ date: string; count: number } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // On narrow screens, start scrolled to the most recent weeks
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const totalWorkouts = data.reduce((sum, d) => sum + d.count, 0)
  const activeDays = data.filter((d) => d.count > 0).length

  const firstDate = new Date((data[0]?.date || new Date().toISOString().split('T')[0]) + 'T00:00:00')
  const firstDow = (firstDate.getDay() + 6) % 7

  type Cell = { date: string; count: number; empty: boolean }
  const cells: Cell[] = []
  for (let i = 0; i < firstDow; i++) cells.push({ date: '', count: 0, empty: true })
  for (const d of data) cells.push({ date: d.date, count: d.count, empty: false })
  while (cells.length % 7 !== 0) cells.push({ date: '', count: 0, empty: true })

  const numCols = Math.ceil(cells.length / 7)
  const columns: Cell[][] = []
  for (let c = 0; c < numCols; c++) columns.push(cells.slice(c * 7, c * 7 + 7))

  // Month label above the first column that starts a new month
  const monthLabels: (string | null)[] = columns.map((col, i) => {
    const first = col.find((c) => !c.empty)
    if (!first) return null
    const d = new Date(first.date + 'T00:00:00')
    const prev = i > 0 ? columns[i - 1].find((c) => !c.empty) : null
    const prevMonth = prev ? new Date(prev.date + 'T00:00:00').getMonth() : -1
    return d.getMonth() !== prevMonth && d.getDate() <= 7
      ? d.toLocaleDateString('en-US', { month: 'short' })
      : null
  })

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-6">
          <p className="text-[13px] text-muted">
            <span className="mr-1 text-lg font-semibold text-ink">{totalWorkouts}</span>
            workouts
          </p>
          <p className="text-[13px] text-muted">
            <span className="mr-1 text-lg font-semibold text-ink">{activeDays}</span>
            active days
          </p>
        </div>
        <p className="tnum h-5 text-xs text-muted" aria-live="polite">
          {hovered ? describe(hovered.date, hovered.count) : ''}
        </p>
      </div>

      <div ref={scrollRef} className="overflow-x-auto pb-1">
        <div className="flex min-w-[680px] gap-2">
          <div className="flex flex-col gap-[3px] pt-[18px]">
            {DAY_LABELS.map((label, i) => (
              <div key={i} className="flex flex-1 items-center text-2xs leading-none text-faint">
                {label}
              </div>
            ))}
          </div>

          <div className="flex-1">
            <div
              className="mb-1.5 grid h-3 gap-[3px] text-2xs leading-none text-faint"
              style={{ gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))` }}
            >
              {monthLabels.map((label, i) => (
                <div key={i} className="overflow-visible whitespace-nowrap">
                  {label}
                </div>
              ))}
            </div>
            <div
              className="grid gap-[3px]"
              style={{ gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))` }}
              onMouseLeave={() => setHovered(null)}
            >
              {columns.map((col, ci) => (
                <div key={ci} className="grid gap-[3px]">
                  {col.map((cell, ri) => (
                    <div
                      key={ri}
                      className="aspect-square rounded-[2px]"
                      style={{
                        backgroundColor: cell.empty ? 'transparent' : cellColor(cell.count),
                        outline:
                          hovered && !cell.empty && hovered.date === cell.date
                            ? `1px solid ${colors.ink2}`
                            : undefined,
                      }}
                      onMouseEnter={() => !cell.empty && setHovered({ date: cell.date, count: cell.count })}
                      title={cell.empty ? undefined : describe(cell.date, cell.count)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-1.5 text-2xs text-faint">
        <span className="mr-1">Less</span>
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: cellColor(n) }} />
        ))}
        <span className="ml-1">More</span>
      </div>
    </div>
  )
}
