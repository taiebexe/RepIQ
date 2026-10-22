'use client'

import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts'
import { WeeklyVolumeTrend } from '@/lib/types'
import { accentShade, axisProps, colors, cursorFill, gridProps } from '@/lib/theme'
import { formatNumber } from '@/lib/format'
import { ChartTooltip, Empty, SegmentedControl } from './ui'

type Metric = 'totalVolume' | 'totalSets'

export default function VolumeTrend({ data }: { data: WeeklyVolumeTrend[] }) {
  const hasVolume = data.some((d) => d.totalVolume > 0)
  const [metric, setMetric] = useState<Metric>(hasVolume ? 'totalVolume' : 'totalSets')

  if (data.length === 0) {
    return <Empty height={300}>No workouts in the last 12 weeks.</Empty>
  }

  // The last bar is the current, unfinished week — exclude it from the average.
  const complete = data.slice(0, -1)
  const avg = complete.length
    ? complete.reduce((s, d) => s + d[metric], 0) / complete.length
    : 0

  const format = (v: number) =>
    metric === 'totalVolume' ? `${formatNumber(Math.round(v))} kg` : `${formatNumber(Math.round(v))} sets`

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Weekly average</p>
          <p className="text-2xl font-semibold tracking-tight text-ink">{format(avg)}</p>
        </div>
        {hasVolume && (
          <SegmentedControl
            size="sm"
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'totalVolume', label: 'Volume' },
              { value: 'totalSets', label: 'Sets' },
            ]}
          />
        )}
      </div>

      <div className="mt-4 -ml-2">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="weekLabel" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
            <YAxis
              {...axisProps}
              width={44}
              allowDecimals={false}
              tickFormatter={(v) =>
                metric === 'totalVolume' && v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
              }
            />
            <Tooltip
              cursor={cursorFill}
              content={
                <ChartTooltip
                  labelFormatter={(l) => `Week of ${l}`}
                  valueFormatter={(v) => format(v)}
                />
              }
            />
            <Bar
              dataKey={metric}
              name={metric === 'totalVolume' ? 'Volume' : 'Sets'}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={i === data.length - 1 ? accentShade(0.45) : colors.accent} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-faint">Lighter bar is the current week, still in progress.</p>
    </div>
  )
}
