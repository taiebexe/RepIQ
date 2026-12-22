'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { delta, muscleIntelligence, nextSession, workoutTotals, type Goal } from '@/lib/metrics'
import Heatmap from './Heatmap'
import OverviewExtras from './OverviewExtras'
import MuscleVolume from './MuscleVolume'
import { Button, Card } from '@/components/ui'
import { useAnalysis } from './AppShell'
import Chart from './Chart'
import Table from './Table'

export const number = (v: number, digits = 0) => v.toLocaleString('en-GB', { maximumFractionDigits: digits })
export const kg = (v: number | null) => (v == null ? 'Unavailable' : `${number(v, 1)} kg`)

export function TrendLabel({ status }: { status: string }) {
  const tone =
    status === 'rising'
      ? 'text-positive'
      : status === 'declining'
        ? 'text-negative'
        : status === 'stalled'
          ? 'text-caution'
          : 'text-muted'
  const dot =
    status === 'rising'
      ? 'bg-positive'
      : status === 'declining'
        ? 'bg-negative'
        : status === 'stalled'
          ? 'bg-caution'
          : 'bg-faint'
  return (
    <span className={`signal inline-flex items-center gap-1.5 ${tone}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status === 'insufficient' ? 'More data needed' : status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}

export function Overview() {
  const { metrics: m, context, previous, compare, previousObserved, href } = useAnalysis()
  const s = m.summary

  const weeklyData = useMemo(() => m.weeks.map((w) => ({ date: w.date, value: w.volume })), [m.weeks])
  const activeDaysCount = useMemo(() => m.days.filter((d) => d.count).length, [m.days])
  const recentSessions = useMemo(
    () =>
      m.workouts
        .slice(-6)
        .reverse()
        .map((w) => ({ workout: w, totals: workoutTotals(w, context) })),
    [m.workouts, context]
  )

  return (
    <>
      <div className="kpi-grid overview-kpis">
        {[
          {
            label: 'Sessions',
            value: number(s.workouts),
            raw: s.workouts,
            old: previous?.summary.workouts,
            sub: 'In this period',
            test: 'kpi-sessions',
          },
          {
            label: 'Working volume',
            value: kg(s.volume),
            raw: s.volume,
            old: previous?.summary.volume,
            sub: s.unknownVolumeSets ? `${s.unknownVolumeSets} sets have unknown load` : 'Effective load × reps',
            test: 'kpi-volume',
          },
          {
            label: 'Working sets',
            value: number(s.sets),
            raw: s.sets,
            old: previous?.summary.sets,
            sub: 'Warm-ups excluded',
            test: 'kpi-sets',
          },
          {
            label: 'Session length',
            value: s.duration ? `${number(s.duration)} min` : 'Unavailable',
            raw: s.duration || 0,
            old: previous?.summary.duration ?? undefined,
            sub: 'Average valid duration',
            test: 'kpi-duration',
          },
          {
            label: 'Frequency',
            value: `${number(s.frequency, 1)} / wk`,
            raw: s.frequency,
            old: previous?.summary.frequency,
            sub: 'Sessions per week · selected period',
            test: 'kpi-frequency',
          },
          {
            label: 'Current streak',
            value: `${s.streak} weeks`,
            raw: s.streak,
            old: previous?.summary.streak,
            sub: 'As of period end · includes earlier history',
            test: 'kpi-streak',
          },
        ].map((k) => (
          <div key={k.label} className="kpi">
            <p className="text-xs text-muted">{k.label}</p>
            <p data-testid={k.test} className="mt-3 text-2xl font-semibold tracking-tight tnum sm:text-3xl">
              {k.value}
            </p>
            <p className="mt-2 text-[11px] text-muted">{k.sub}</p>
            {compare && (
              <p
                data-testid="comparison"
                className={`mt-2 text-xs ${k.old != null && k.raw >= k.old ? 'text-positive' : 'text-muted'}`}
              >
                {!previousObserved
                  ? 'No prior history'
                  : k.old == null
                    ? 'Unavailable'
                    : delta(k.raw, k.old).percent == null
                      ? k.raw > 0
                        ? 'New this period'
                        : 'No change'
                      : `${k.raw >= k.old ? '+' : ''}${number(delta(k.raw, k.old).percent!, 1)}% vs previous`}
              </p>
            )}
          </div>
        ))}
      </div>
      <Heatmap />
      <div className="grid gap-5 xl:grid-cols-[1.8fr_1fr]">
        <Card title="Weekly volume" description="Weekly working volume · kg">
          <Chart data={weeklyData} bars label="Weekly volume" />
          <p className="mt-2 text-xs text-muted">
            Calendar weeks; edge weeks can be incomplete. Deloads and time away remain visible.
          </p>
        </Card>
        <Card title="Training summary" description="Consistency over this period">
          <div className="flex flex-col gap-6 py-2">
            <div>
              <p className="text-4xl font-semibold tnum">{number(s.sets)}</p>
              <p className="mt-1 text-xs text-muted">working sets · warm-ups excluded</p>
            </div>
            <div className="border-t border-line pt-5">
              <p className="text-3xl font-semibold tnum">{s.duration ? `${number(s.duration)} min` : 'Unavailable'}</p>
              <p className="mt-1 text-xs text-muted">average session · valid durations only</p>
            </div>
            <div className="border-t border-line pt-5">
              <p className="text-3xl font-semibold tnum">{activeDaysCount}</p>
              <p className="mt-1 text-xs text-muted">
                active days · {m.exercises.length} exercises
              </p>
            </div>
          </div>
        </Card>
      </div>
      <MuscleVolume />
      <OverviewExtras />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Muscle split" description="Share of estimated hard sets · includes secondary muscles at 0.5">
          <ul className="space-y-4">
            {m.muscles.slice(0, 7).map((g) => (
              <li key={g.muscle}>
                <div className="mb-2 flex justify-between gap-2 text-xs">
                  <span className="capitalize text-ink-2">{g.muscle.replaceAll('_', ' ')}</span>
                  <span className="tnum text-muted">
                    {number(g.sets, 1)} sets · {number(g.percentage, 1)}%
                  </span>
                </div>
                <div className="h-1.5 rounded bg-raised">
                  <div className="h-full rounded bg-accent" style={{ width: `${g.percentage}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Recent sessions" description="Your latest work">
          <Table
            caption="Recent workouts"
            rows={recentSessions}
            columns={[
              {
                label: 'Session',
                render: ({ workout: w, totals }) => (
                  <div>
                    <Link className="font-medium hover:text-accent" href={href(`/workouts/${encodeURIComponent(w.id)}`)}>
                      {w.title} ↗
                    </Link>
                    {totals.duration != null && (
                      <p className="mt-0.5 text-[11px] text-muted">
                        {number(totals.sets)} sets · {number(totals.duration)} min
                      </p>
                    )}
                  </div>
                ),
              },
              { label: 'Volume', render: ({ totals }) => kg(totals.volume), numeric: true },
              { label: 'Date', render: ({ workout: w }) => w.start_time.slice(0, 10), numeric: true },
            ]}
          />
        </Card>
      </div>
    </>
  )
}

type ExerciseSort = 'sessions' | 'e1rm' | 'volume' | 'attention' | 'title'
const TREND_ORDER: Record<string, number> = { declining: 0, stalled: 1, rising: 2, insufficient: 3 }

export function Exercises() {
  const { metrics: m, href } = useAnalysis()
  const [search, setSearch] = useState('')
  const [muscleFilter, setMuscleFilter] = useState('all')
  const [sortBy, setSortBy] = useState<ExerciseSort>('sessions')

  const muscles = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of m.exercises) counts.set(e.muscle, (counts.get(e.muscle) || 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name)
  }, [m.exercises])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = m.exercises.filter((e) => {
      if (muscleFilter !== 'all' && e.muscle !== muscleFilter) return false
      if (q && !e.title.toLowerCase().includes(q) && !e.muscle.replaceAll('_', ' ').includes(q)) return false
      return true
    })
    return [...filtered].sort((a, b) => {
      if (sortBy === 'e1rm') return (b.bestE1rm ?? -1) - (a.bestE1rm ?? -1) || b.sessions.length - a.sessions.length
      if (sortBy === 'volume') return b.volume - a.volume
      if (sortBy === 'attention') {
        return (TREND_ORDER[a.trend.status] ?? 9) - (TREND_ORDER[b.trend.status] ?? 9) || b.sessions.length - a.sessions.length
      }
      if (sortBy === 'title') return a.title.localeCompare(b.title)
      return b.sessions.length - a.sessions.length || a.title.localeCompare(b.title)
    })
  }, [m.exercises, search, muscleFilter, sortBy])

  return (
    <Card
      title="Your exercise library"
      description={`${rows.length === m.exercises.length ? `${m.exercises.length} lifts` : `${rows.length} of ${m.exercises.length} lifts`} · a consistent definition of progress`}
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <label className="sr-only" htmlFor="search">
            Find an exercise
          </label>
          <input
            id="search"
            className="input pr-8"
            placeholder="Find an exercise…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-ink"
            >
              ×
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs text-muted">
          Sort
          <select
            aria-label="Sort exercises"
            className="input w-auto py-1.5 text-xs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ExerciseSort)}
          >
            <option value="sessions">Most sessions</option>
            <option value="e1rm">Best e1RM</option>
            <option value="volume">Total volume</option>
            <option value="attention">Needs attention</option>
            <option value="title">A–Z</option>
          </select>
        </label>
      </div>

      {muscles.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by muscle group">
          <button
            type="button"
            aria-pressed={muscleFilter === 'all'}
            onClick={() => setMuscleFilter('all')}
            className={`rounded px-2.5 py-1 text-xs transition-colors ${
              muscleFilter === 'all' ? 'bg-accent/15 text-accent' : 'bg-raised/60 text-muted hover:text-ink'
            }`}
          >
            All
          </button>
          {muscles.slice(0, 10).map((muscle) => (
            <button
              type="button"
              key={muscle}
              aria-pressed={muscleFilter === muscle}
              onClick={() => setMuscleFilter(muscleFilter === muscle ? 'all' : muscle)}
              className={`rounded px-2.5 py-1 text-xs capitalize transition-colors ${
                muscleFilter === muscle ? 'bg-accent/15 text-accent' : 'bg-raised/60 text-muted hover:text-ink'
              }`}
            >
              {muscle.replaceAll('_', ' ')}
            </button>
          ))}
        </div>
      )}

      <Table
        caption="Exercise metrics"
        rows={rows}
        columns={[
          {
            label: 'Exercise',
            render: (e) => (
              <div>
                <Link
                  className="font-medium text-ink hover:text-accent"
                  href={href(`/exercises/${encodeURIComponent(e.id)}`)}
                >
                  {e.title}{' '}
                  <span aria-hidden="true" className="text-muted">
                    ↗
                  </span>
                </Link>
                <p className="mt-1 text-xs capitalize text-muted">
                  {e.muscle.replaceAll('_', ' ')}
                  {e.relative ? ' · machine/cable: relative only' : ''}
                </p>
              </div>
            ),
          },
          { label: 'Sessions', render: (e) => e.sessions.length, numeric: true },
          { label: 'Top set load', render: (e) => kg(e.topWeight), numeric: true },
          { label: 'Best e1RM', render: (e) => kg(e.bestE1rm), numeric: true },
          { label: 'Trend', render: (e) => <TrendLabel status={e.trend.status} /> },
        ]}
      />
    </Card>
  )
}

