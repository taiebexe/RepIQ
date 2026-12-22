'use client'
import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Card, LazyDetails } from '@/components/ui'
import RepRangeChart from '@/components/RepRangeChart'
import { repRangesFor, localDate } from '@/lib/metrics'
import { muscleColor } from '@/lib/theme'
import { useAnalysis } from './AppShell'
import { kg, number, TrendLabel } from './Screens'
import Chart from './Chart'
import Table from './Table'

const TimeOfDay = dynamic(() => import('@/components/TimeOfDay'), {
  ssr: false,
  loading: () => <div className="h-48 animate-pulse rounded bg-raised" />,
})
const StackedChart = dynamic(() => import('./StackedChart'), {
  ssr: false,
  loading: () => <div className="h-[260px] animate-pulse rounded bg-raised" />,
})

const region = (muscle: string) =>
  /chest/.test(muscle)
    ? 'Chest'
    : /back|lats|traps/.test(muscle)
      ? 'Back'
      : /quad|hamstring|glute|calv|adduct|abduct/.test(muscle)
        ? 'Legs'
        : /bicep|tricep|forearm|arms/.test(muscle)
          ? 'Arms'
          : /shoulder|delt/.test(muscle)
            ? 'Shoulders'
            : /abdom|core|oblique/.test(muscle)
              ? 'Core'
              : 'Other'

/** Isolated subcomponent so switching the lift dropdown doesn't re-render the other overview charts. */
function LiftProgressionCard() {
  const { metrics: m, context, href } = useAnalysis()
  const [selected, setSelected] = useState('')
  const ex = m.exercises.find((e) => e.id === selected) || m.exercises[0]

  const liftData = useMemo(() => {
    if (!ex) return []
    return ex.sessions.map((s, i) => {
      const recent = ex.sessions.slice(Math.max(0, i - 3), i + 1).flatMap((r) => (r.e1rm == null ? [] : [r.e1rm]))
      return {
        date: s.date,
        timestamp: s.timestamp,
        value: s.e1rm,
        trend: recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : null,
      }
    })
  }, [ex])

  return (
    <Card
      title="Lift progression"
      description="Estimated one-rep maximum · raw sessions and rolling trend"
      action={ex ? <TrendLabel status={ex.trend.status} /> : undefined}
    >
      <label className="sr-only" htmlFor="overview-lift">
        Progression exercise
      </label>
      <select
        id="overview-lift"
        className="input mb-4 max-w-sm"
        value={ex?.id || ''}
        onChange={(e) => setSelected(e.target.value)}
      >
        {m.exercises.map((e) => (
          <option key={e.id} value={e.id}>
            {e.title} ({e.sessions.length})
          </option>
        ))}
      </select>
      {ex && (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted">Best e1RM · {context.estimator}</p>
            <p className="mt-1 text-2xl font-semibold tnum">{kg(ex.bestE1rm)}</p>
            <p className="mt-1 text-xs text-muted">
              {ex.relative ? 'Machine/cable: relative only' : 'Estimates from 1–12 reps only'}
            </p>
          </div>
          <Link className="py-2 text-xs text-accent hover:underline" href={href(`/exercises/${encodeURIComponent(ex.id)}`)}>
            All sets &amp; rep records ↗
          </Link>
        </div>
      )}
      <Chart data={liftData} label="e1RM" />
    </Card>
  )
}

