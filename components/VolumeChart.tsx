'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { WeeklyVolume } from '@/lib/types'
import { MUSCLE_ORDER, axisProps, colors, cursorFill, gridProps, muscleColor } from '@/lib/theme'
import { ChartTooltip, Empty } from './ui'

export default function VolumeChart({ data }: { data: WeeklyVolume[] }) {
  const present = new Set<string>()
  for (const week of data) {
    for (const [group, sets] of Object.entries(week.muscleGroups)) {
      if (sets > 0) present.add(group)
    }
  }

  const groups = MUSCLE_ORDER.filter((g) => present.has(g)).concat(
    Array.from(present).filter((g) => !MUSCLE_ORDER.includes(g)),
  )

  if (groups.length === 0) {
    return <Empty height={300}>No sets logged in the last 8 weeks.</Empty>
  }

  const chartData = data.map((week) => ({ week: week.weekLabel, ...week.muscleGroups }))

  return (
    <div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {groups.map((g) => (
          <li key={g} className="flex items-center gap-1.5 text-xs text-ink-2">
            <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: muscleColor(g) }} />
            {g}
          </li>
        ))}
      </ul>

      <div className="mt-4 -ml-2">
        <ResponsiveContainer width="100%" height={268}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="24%">
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="week" {...axisProps} />
            <YAxis {...axisProps} width={36} allowDecimals={false} />
            <Tooltip
              cursor={cursorFill}
              content={
                <ChartTooltip
                  labelFormatter={(l) => `Week of ${l}`}
                  valueFormatter={(v) => `${v} sets`}
                />
              }
            />
            {groups.map((group) => (
              <Bar
                key={group}
                dataKey={group}
                stackId="sets"
                fill={muscleColor(group)}
                stroke={colors.surface}
                strokeWidth={1}
                name={group}
                maxBarSize={44}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
