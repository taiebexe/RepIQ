'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { SessionDuration } from '@/lib/types'
import { axisProps, colors, cursorLine, gridProps } from '@/lib/theme'
import { formatLongDate, formatShortDate } from '@/lib/format'
import { ChartTooltip, Empty } from './ui'

const RECENT = 30

export default function DurationTrend({ data }: { data: SessionDuration[] }) {
  const sessions = data
    .filter((d) => d.durationMin > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-RECENT)

  if (sessions.length === 0) {
    return <Empty>No session durations recorded.</Empty>
  }

  const avg = Math.round(sessions.reduce((s, d) => s + d.durationMin, 0) / sessions.length)

  return (
    <div>
      <p className="text-xs text-muted">Average, last {sessions.length} sessions</p>
      <p className="text-2xl font-semibold tracking-tight text-ink">{avg} min</p>

      <div className="mt-4 -ml-2">
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={sessions} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="date" {...axisProps} tickFormatter={formatShortDate} minTickGap={40} />
            <YAxis {...axisProps} width={36} allowDecimals={false} />
            <Tooltip
              cursor={cursorLine}
              content={<ChartTooltip labelFormatter={formatLongDate} valueFormatter={(v) => `${v} min`} />}
            />
            <ReferenceLine y={avg} stroke={colors.faint} strokeDasharray="3 3" />
            <Line
              type="monotone"
              dataKey="durationMin"
              name="Duration"
              stroke={colors.accent}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: colors.accent, stroke: colors.surface, strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
