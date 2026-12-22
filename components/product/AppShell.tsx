'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { z } from 'zod'
import { Logo, Button, Skeleton, Spinner } from '@/components/ui'
import {
  computeMetrics,
  localDate,
  rangeFor,
  type Dataset,
  type MetricContext,
  type Metrics,
  type Estimator,
  type Goal,
  type RangePreset,
  previousRange,
  midnight,
  addDays,
  validTimezone,
} from '@/lib/metrics'
import { DEMO_NOW } from '@/lib/demo'
import {
  clearSessionCache,
  getCachedDatasetSync,
  loadLive,
  parseAuthString,
  type SyncProgress,
} from '@/lib/client/session'

const settingsSchema = z.object({
  estimator: z.enum(['epley', 'brzycki', 'average']).default('epley'),
  bodyweight: z.number().positive().max(600).optional(),
  goal: z.enum(['strength', 'hypertrophy', 'general']).default('hypertrophy'),
  increment: z.number().positive().max(25).default(2.5),
})
export type Settings = z.infer<typeof settingsSchema>

interface Analysis {
  dataset: Dataset
  metrics: Metrics
  context: MetricContext
  demo: boolean
  settings: Settings
  setSettings: (s: Settings) => void
  href: (path: string) => string
  sync: () => void
  syncing: boolean
  partialLoading: boolean
  preset: RangePreset
  compare: boolean
  previous: Metrics | null
  previousObserved: boolean
  updateUrl: (values: Record<string, string | null>) => void
}

const AnalysisContext = createContext<Analysis | null>(null)
export function useAnalysis() {
  const value = useContext(AnalysisContext)
  if (!value) throw new Error('Analysis provider unavailable')
  return value
}

const NAV = [
  ['/dashboard', 'Overview', '01'],
  ['/exercises', 'Exercises', '02'],
  ['/records', 'Records', '03'],
  ['/coach', 'Coach', '04'],
] as const