export default function OverviewExtras() {
  const { metrics: m, context, href } = useAnalysis()

  const { durations, hours, stacked, groups, repRanges, flagged, relativeIds } = useMemo(() => {
    const dur = m.workouts
      .map((w) => ({
        date: localDate(w.start_time, context.timezone),
        timestamp: Date.parse(w.start_time),
        value: (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60000,
      }))
      .filter((p) => p.value > 0 && p.value < 300)

    const hrs = Array.from({ length: 24 }, (_, hour) => ({ hour, label: `${hour}:00`, count: 0 }))
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: context.timezone,
      hour: '2-digit',
      hourCycle: 'h23',
    })
    for (const w of m.workouts) {
      const h = Number(formatter.format(new Date(w.start_time)))
      if (h >= 0 && h < 24) hrs[h].count++
    }

    const stk = m.weeks.map((w) => {
      const row: Record<string, string | number> = { date: w.date }
      for (const [muscle, sets] of Object.entries(w.muscles)) {
        const group = region(muscle)
        row[group] = Number(row[group] || 0) + sets
      }
      return row
    })
    const grps = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Other'].filter((g) => stk.some((w) => w[g]))
    const rr = repRangesFor(m)
    const attention = m.exercises.filter((e) => e.trend.status === 'stalled' || e.trend.status === 'declining')
    const rel = new Set(m.exercises.filter((e) => e.relative).map((e) => e.id))

    return {
      durations: dur,
      hours: hrs,
      stacked: stk,
      groups: grps,
      repRanges: rr,
      flagged: attention,
      relativeIds: rel,
    }
  }, [m, context.timezone])

  return (
    <>
      <div className="grid gap-5 xl:grid-cols-2">
        <LiftProgressionCard />
        <Card title="Weekly sets by muscle" description="Primary muscle working sets · warm-ups excluded">
          <div className="mb-3 flex flex-wrap gap-3 text-[11px] text-muted">
            {groups.map((g) => (
              <span key={g} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm" style={{ background: muscleColor(g) }} />
                {g}
              </span>
            ))}
          </div>
          <StackedChart data={stacked} groups={groups} />
          <LazyDetails summary="View exact weekly sets">
            {() => (
              <Table
                caption="Weekly muscle sets"
                rows={stacked}
                columns={[
                  { label: 'Week', render: (w) => w.date },
                  ...groups.map((g) => ({
                    label: g,
                    render: (w: Record<string, string | number>) => w[g] || 0,
                    numeric: true,
                  })),
                ]}
              />
            )}
          </LazyDetails>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card title="Session duration" description="Every session in the selected period">
          <Chart data={durations} unit="min" label="Duration" />
        </Card>
        <Card title="Rep ranges" description="Share of working sets · this period">
          <RepRangeChart data={repRanges} />
        </Card>
        <Card title="Training time" description={`Workout start hour · ${context.timezone}`}>
          <TimeOfDay data={hours} />
          <LazyDetails summary="View exact start times">
            {() => (
              <Table
                caption="Training time of day"
                rows={hours}
                columns={[
                  { label: 'Hour', render: (r) => r.label },
                  { label: 'Sessions', render: (r) => r.count, numeric: true },
                ]}
              />
            )}
          </LazyDetails>
        </Card>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card
          title="Recent personal records"
          description="Earned against all prior history · first observations excluded"
        >
          <Table
            caption="Overview recent PRs"
            rows={m.records.slice(0, 10)}
            columns={[
              {
                label: 'Lift',
                render: (r) => (
                  <div>
                    <Link className="font-medium hover:text-accent" href={href(`/exercises/${encodeURIComponent(r.exerciseId)}`)}>
                      {r.exercise}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      {r.type === 'e1rm'
                        ? 'Estimated 1RM'
                        : r.type === 'weight'
                          ? 'Top set effective load'
                          : 'Session volume'}
                      {r.type === 'e1rm' && relativeIds.has(r.exerciseId) ? ' · relative only' : ''}
                    </p>
                  </div>
                ),
              },
              { label: 'Best', render: (r) => kg(r.value), numeric: true },
              {
                label: 'Date',
                render: (r) => (
                  <Link className="hover:text-accent" href={href(`/workouts/${encodeURIComponent(r.workoutId)}`)}>
                    {r.date}
                  </Link>
                ),
                numeric: true,
              },
            ]}
          />
          <Link className="mt-4 inline-block text-xs text-accent hover:underline" href={href('/records')}>
            All records ↗
          </Link>
        </Card>

        <Card title="Strength signals" description="8-week regression · at least 4 sessions over 3 weeks">
          <ul className="divide-y divide-line">
            {flagged.map((e) => (
              <li key={e.id} className="py-3 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link className="text-[13px] font-medium hover:text-accent" href={href(`/exercises/${encodeURIComponent(e.id)}`)}>
                    {e.title}
                  </Link>
                  <TrendLabel status={e.trend.status} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {e.trend.sessions} sessions · {number(e.trend.weeks, 1)} weeks · {number(e.trend.slope || 0, 2)}%/wk ·{' '}
                  {e.trend.confidence} confidence
                </p>
              </li>
            ))}
          </ul>
          {!flagged.length && (
            <p className="text-sm leading-relaxed text-muted">
              No supported stall or decline signal in this selection. Sparse history can leave a lift unclassified.
            </p>
          )}
          <Link className="mt-4 inline-block text-xs text-accent hover:underline" href={href('/records')}>
            Review every lift ↗
          </Link>
        </Card>
      </div>
    </>
  )
}