export function Records() {
  const { metrics: m, href } = useAnalysis()
  const [recordType, setRecordType] = useState<'all' | 'e1rm' | 'weight' | 'volume'>('all')
  const [signalFilter, setSignalFilter] = useState<'all' | 'attention' | 'rising'>('all')
  const [visibleRecords, setVisibleRecords] = useState(25)

  const filteredRecords = useMemo(
    () => (recordType === 'all' ? m.records : m.records.filter((r) => r.type === recordType)),
    [m.records, recordType]
  )

  const filteredSignals = useMemo(() => {
    if (signalFilter === 'attention') {
      return m.exercises.filter((e) => e.trend.status === 'stalled' || e.trend.status === 'declining')
    }
    if (signalFilter === 'rising') {
      return m.exercises.filter((e) => e.trend.status === 'rising')
    }
    return m.exercises
  }, [m.exercises, signalFilter])

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card
        title="New ground"
        description={`${filteredRecords.length} record${filteredRecords.length === 1 ? '' : 's'} earned in this period against all earlier history`}
      >
        <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter record type">
          {(
            [
              ['all', 'All'],
              ['e1rm', 'Estimated 1RM'],
              ['weight', 'Top set load'],
              ['volume', 'Session volume'],
            ] as const
          ).map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={recordType === value}
              onClick={() => {
                setRecordType(value)
                setVisibleRecords(25)
              }}
              className={`rounded px-2.5 py-1 text-xs transition-colors ${
                recordType === value ? 'bg-accent/15 text-accent' : 'bg-raised/60 text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Table
          caption="Personal records"
          rows={filteredRecords.slice(0, visibleRecords)}
          columns={[
            {
              label: 'Exercise',
              render: (r) => (
                <div>
                  <Link
                    className="font-medium hover:text-accent"
                    href={href(`/exercises/${encodeURIComponent(r.exerciseId)}`)}
                  >
                    {r.exercise}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {r.type === 'e1rm'
                      ? 'Estimated 1RM'
                      : r.type === 'weight'
                        ? 'Top set effective load'
                        : 'Session volume'}
                  </p>
                </div>
              ),
            },
            { label: 'Record', render: (r) => kg(r.value), numeric: true },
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
        {visibleRecords < filteredRecords.length && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setVisibleRecords((v) => v + 25)}>
              Show 25 more
            </Button>
            <span className="text-xs text-muted tnum">
              Showing {Math.min(visibleRecords, filteredRecords.length)} of {filteredRecords.length}
            </span>
          </div>
        )}
      </Card>

      <Card title="Strength signals" description="8-week regression · ≥4 sessions across ≥3 weeks">
        <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter strength signals">
          {(
            [
              ['all', 'All'],
              ['attention', 'Needs attention'],
              ['rising', 'Rising'],
            ] as const
          ).map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={signalFilter === value}
              onClick={() => setSignalFilter(value)}
              className={`rounded px-2.5 py-1 text-xs transition-colors ${
                signalFilter === value ? 'bg-accent/15 text-accent' : 'bg-raised/60 text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredSignals.length ? (
          <ul className="divide-y divide-line">
            {filteredSignals.map((e) => (
              <li key={e.id} className="py-4 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    className="text-[13px] font-medium hover:text-accent"
                    href={href(`/exercises/${encodeURIComponent(e.id)}`)}
                  >
                    {e.title} ↗
                  </Link>
                  <TrendLabel status={e.trend.status} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {e.trend.sessions} sessions · {number(e.trend.weeks, 1)} weeks
                  {e.trend.slope != null
                    ? ` · ${number(e.trend.slope, 2)}%/wk · ${e.trend.confidence} confidence`
                    : '. Four sessions over three weeks are needed.'}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Best e1RM: {kg(e.bestE1rm)}
                  {e.relative ? ' · relative only' : ''}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-sm text-muted">No exercises match this filter in the selected period.</p>
        )}
      </Card>
    </div>
  )
}

export function Coach() {
  const { metrics: m, context, settings, setSettings, href } = useAnalysis()

  const brief = useMemo(() => {
    const intel = muscleIntelligence(m.workouts, context)
    const attention = m.exercises.filter((e) => e.trend.status === 'stalled' || e.trend.status === 'declining')
    const rising = m.exercises.filter((e) => e.trend.status === 'rising')
    const prescriptions = m.exercises
      .slice(0, 6)
      .map((ex) => ({ ex, next: nextSession(ex.sessions, settings.goal, settings.increment) }))
    const lowVolume = intel.rows.filter((r) => r.status === 'Below guideline').slice(0, 5)
    const highVolume = intel.rows.filter((r) => r.status === 'Above guideline').slice(0, 5)
    return { intel, attention, rising, prescriptions, lowVolume, highVolume }
  }, [m, context, settings.goal, settings.increment])

  return (
    <div className="space-y-5">
      <Card
        title="Your training, in context"
        description="Computed guidance · deterministic from your logged sets"
        action={
          <label className="flex items-center gap-2 text-xs text-muted">
            Goal
            <select
              aria-label="Coaching goal"
              className="input w-auto py-1 text-xs"
              value={settings.goal}
              onChange={(e) => setSettings({ ...settings, goal: e.target.value as Goal })}
            >
              <option value="hypertrophy">Hypertrophy</option>
              <option value="strength">Strength</option>
              <option value="general">General fitness</option>
            </select>
          </label>
        }
      >
        <p className="text-base leading-relaxed text-ink-2">
          You logged <span className="font-medium text-ink">{m.summary.workouts}</span> sessions in this period (
          <span className="font-medium text-ink">{number(m.summary.frequency, 1)} / wk</span>, current streak{' '}
          <span className="font-medium text-ink">{m.summary.streak} weeks</span>).{' '}
          {brief.rising.length > 0 && `${brief.rising.length} lift${brief.rising.length === 1 ? ' is' : 's are'} rising`}
          {brief.rising.length > 0 && brief.attention.length > 0 ? ', while ' : ''}
          {brief.attention.length > 0 &&
            `${brief.attention.length} lift${brief.attention.length === 1 ? '' : 's'} show a stall or decline signal`}
          {brief.rising.length === 0 && brief.attention.length === 0
            ? 'Keep logging consistently to unlock 8-week trend signals.'
            : '.'}
        </p>
        <p className="mt-4 text-xs text-muted">
          Evidence: {context.range?.start} — {context.range?.end} · {m.summary.workouts} sessions · goal: {settings.goal}.
          General training guidance only.
        </p>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card
          title="Next-session targets"
          description={`Double progression for your most frequent lifts · +${settings.increment} kg step`}
        >
          {brief.prescriptions.length ? (
            <ul className="divide-y divide-line">
              {brief.prescriptions.map(({ ex, next }) => (
                <li key={ex.id} className="py-3.5 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      className="text-[13px] font-medium hover:text-accent"
                      href={href(`/exercises/${encodeURIComponent(ex.id)}`)}
                    >
                      {ex.title} ↗
                    </Link>
                    <TrendLabel status={ex.trend.status} />
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-ink-2">{next.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{next.reason}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No exercises logged in this period.</p>
          )}
        </Card>

        <div className="space-y-5">
          <Card title="Lifts to review" description="Stalled or declining over the last 8 weeks">
            {brief.attention.length ? (
              <ul className="divide-y divide-line">
                {brief.attention.map((e) => (
                  <li key={e.id} className="py-3 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        className="text-[13px] font-medium hover:text-accent"
                        href={href(`/exercises/${encodeURIComponent(e.id)}`)}
                      >
                        {e.title} ↗
                      </Link>
                      <TrendLabel status={e.trend.status} />
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      {e.trend.sessions} sessions · {number(e.trend.weeks, 1)} weeks · {number(e.trend.slope || 0, 2)}%/wk ·{' '}
                      {e.trend.confidence} confidence
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">
                No stalled or declining lifts detected in this range.
              </p>
            )}
          </Card>

          <Card
            title="Volume balance check"
            description={`${brief.intel.completeWeeks} complete weeks · 10–20 hard sets/wk broad hypertrophy reference`}
          >
            {brief.intel.completeWeeks === 0 ? (
              <p className="text-sm text-muted">Select a wider date range with at least one complete calendar week.</p>
            ) : (
              <div className="space-y-4 text-xs">
                {brief.lowVolume.length > 0 && (
                  <div>
                    <p className="font-medium text-ink-2">Below 10 sets/week</p>
                    <p className="mt-1 text-muted">
                      {brief.lowVolume
                        .map((r) => `${r.muscle.replaceAll('_', ' ')} (${number(r.weekly || 0, 1)})`)
                        .join(' · ')}
                    </p>
                  </div>
                )}
                {brief.highVolume.length > 0 && (
                  <div>
                    <p className="font-medium text-ink-2">Above 20 sets/week</p>
                    <p className="mt-1 text-muted">
                      {brief.highVolume
                        .map((r) => `${r.muscle.replaceAll('_', ' ')} (${number(r.weekly || 0, 1)})`)
                        .join(' · ')}
                    </p>
                  </div>
                )}
                {!brief.lowVolume.length && !brief.highVolume.length && (
                  <p className="text-sm text-muted">Tracked muscles sit within the 10–20 sets/week reference range.</p>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