function formatSyncTime(iso?: string): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso.slice(0, 10)
  const diffMin = Math.floor((Date.now() - ms) / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export default function AppShell({ children }: { children: ReactNode }) {
  const params = useSearchParams()
  const path = usePathname()
  const router = useRouter()
  const demo = params.get('demo') === '1'

  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [partialLoading, setPartialLoading] = useState(false)
  const [progress, setProgress] = useState<SyncProgress | null>(null)
  const [error, setError] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncNote, setSyncNote] = useState('')
  const [username, setUsername] = useState<string | null>(null)
  const [settings, setSettingsState] = useState<Settings>({
    estimator: 'epley',
    goal: 'hypertrophy',
    increment: 2.5,
  })
  const [clock, setClock] = useState(DEMO_NOW)
  const [timezone, setTimezone] = useState('UTC')
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Warm chart bundles while Hevy data downloads so charts appear with zero secondary wait.
  useEffect(() => {
    void import('./TimeChart')
    void import('./StackedChart')
    void import('@/components/TimeOfDay')
  }, [])

  useEffect(() => {
    let active = true
    setError('')
    setSyncNote('')
    setProgress(null)
    setPartialLoading(false)
    setClock(demo ? DEMO_NOW : new Date().toISOString())
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    try {
      const saved = settingsSchema.safeParse(JSON.parse(sessionStorage.getItem('repiq_settings') || '{}'))
      if (saved.success) setSettingsState(saved.data)
    } catch {
      /* Safe defaults. */
    }

    if (demo) {
      setUsername(null)
      import('@/lib/demo')
        .then((mod) => {
          if (active) setDataset(mod.generateDemo())
        })
        .catch(() => {
          if (active) setError('Could not load demo data.')
        })
      return () => {
        active = false
      }
    }

    const auth = sessionStorage.getItem('hevy_auth')
    if (!auth) {
      setDataset(null)
      router.replace('/')
      return () => {
        active = false
      }
    }

    const parsed = parseAuthString(auth)
    setUsername(parsed?.username || null)

    const immediate = getCachedDatasetSync(auth)
    if (immediate) {
      setDataset(immediate)
    } else {
      setDataset(null)
    }

    loadLive(auth, {
      onProgress: (p) => {
        if (active) setProgress(p)
      },
      onPartial: (partialData, p) => {
        if (!active) return
        setDataset((current) => current ?? partialData)
        setPartialLoading(true)
        setProgress(p)
      },
    })
      .then((data) => {
        if (!active) return
        setDataset(data)
        setPartialLoading(false)
        setProgress(null)
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        setPartialLoading(false)
        setProgress(null)
        setError(err instanceof Error ? err.message : 'Could not load training history.')
      })

    return () => {
      active = false
    }
  }, [demo, router])

  useEffect(() => {
    return () => {
      if (noteTimer.current) clearTimeout(noteTimer.current)
    }
  }, [])

  function setSettings(s: Settings) {
    setSettingsState(s)
    sessionStorage.setItem('repiq_settings', JSON.stringify(s))
  }

  function showSyncNote(text: string) {
    setSyncNote(text)
    if (noteTimer.current) clearTimeout(noteTimer.current)
    noteTimer.current = setTimeout(() => setSyncNote(''), 4500)
  }

  async function sync() {
    if (demo || syncing) return
    setSyncing(true)
    setError('')
    setProgress(null)
    const previousCount = dataset?.workouts.length ?? 0
    try {
      const auth = sessionStorage.getItem('hevy_auth')
      if (!auth) throw new Error('Sign in again to sync.')
      const updated = await loadLive(auth, {
        refresh: true,
        onProgress: (p) => setProgress(p),
      })
      setDataset(updated)
      setPartialLoading(false)
      setClock(new Date().toISOString())
      const diff = updated.workouts.length - previousCount
      if (diff > 0) showSyncNote(`+${diff} new workout${diff === 1 ? '' : 's'}`)
      else if (diff < 0) showSyncNote(`${Math.abs(diff)} removed`)
      else showSyncNote('Up to date')
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setError(err instanceof Error ? err.message : 'Sync failed.')
      }
    } finally {
      setSyncing(false)
      setProgress(null)
    }
  }

  function signOut() {
    clearSessionCache()
    setDataset(null)
    setPartialLoading(false)
    setProgress(null)
    router.push('/')
  }

  const href = useCallback(
    (target: string) => {
      const query = params.toString()
      return `${target}${query ? `?${query}` : ''}`
    },
    [params]
  )

  const rawPreset = params.get('range') || '12w'
  const preset: RangePreset = ['4w', '12w', '6m', '1y', 'all', 'custom'].includes(rawPreset)
    ? (rawPreset as RangePreset)
    : '12w'
  const zone = validTimezone(params.get('tz') || timezone)
  const customStart = params.get('from') || undefined
  const customEnd = params.get('to') || undefined
  const compare = params.get('compare') === '1' && preset !== 'all'

  const range = useMemo(
    () =>
      rangeFor(
        preset,
        clock,
        zone,
        dataset?.workouts[0] ? localDate(dataset.workouts[0].start_time, zone) : localDate(clock, zone),
        customStart,
        customEnd
      ),
    [preset, clock, zone, dataset, customStart, customEnd]
  )

  function updateUrl(values: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString())
    for (const [key, value] of Object.entries(values)) {
      if (value == null) next.delete(key)
      else next.set(key, value)
    }
    router.push(`${path}?${next}`, { scroll: false })
  }

  const context = useMemo<MetricContext>(
    () => ({
      now: new Date(Math.min(Date.parse(clock), midnight(addDays(range.end, 1), zone) - 1)).toISOString(),
      timezone: zone,
      estimator: settings.estimator,
      bodyweights: dataset?.bodyweights || [],
      manualBodyweight: settings.bodyweight,
      range,
    }),
    [clock, zone, settings, dataset, range]
  )

  const metrics = useMemo(() => (dataset ? computeMetrics(dataset.workouts, context) : null), [dataset, context])
  const previous = useMemo(
    () =>
      dataset && compare
        ? computeMetrics(dataset.workouts, {
            ...context,
            range: previousRange(range),
            now: new Date(midnight(range.start, zone) - 1).toISOString(),
          })
        : null,
    [dataset, compare, context, range, zone]
  )
  const previousObserved = !!dataset?.workouts[0] && localDate(dataset.workouts[0].start_time, zone) <= previousRange(range).end
  const active = NAV.find(([url]) => path.startsWith(url))
  const avatarInitial = demo ? 'D' : username ? username.slice(0, 1).toUpperCase() : 'H'
  const progressPct =
    progress?.total && progress.total > 0 ? Math.min(96, Math.max(8, Math.round((progress.loaded / progress.total) * 100))) : null

  return (
    <div className="min-h-screen lg:pl-[220px]">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[220px] flex-col border-r border-line bg-canvas lg:flex">
        <Link href={href('/dashboard')} className="px-6 py-6" aria-label="RepIQ overview">
          <Logo />
        </Link>
        <div className="px-6 pb-5">
          <span className="eyebrow">TRAINING INTELLIGENCE</span>
        </div>
        <nav aria-label="Main navigation" className="space-y-1 px-3">
          {NAV.map(([url, label, no]) => (
            <Link
              key={url}
              href={href(url)}
              aria-current={path.startsWith(url) ? 'page' : undefined}
              className={`nav-link ${path.startsWith(url) ? 'nav-active' : ''}`}
            >
              <span className="font-mono text-[10px] opacity-50">{no}</span>
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-line p-5">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-xs font-medium text-accent">
              {avatarInitial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">
                {demo ? 'Demo athlete' : username || 'Hevy connected'}
              </p>
              <p className="truncate text-xs text-muted">
                {demo
                  ? 'Synthetic · 18 months'
                  : dataset
                    ? `${dataset.workouts.length} workouts${partialLoading ? '…' : ''}`
                    : 'Private browser session'}
              </p>
            </div>
          </div>
          <button onClick={demo ? () => router.push('/') : signOut} className="text-xs text-muted transition-colors hover:text-ink">
            {demo ? 'Exit demo ↗' : 'Sign out ↗'}
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href={href('/dashboard')} className="lg:hidden">
            <Logo />
          </Link>
          <p className="hidden text-sm font-medium lg:block">{active?.[1] || 'Training detail'}</p>
          <div className="flex items-center gap-3">
            {demo ? (
              <span className="rounded border border-accent/30 bg-accent/5 px-2 py-1 text-[11px] text-accent">
                DEMO DATA
              </span>
            ) : (
              <Button variant="ghost" onClick={sync} disabled={syncing || partialLoading} className="h-8 px-2.5 text-xs">
                {(syncing || partialLoading) && <Spinner className="h-3 w-3 text-accent" />}
                {syncing
                  ? progress?.loaded
                    ? `Syncing · ${progress.loaded}…`
                    : 'Syncing…'
                  : partialLoading
                    ? 'Loading history…'
                    : 'Sync Hevy'}
              </Button>
            )}
            <Link href="/" className="text-xs text-muted lg:hidden">
              {demo ? 'Exit' : 'Home'}
            </Link>
            <span className="hidden text-xs text-muted sm:inline">
              {demo
                ? 'Snapshot · 22 Oct 2026'
                : syncNote
                  ? <span className="text-positive">{syncNote}</span>
                  : `Synced ${formatSyncTime(dataset?.syncedAt)}`}
            </span>
          </div>
        </div>
        <nav aria-label="Mobile navigation" className="flex gap-1 overflow-x-auto px-3 lg:hidden">
          {NAV.map(([url, label]) => (
            <Link
              key={url}
              href={href(url)}
              aria-current={path.startsWith(url) ? 'page' : undefined}
              className={`whitespace-nowrap border-b-2 px-3 py-3 text-xs transition-colors ${
                path.startsWith(url) ? 'border-accent text-ink' : 'border-transparent text-muted'
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <main id="main" className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-negative/30 bg-negative/5 p-4 text-sm">
            <p className="text-ink">{error}</p>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => (dataset ? sync() : location.reload())}>
                Retry
              </Button>
              {!demo && (
                <Button variant="ghost" onClick={signOut}>
                  Sign in again
                </Button>
              )}
            </div>
          </div>
        )}

        {partialLoading && dataset && (
          <div
            role="status"
            aria-live="polite"
            className="overflow-hidden rounded-lg border border-accent/25 bg-surface"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
              <span className="flex items-center gap-2 text-ink-2">
                <Spinner className="h-3 w-3 text-accent" />
                Showing recent workouts while loading your full history
                {progress?.loaded ? ` (${progress.loaded}${progress.total ? ` / ~${progress.total}` : ''} loaded)` : '…'}
              </span>
              <span className="text-muted">All-time records &amp; streak will finalize shortly</span>
            </div>
            <div className="h-0.5 w-full bg-raised">
              <div
                className={`h-full bg-accent transition-all duration-300 ${progressPct == null ? 'w-1/2 animate-pulse' : ''}`}
                style={progressPct != null ? { width: `${progressPct}%` } : undefined}
              />
            </div>
          </div>
        )}

        {!dataset || !metrics ? (
          <LoadingDashboard progress={progress} progressPct={progressPct} />
        ) : (
          <AnalysisContext.Provider
            value={{
              dataset,
              metrics,
              context,
              demo,
              settings,
              setSettings,
              href,
              sync,
              syncing,
              partialLoading,
              preset,
              compare,
              previous,
              previousObserved,
              updateUrl,
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="eyebrow">YOUR WORK. MADE VISIBLE.</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {active?.[1] || 'Session detail'}
                </h1>
                <p className="mt-2 text-[13px] text-muted">
                  {range.start} — {range.end} <span className="px-1 text-faint">/</span>{' '}
                  {preset === 'all'
                    ? 'All history'
                    : preset === 'custom'
                      ? 'Custom period'
                      : preset === '12w'
                        ? 'Last 12 weeks'
                        : preset === '4w'
                          ? 'Last 4 weeks'
                          : preset === '6m'
                            ? 'Last 6 months'
                            : 'Last year'}{' '}
                  · {zone}
                </p>
              </div>
              <details className="settings">
                <summary>
                  Analysis settings <span aria-hidden="true">↗</span>
                </summary>
                <div className="mt-4 grid gap-4">
                  <label className="label">
                    e1RM formula
                    <select
                      className="input mt-1"
                      value={settings.estimator}
                      onChange={(e) => setSettings({ ...settings, estimator: e.target.value as Estimator })}
                    >
                      <option value="epley">Epley</option>
                      <option value="brzycki">Brzycki</option>
                      <option value="average">Average</option>
                    </select>
                  </label>
                  <label className="label">
                    Bodyweight fallback (kg)
                    <input
                      className="input mt-1"
                      type="number"
                      min="20"
                      max="600"
                      step="0.1"
                      value={settings.bodyweight || ''}
                      placeholder="Use dated Hevy measurements"
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bodyweight: Number(e.target.value) > 0 ? Number(e.target.value) : undefined,
                        })
                      }
                    />
                    <span className="mt-1 block text-xs font-normal text-muted">
                      Applies to sessions with no earlier dated measurement. Estimates are labeled.
                    </span>
                  </label>
                  <label className="label">
                    Training goal
                    <select
                      className="input mt-1"
                      value={settings.goal}
                      onChange={(e) => setSettings({ ...settings, goal: e.target.value as Goal })}
                    >
                      <option value="hypertrophy">Hypertrophy</option>
                      <option value="strength">Strength</option>
                      <option value="general">General fitness</option>
                    </select>
                  </label>
                </div>
              </details>
            </div>
            {dataset.warnings.length > 0 && (
              <details className="text-xs text-caution">
                <summary className="cursor-pointer">Data quality · {dataset.warnings.length} notes</summary>
                <ul className="mt-2 list-disc pl-5">
                  {dataset.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </details>
            )}
            <RangeControls />
            {children}
          </AnalysisContext.Provider>
        )}
        <footer className="flex flex-wrap justify-between gap-2 border-t border-line py-5 text-[11px] text-muted">
          <p>Built from every set. Estimates are guidance, never guarantees.</p>
          <a href="https://github.com/taiebexe/RepIQ" target="_blank" rel="noreferrer" className="hover:text-ink">
            Source &amp; methodology ↗
          </a>
        </footer>
      </main>
    </div>
  )
}

function LoadingDashboard({
  progress,
  progressPct,
}: {
  progress: SyncProgress | null
  progressPct: number | null
}) {
  const label = progress?.loaded
    ? progress.total
      ? `Loading workouts from Hevy · ${progress.loaded} of ~${progress.total}`
      : `Loading workouts from Hevy · ${progress.loaded} loaded`
    : 'Connecting to Hevy and fetching your latest sessions…'

  return (
    <div aria-busy="true" aria-label="Loading training history" className="space-y-6">
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
          <span className="flex items-center gap-2.5 text-ink-2">
            <Spinner className="h-3.5 w-3.5 text-accent" />
            {label}
          </span>
          {progressPct != null && <span className="tnum text-muted">{progressPct}%</span>}
        </div>
        <div className="h-0.5 w-full bg-raised">
          <div
            className={`h-full bg-accent transition-all duration-300 ${progressPct == null ? 'w-1/3 animate-pulse' : ''}`}
            style={progressPct != null ? { width: `${progressPct}%` } : undefined}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-14 w-full rounded-lg" />
      <div className="kpi-grid overview-kpis">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="kpi space-y-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-48 w-full rounded-lg" />
      <div className="grid gap-5 xl:grid-cols-[1.8fr_1fr]">
        <Skeleton className="h-72 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    </div>
  )
}

function RangeControls() {
  const { preset, compare, updateUrl, context } = useAnalysis()
  const params = useSearchParams()
  const [checked, setChecked] = useState(compare)
  useEffect(() => setChecked(compare), [compare])

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Date range">
        {(['4w', '12w', '6m', '1y', 'all', 'custom'] as const).map((p) => (
          <button
            type="button"
            aria-pressed={preset === p}
            key={p}
            onClick={() => updateUrl({ range: p, compare: p === 'all' ? null : params.get('compare') })}
            className={`rounded px-3 py-2 text-xs font-medium transition-colors ${
              preset === p ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-raised hover:text-ink'
            }`}
          >
            {p === 'all' ? 'All' : p === 'custom' ? 'Custom' : p}
          </button>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted select-none">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#e8642c]"
          checked={checked}
          disabled={preset === 'all'}
          onChange={(e) => {
            setChecked(e.target.checked)
            updateUrl({ compare: e.target.checked ? '1' : null })
          }}
        />
        Compare previous period
      </label>
      {preset === 'custom' && (
        <div className="flex w-full flex-wrap items-end gap-3 border-t border-line pt-3">
          <label className="label mb-0">
            From
            <input
              aria-label="Range start"
              type="date"
              className="input mt-1"
              value={params.get('from') || context.range?.start || ''}
              onChange={(e) => updateUrl({ from: e.target.value })}
            />
          </label>
          <label className="label mb-0">
            To
            <input
              aria-label="Range end"
              type="date"
              className="input mt-1"
              value={params.get('to') || context.range?.end || ''}
              onChange={(e) => updateUrl({ to: e.target.value })}
            />
          </label>
          <p className="max-w-xs text-xs text-muted">
            Dates are inclusive in your timezone. Invalid/future-only ranges fall back to 12 weeks.
          </p>
        </div>
      )}
    </div>
  )
}
