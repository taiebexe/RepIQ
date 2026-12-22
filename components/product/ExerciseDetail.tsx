'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Card, Button } from '@/components/ui'
import { effectiveLoad, working, e1rm, repRecords, nextSession } from '@/lib/metrics'
import { useAnalysis } from './AppShell'
import { kg, number, TrendLabel } from './Screens'
import Chart from './Chart'
import Table from './Table'

export default function ExerciseDetail({ id }: { id: string }) {
  const { metrics: m, context, settings, setSettings, href, updateUrl } = useAnalysis()
  const ex = m.exercises.find((e) => e.id === id)
  const [visible, setVisible] = useState(20)

  const derived = useMemo(() => {
    if (!ex) return null
    const data = ex.sessions.map((s, i) => {
      const eligible = ex.sessions.slice(Math.max(0, i - 3), i + 1).flatMap((p) => (p.e1rm == null ? [] : [p.e1rm]))
      return {
        date: s.date,
        timestamp: s.timestamp,
        value: s.e1rm,
        trend: eligible.length ? eligible.reduce((a, b) => a + b, 0) / eligible.length : null,
      }
    })
    const volumeData = ex.sessions.map((s) => ({ date: s.date, timestamp: s.timestamp, value: s.volume }))
    const suggestion = nextSession(ex.sessions, settings.goal, settings.increment)
    const records = m.records.filter((r) => r.exerciseId === id)
    const repPRs = repRecords(ex.sessions)
    const hasEstimatedBw = ex.sessions.some((s) => s.sets.some((sm) => sm.bodyweightEstimated))
    return { data, volumeData, suggestion, records, repPRs, hasEstimatedBw }
  }, [ex, m.records, id, settings.goal, settings.increment])

  const history = useMemo(() => {
    if (!ex) return []
    return ex.sessions
      .slice()
      .reverse()
      .slice(0, visible)
      .flatMap((s) =>
        s.exercise.sets.map((set, i) => ({
          session: s,
          set,
          index: i + 1,
          load: effectiveLoad(set, s.exercise, s.date, context),
        }))
      )
  }, [ex, visible, context])

  if (!ex || !derived) {
    return (
      <Card title="No exercise data in this period">
        <p className="text-sm text-muted">
          This exercise may not exist or may have no sessions in the selected range.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => updateUrl({ range: 'all' })}>
            Search all history
          </Button>
          <Link href={href('/exercises')} className="p-2 text-sm text-accent">
            Back to exercises
          </Link>
        </div>
      </Card>
    )
  }

  return (
    <>
      <Link href={href('/exercises')} className="inline-block text-xs text-muted hover:text-ink">
        ← Exercise library
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{ex.title}</h2>
          <p className="mt-2 text-xs capitalize text-muted">
            {ex.muscle.replaceAll('_', ' ')} · {ex.sessions.length} sessions
            {ex.relative ? ' · machine/cable: relative only' : ''}
          </p>
        </div>
        <TrendLabel status={ex.trend.status} />
      </div>
      {ex.relative && (
        <p className="rounded-lg border border-caution/20 bg-caution/5 p-3 text-xs leading-relaxed text-ink-2">
          Relative only: machine and cable e1RM tracks this setup. It does not compare strength across different
          machines.
        </p>
      )}
      <div className="kpi-grid">
        {[
          ['Best estimated 1RM', kg(ex.bestE1rm), `${settings.estimator} · 1–12 reps only`],
          ['Top set effective load', kg(ex.topWeight), 'Distinct from e1RM'],
          ['Working volume', kg(ex.volume), 'Warm-ups excluded'],
          [
            'Trend slope',
            ex.trend.slope == null ? 'Insufficient data' : `${number(ex.trend.slope, 2)}% / wk`,
            `${ex.trend.sessions} sessions · ${number(ex.trend.weeks, 1)} weeks · ${ex.trend.confidence} confidence`,
          ],
        ].map(([label, value, sub]) => (
          <div className="kpi" key={label}>
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-3 text-xl font-semibold tnum">{value}</p>
            <p className="mt-2 text-xs text-muted">{sub}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Strength over time" description="Raw session e1RM + 4-session mean · breaks stay visible">
          <Chart data={derived.data} label="e1RM" />
          <p className="mt-2 text-xs text-muted">
            {ex.trend.start || '—'} — {ex.trend.end || '—'} · threshold ±0.5%/week. Confidence reflects coverage and
            regression uncertainty.
          </p>
        </Card>
        <Card title="Volume per session" description="Effective load × working reps">
          <Chart data={derived.volumeData} label="Session volume" />
        </Card>
      </div>
      <Card title="Your next session" description="Double progression · a prescription to try">
        <p className="text-lg font-medium leading-relaxed text-ink">{derived.suggestion.title}</p>
        <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-muted">{derived.suggestion.reason}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-muted">
            Load increment
            <input
              aria-label="Load increment in kg"
              className="input w-24"
              type="number"
              min="0.25"
              max="25"
              step="0.25"
              value={settings.increment}
              onChange={(e) => {
                const n = Number(e.target.value)
                if (n > 0 && n <= 25) setSettings({ ...settings, increment: n })
              }}
            />
            kg
          </label>
          <span className="text-xs text-muted">Goal: {settings.goal} · change in Analysis settings</span>
        </div>
      </Card>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Rep records" description="Best effective load at exactly 1–15 reps · selected period">
          <Table
            caption="Rep personal records"
            rows={derived.repPRs}
            columns={[
              { label: 'Reps', render: (r) => r.reps },
              { label: 'Best load', render: (r) => kg(r.best?.weight ?? null), numeric: true },
              { label: 'Date', render: (r) => r.best?.date || '—', numeric: true },
            ]}
          />
        </Card>
        <Card title="PR timeline" description="New bests versus earlier history · first observations excluded">
          <Table
            caption="Exercise PR timeline"
            rows={derived.records}
            columns={[
              {
                label: 'Date',
                render: (r) => (
                  <Link className="hover:text-accent" href={href(`/workouts/${encodeURIComponent(r.workoutId)}`)}>
                    {r.date}
                  </Link>
                ),
              },
              {
                label: 'Metric',
                render: (r) =>
                  r.type === 'e1rm' ? 'Estimated 1RM' : r.type === 'weight' ? 'Top set load' : 'Session volume',
              },
              { label: 'Record', render: (r) => kg(r.value), numeric: true },
            ]}
          />
        </Card>
      </div>
      <Card title="Full set history" description="Every logged set, including warm-ups. Volume and e1RM exclude warm-ups.">
        <Table
          caption="Full exercise set history"
          rows={history}
          columns={[
            {
              label: 'Session',
              render: (r) => (
                <div>
                  <Link className="hover:text-accent" href={href(`/workouts/${encodeURIComponent(r.session.workoutId)}`)}>
                    {r.session.date} ↗
                  </Link>
                  <p className="mt-1 text-xs text-muted">{r.session.title}</p>
                </div>
              ),
            },
            { label: 'Set', render: (r) => `${r.index} · ${r.set.set_type}` },
            { label: 'External kg', render: (r) => r.set.weight_kg ?? '—', numeric: true },
            { label: 'Effective kg', render: (r) => r.load?.toFixed(1) ?? '—', numeric: true },
            { label: 'Reps', render: (r) => r.set.reps ?? '—', numeric: true },
            {
              label: 'e1RM kg',
              render: (r) => (working(r.set) ? e1rm(r.load, r.set.reps, context.estimator)?.toFixed(1) ?? '—' : '—'),
              numeric: true,
            },
            {
              label: 'Volume kg',
              render: (r) => (working(r.set) && r.load != null ? number(r.load * r.set.reps!, 1) : '—'),
              numeric: true,
            },
            { label: 'RPE', render: (r) => r.set.rpe ?? 'Not logged', numeric: true },
          ]}
        />
        {visible < ex.sessions.length && (
          <Button variant="secondary" className="mt-4" onClick={() => setVisible((v) => v + 20)}>
            Load next 20 sessions
          </Button>
        )}
        <p className="mt-3 text-xs text-muted">
          Showing {Math.min(visible, ex.sessions.length)} of {ex.sessions.length} sessions.
          {derived.hasEstimatedBw ? ' Bodyweight fallback applied: affected loads are estimates.' : ''}
        </p>
      </Card>
    </>
  )
}
