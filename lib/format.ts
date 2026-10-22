export function formatNumber(n: number): string {
  return n.toLocaleString('en-US')
}

export function formatVolume(kg: number): string {
  if (kg >= 1_000_000) return `${(kg / 1_000_000).toFixed(2)}M kg`
  if (kg >= 10_000) return `${(kg / 1000).toFixed(1)}t`
  return `${formatNumber(Math.round(kg))} kg`
}

export function formatShortDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatLongDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
