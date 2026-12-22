'use client'
import { useMemo, useState } from 'react'
import { Card } from '@/components/ui'
import { muscleIntelligence } from '@/lib/metrics'
import { useAnalysis } from './AppShell'
import BodyMap, { bodyColor } from './BodyMap'
import Table from './Table'
import { number } from './Screens'

export default function MuscleVolume() {
  const { metrics: m, context } = useAnalysis()
  const [selected, setSelected] = useState('chest')

  const data = useMemo(() => muscleIntelligence(m.workouts, context), [m.workouts, context])
  const { arms, legs, core } = useMemo(() => {
    const share = (pattern: RegExp) =>
      m.muscles.filter((g) => pattern.test(g.muscle)).reduce((a, g) => a + g.percentage, 0)
    return {
      arms: share(/biceps|triceps|forearms|arms/),
      legs: share(/quad|hamstring|glute|calv|adduct|abduct/),
      core: share(/abdom|core|oblique/),
    }
  }, [m.muscles])

  const row = data.rows.find((r) => r.muscle === selected)

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.35fr]">
      <Card title="Where your training goes" description="Original front/back map · weekly estimated hard sets">
        <BodyMap rows={data.rows} selected={selected} onSelect={setSelected} />
        <div role="status" className="min-h-12 rounded border border-line bg-canvas p-3 text-xs">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium capitalize text-ink">{selected.replaceAll('_', ' ')}</span>
            <span className="tnum text-muted">
              {row?.weekly == null
                ? 'No complete-week estimate'
                : `${number(row.weekly, 1)} sets/week · ${row.status}`}
            </span>
          </div>
          {row && (
            <p className="mt-1 tnum text-[11px] text-muted">
              Direct {number(row.direct, 1)} · Secondary {number(row.secondary, 1)} · Current week {number(row.current, 1)}
            </p>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-muted">
          {[0, 3, 7, 15, 25].map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: bodyColor(n) }} />
              {['No data / 0', '1–4', '5–9', '10–20', '20+'][i]}
            </span>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          Schematic muscle groups, not left/right measurements. Colors show workload, not muscle health.
        </p>
      </Card>

      <Card
        title="Weekly muscle volume"
        description={`${data.completeWeeks} complete weeks · primary sets + 0.5 × secondary sets`}
      >
        <p className="mb-4 text-xs leading-relaxed text-muted">
          10–20 hard sets per muscle/week is a broad hypertrophy guideline, not an individual target. RPE below 6 is
          excluded; sets without RPE are estimates ({data.unratedSets} in this period). Edge weeks are excluded from
          averages.
        </p>
        <Table
          caption="Weekly estimated hard sets"
          rows={data.rows}
          columns={[
            {
              label: 'Muscle',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => setSelected(r.muscle)}
                  className={`text-left capitalize transition-colors ${
                    selected === r.muscle ? 'font-medium text-accent' : 'hover:text-accent'
                  }`}
                >
                  {r.muscle.replaceAll('_', ' ')}
                </button>
              ),
            },
            { label: 'Direct', render: (r) => number(r.direct, 1), numeric: true },
            { label: 'Secondary ×0.5', render: (r) => number(r.secondary, 1), numeric: true },
            { label: 'Sets/week', render: (r) => (r.weekly == null ? '—' : number(r.weekly, 1)), numeric: true },
            { label: 'Current week', render: (r) => number(r.current, 1), numeric: true },
            {
              label: 'Guideline',
              render: (r) => (
                <span
                  className={`whitespace-nowrap text-[11px] ${
                    r.status === 'Within guideline'
                      ? 'text-positive'
                      : r.status === 'Above guideline'
                        ? 'text-caution'
                        : 'text-muted'
                  }`}
                >
                  {r.status}
                </span>
              ),
            },
          ]}
        />
        <div className="mt-5 rounded-md border border-caution/20 bg-caution/5 p-3">
          <p className="text-xs font-medium text-ink-2">
            {arms > legs * 1.5 || core < 3 ? 'Uneven workload distribution' : 'Workload distribution'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Arms {number(arms, 1)}% · Legs {number(legs, 1)}% · Core {number(core, 1)}% of weighted sets in this period.
            Proportions describe exercise selection; they do not imply equal shares are optimal.
          </p>
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-muted">
          Guideline context:{' '}
          <a
            className="underline underline-offset-2"
            href="https://pubmed.ncbi.nlm.nih.gov/27433992/"
            target="_blank"
            rel="noreferrer"
          >
            Schoenfeld et al. (2017)
          </a>
          ;{' '}
          <a
            className="underline underline-offset-2"
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877/"
            target="_blank"
            rel="noreferrer"
          >
            Baz-Valle et al. (2022)
          </a>
          . Secondary weighting is a practical heuristic. Responses and studied populations differ.
        </p>
      </Card>
    </div>
  )
}
