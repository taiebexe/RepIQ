'use client'

import { useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { LiftSession } from '@/lib/types'
import { axisProps, colors, cursorLine, gridProps } from '@/lib/theme'
import { formatLongDate, formatShortDate } from '@/lib/format'
import { ChartTooltip, Empty } from './ui'

export default function ProgressChart({
  topLifts,
}: {
  topLifts: Record<string, LiftSession[]>
}) {
  const exercises = Object.keys(topLifts)
  const [selected, setSelected] = useState(exercises[0] || '')

  if (exercises.length === 0) {
    return <Empty height={300}>Log a few sessions of the same lift to see progression.</Empty>
  }

  const sessions = topLifts[selected] || []
  const chartData = sessions.flatMap((s, i) => { const point = { ...s, timestamp: Date.parse(s.date), rolling: sessions.slice(Math.max(0, i - 3), i + 1).reduce((a, p) => a + p.estimated1RM, 0) / Math.min(4, i + 1) }; return i && Date.parse(s.date) - Date.parse(sessions[i - 1].date) > 14 * 86400000 ? [{ timestamp: Date.parse(s.date) - 1, estimated1RM: null, rolling: null }, point] : [point] })
  const firstRM = sessions[0]?.estimated1RM || 0
  const lastRM = sessions[sessions.length - 1]?.estimated1RM || 0
  const bestRM = Math.max(...sessions.map((s) => s.estimated1RM), 0)
  const change = firstRM > 0 ? ((lastRM - firstRM) / firstRM) * 100 : 0

  return (
    <div>
      <div className="relative inline-block">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          aria-label="Exercise"
          className="input w-auto appearance-none py-1.5 pl-3 pr-8 text-[13px]"
        >
          {exercises.map((ex) => (
            <option key={ex} value={ex}>
              {ex}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-2">
        <div>
          <p className="text-xs text-muted">Latest</p>
          <p className="text-2xl font-semibold tracking-tight text-ink">{lastRM} kg</p>
        </div>
        <div>
          <p className="text-xs text-muted">Best</p>
          <p className="text-base font-medium text-ink-2">{bestRM} kg</p>
        </div>
        {sessions.length >= 2 && (
          <div>
            <p className="text-xs text-muted">Since first session</p>
            <p className={`text-base font-medium ${change >= 0 ? 'text-positive' : 'text-negative'}`}>
              {change >= 0 ? '+' : ''}
              {change.toFixed(1)}%
              <span className="ml-1.5 text-xs font-normal text-muted">over {sessions.length} sessions</span>
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 -ml-2">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="timestamp" type="number" scale="time" domain={['dataMin', 'dataMax']} {...axisProps} tickFormatter={(v) => formatShortDate(new Date(v).toISOString())} minTickGap={32} />
            <YAxis
              {...axisProps}
              width={52}
              domain={['dataMin - 5', 'dataMax + 5']}
              tickFormatter={(v) => `${Math.round(v)} kg`}
            />
            <Tooltip
              cursor={cursorLine}
              content={
                <ChartTooltip labelFormatter={(v) => formatLongDate(new Date(Number(v)).toISOString())} valueFormatter={(v) => `${v} kg`} />
              }
            />
            <Line
              type="linear"
              dataKey="estimated1RM"
              name="Est. 1RM"
              stroke={colors.accent}
              strokeWidth={2}
              isAnimationActive={false}
              dot={{ r: 2, fill: colors.accent, strokeWidth: 0 }}
              activeDot={{ r: 4.5, fill: colors.accent, stroke: colors.surface, strokeWidth: 2 }}
            />
            <Line type="linear" dataKey="rolling" name="4-session mean" stroke={colors.muted} dot={false} strokeDasharray="4 4" isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-xs text-muted"><summary className="cursor-pointer">View chart data</summary><div className="overflow-x-auto"><table className="mt-2 w-full text-left tnum"><caption className="sr-only">Estimated one-rep maximum per session</caption><thead><tr><th>Date</th><th>e1RM (kg)</th><th>Top set load (kg)</th><th>Volume (kg)</th></tr></thead><tbody>{sessions.map((s,i)=><tr key={i}><td>{s.date}</td><td>{s.estimated1RM.toFixed(1)}</td><td>{s.maxWeightKg}</td><td>{s.totalVolumeKg}</td></tr>)}</tbody></table></div></details>
    </div>
  )
}
