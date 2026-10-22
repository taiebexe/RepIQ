// Shared visual tokens for charts. Keep in sync with tailwind.config.ts.

export const colors = {
  surface: '#141413',
  canvas: '#0c0c0b',
  line: '#262624',
  ink: '#f0efec',
  ink2: '#c3c2b7',
  muted: '#8a8983',
  faint: '#5e5d58',
  accent: '#e8642c',
  positive: '#3dbb5e',
  negative: '#f07171',
  caution: '#f0b429',
}

// Categorical order validated for CVD separation on the dark surface.
// Colors follow the muscle group, never its rank.
export const MUSCLE_ORDER = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Other']

export const MUSCLE_COLORS: Record<string, string> = {
  Chest: '#3987e5',
  Back: '#d95926',
  Legs: '#199e70',
  Shoulders: '#c98500',
  Arms: '#d55181',
  Core: '#9085e9',
  Other: '#5e5d58',
}

export function muscleColor(group: string): string {
  return MUSCLE_COLORS[group] || MUSCLE_COLORS.Other
}

/** Mix the accent toward the surface. `amount` is 0–1. */
export function accentShade(amount: number): string {
  return `color-mix(in oklab, ${colors.accent} ${Math.round(amount * 100)}%, ${colors.surface})`
}

export const axisProps = {
  stroke: colors.line,
  tick: { fill: colors.muted, fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const

export const gridProps = {
  stroke: colors.line,
  vertical: false,
} as const

export const cursorFill = { fill: 'rgba(255,255,255,0.04)' }
export const cursorLine = { stroke: colors.faint, strokeWidth: 1 }
