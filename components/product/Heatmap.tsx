'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Card, LazyDetails } from '@/components/ui'
import { heatLevel, monday, daysBetween, addDays } from '@/lib/metrics'
import { useAnalysis } from './AppShell'
import { kg } from './Screens'
import Table from './Table'

const COLORS = ['#262624', '#6c361e', '#9e431f', '#c65324', '#ef773d']

export default function Heatmap() {
  const { metrics: m, href } = useAnalysis()
  const scroll = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)

  const { days, workouts } = m
  const { offset, cols, max, activeDays, monthLabels, workoutTitles, dayByDate } = useMemo(() => {
    const first = days[0]?.date
    const off = first ? daysBetween(monday(first), first) : 0
    const colCount = Math.ceil((off + days.length) / 7)
    let peak = 0
    const active: typeof days = []
    const byDate = new Map<string, (typeof days)[number]>()
    for (const d of days) {
      if (d.volume > peak) peak = d.volume
      if (d.count) active.push(d)
      byDate.set(d.date, d)
    }
    const baseMonday = monday(first || '2026-01-01')
    const labels = Array.from({ length: colCount }, (_, i) => {
      const d = addDays(baseMonday, i * 7)
      const show =
        i === 0 ||
        new Date(`${d}T12:00:00Z`).getUTCMonth() !== new Date(`${addDays(d, -7)}T12:00:00Z`).getUTCMonth()
      return {
        key: d,
        text: show ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) : '',
      }
    })
    const titles = new Map<string, string>()
    for (const w of workouts) titles.set(w.id, w.title)
    return {
      offset: off,
      cols: colCount,
      max: peak,
      activeDays: active,
      monthLabels: labels,
      workoutTitles: titles,
      dayByDate: byDate,
    }
  }, [days, workouts])

  useEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth
  }, [cols])

  const choose = selected ? dayByDate.get(selected) : undefined
  const preview = hovered ? dayByDate.get(hovered) : undefined

  const gridCells = useMemo(() => {
    const describe = (d: (typeof days)[number]) =>
      `${d.date}: ${d.count} sessions, ${kg(d.volume)} working volume${d.unknown ? `, ${d.unknown} sets have unknown load` : ''}`
    return days.map((d) => {
      const style = {
        background:
          d.unknown && d.volume === 0
            ? 'repeating-linear-gradient(45deg,#5e5d58,#5e5d58 2px,#262624 2px,#262624 4px)'
            : COLORS[heatLevel(d.volume, max)],
      }
      if (!d.count) {
        return (
          <span
            key={d.date}
            style={style}
            className="rounded-[2px]"
            title={`${d.date}: rest day`}
            aria-label={`${d.date}: rest day`}
            onMouseEnter={() => setHovered(d.date)}
          />
        )
      }
      if (d.count === 1) {
        return (
          <Link
            key={d.date}
            href={href(`/workouts/${encodeURIComponent(d.workoutIds[0])}`)}
            style={style}
            className="rounded-[2px] ring-offset-canvas hover:ring-1 hover:ring-ink"
            aria-label={describe(d)}
            title={describe(d)}
            onMouseEnter={() => setHovered(d.date)}
            onFocus={() => setHovered(d.date)}
          />
        )
      }
      return (
        <button
          key={d.date}
          type="button"
          style={style}
          className="rounded-[2px] ring-offset-canvas hover:ring-1 hover:ring-ink"
          aria-label={`${describe(d)}; choose session`}
          title={describe(d)}
          onMouseEnter={() => setHovered(d.date)}
          onFocus={() => setHovered(d.date)}
          onClick={() => setSelected(d.date)}
        />
      )
    })
  }, [days, max, href])

  return (
    <Card title="Training calendar" description="Training calendar · intensity encodes working volume, not session count">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {m.summary.workouts} workouts · {activeDays.length} active days
        </span>
        <span className="tnum truncate max-w-full">
          {preview ? (
            <span className="text-ink-2">
              {preview.date} ·{' '}
              {preview.count
                ? `${preview.workoutIds.map((id) => workoutTitles.get(id) || 'Workout').join(', ')} · ${kg(preview.volume)}`
                : 'Rest day'}
            </span>
          ) : (
            `0 → ${kg(max)} / day`
          )}
        </span>
      </div>
      <div ref={scroll} className="max-w-full overflow-x-auto pb-3" onMouseLeave={() => setHovered(null)}>
        <div
          className="mb-2 grid h-3 w-max gap-1 text-[10px] text-muted"
          style={{ gridTemplateColumns: `repeat(${cols},15px)` }}
        >
          {monthLabels.map((l) => (
            <span key={l.key} className="overflow-visible whitespace-nowrap">
              {l.text}
            </span>
          ))}
        </div>
        <div
          className="grid w-max gap-1"
          style={{
            gridTemplateRows: 'repeat(7, 15px)',
            gridTemplateColumns: `repeat(${cols},15px)`,
            gridAutoFlow: 'column',
          }}
        >
          {Array.from({ length: offset }, (_, i) => (
            <span key={`empty-${i}`} aria-hidden="true" />
          ))}
          {gridCells}
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted">
        <span>Scale is relative to this period. Hatched cells mean unknown load.</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {COLORS.map((color) => (
            <span aria-hidden="true" key={color} className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
          ))}
          <span>More</span>
        </div>
      </div>
      {choose && (
        <div className="mt-4 rounded border border-line p-3" role="region" aria-label={`Sessions on ${choose.date}`}>
          <p className="mb-2 text-xs text-muted">{choose.date} · choose a session</p>
          {choose.workoutIds.map((id) => (
            <Link
              key={id}
              className="mr-4 inline-block py-2 text-sm text-accent"
              href={href(`/workouts/${encodeURIComponent(id)}`)}
            >
              {workoutTitles.get(id) || 'Workout'} ↗
            </Link>
          ))}
        </div>
      )}
      <LazyDetails summary="Calendar as a table">
        {() => (
          <Table
            caption="Training calendar"
            rows={activeDays}
            columns={[
              { label: 'Date', render: (d) => d.date },
              { label: 'Volume kg', render: (d) => d.volume.toFixed(1), numeric: true },
              {
                label: 'Sessions',
                render: (d) => (
                  <div className="flex flex-wrap gap-3">
                    {d.workoutIds.map((id) => (
                      <Link className="text-accent" key={id} href={href(`/workouts/${encodeURIComponent(id)}`)}>
                        {workoutTitles.get(id) || 'Workout'} ↗
                      </Link>
                    ))}
                  </div>
                ),
              },
            ]}
          />
        )}
      </LazyDetails>
    </Card>
  )
}
