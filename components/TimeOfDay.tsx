'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts'
import { TimeOfDayBucket } from '@/lib/types'
import { axisProps, colors, cursorFill, gridProps } from '@/lib/theme'
import { ChartTooltip, Empty } from './ui'

function hourLabel(hour: number) {
  const suffix = hour < 12 ? 'AM' : 'PM'
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h} ${suffix}`
}

export default function TimeOfDay({ data }: { data: TimeOfDayBucket[] }) {
  const total = data.reduce((s, d) => s + d.count, 0)

  if (total === 0) {
    return <Empty>No start times recorded.</Empty>
  }

  // Trim leading/trailing empty hours, but always show at least 5 AM – 10 PM
  const active = data.filter((d) => d.count > 0).map((d) => d.hour)
  const from = Math.min(5, ...active)
  const to = Math.max(22, ...active)
  const visible = data.filter((d) => d.hour >= from && d.hour <= to)
  const peak = data.reduce((best, d) => (d.count > best.count ? d : best), data[0])

  return (
    <div>
      <p className="text-xs text-muted">Most common start</p>
      <p className="text-2xl font-semibold tracking-tight text-ink">{hourLabel(peak.hour)}</p>

      <div className="mt-4 -ml-2">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={visible} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="18%">
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="hour"
              {...axisProps}
              tickFormatter={(h) => (h % 6 === 0 ? hourLabel(h) : '')}
              interval={0}
            />
            <YAxis {...axisProps} width={28} allowDecimals={false} />
            <Tooltip
              cursor={cursorFill}
              content={
                <ChartTooltip
                  labelFormatter={(h) => hourLabel(Number(h))}
                  valueFormatter={(v) => `${v} workout${v === 1 ? '' : 's'}`}
                />
              }
            />
            <Bar isAnimationActive={false} dataKey="count" name="Started" radius={[2, 2, 0, 0]}>
              {visible.map((d) => (
                <Cell key={d.hour} fill={d.hour === peak.hour ? colors.accent : '#4a4945'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
