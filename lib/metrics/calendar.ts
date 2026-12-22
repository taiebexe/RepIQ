import { fromZonedTime } from 'date-fns-tz'
import type { RangePreset } from './types'

export const DAY = 86400000
const validated = new Map<string, string>()
export function validTimezone(value: string): string {
  if (validated.has(value)) return validated.get(value)!
  if (validated.size > 100) validated.clear()
  try { new Intl.DateTimeFormat('en', { timeZone: value }).format(0); validated.set(value, value); return value } catch { validated.set(value, 'UTC'); return 'UTC' }
}
const formatters = new Map<string, Intl.DateTimeFormat>()
const localDateCache = new Map<string, string>()
const mondayCache = new Map<string, string>()
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function localDate(timestamp: string | number, timezone: string): string {
  const zone = validTimezone(timezone)
  const cacheKey = `${zone}\0${timestamp}`
  const cached = localDateCache.get(cacheKey)
  if (cached) return cached

  let formatter = formatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    formatters.set(zone, formatter)
  }
  const date = new Date(timestamp)
  const direct = formatter.format(date)
  let result: string
  if (ISO_DATE_RE.test(direct)) {
    result = direct
  } else {
    const parts = formatter.formatToParts(date)
    const get = (type: string) => parts.find(p => p.type === type)?.value
    result = `${get('year')}-${get('month')}-${get('day')}`
  }

  if (localDateCache.size > 8000) localDateCache.clear()
  localDateCache.set(cacheKey, result)
  return result
}
export function addDays(date: string, days: number): string { return new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10) }
export function daysBetween(a: string, b: string): number { return Math.round((Date.parse(b) - Date.parse(a)) / DAY) }
export function monday(date: string): string {
  const cached = mondayCache.get(date)
  if (cached) return cached
  const d = new Date(`${date}T12:00:00Z`)
  const result = addDays(date, -((d.getUTCDay() + 6) % 7))
  if (mondayCache.size > 4000) mondayCache.clear()
  mondayCache.set(date, result)
  return result
}
export function midnight(date: string, timezone: string): number { return fromZonedTime(`${date}T00:00:00`, validTimezone(timezone)).getTime() }
export function isDate(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
}
export function rangeFor(preset: RangePreset, now: string, timezone: string, first: string, customStart?: string, customEnd?: string) {
  const today = localDate(now, timezone)
  let end = today, start = first
  if (preset === '4w' || preset === '12w') start = addDays(today, -(preset === '4w' ? 28 : 84) + 1)
  if (preset === '6m' || preset === '1y') {
    const date = new Date(`${today}T12:00:00Z`), day = date.getUTCDate()
    date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() - (preset === '6m' ? 6 : 12))
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
    date.setUTCDate(Math.min(day, lastDay)); start = addDays(date.toISOString().slice(0, 10), 1)
  }
  if (preset === 'custom' && isDate(customStart) && isDate(customEnd) && customStart <= customEnd && customStart <= today) { start = customStart; end = customEnd > today ? today : customEnd }
  if (preset === 'custom' && (!isDate(customStart) || !isDate(customEnd) || customStart > customEnd || customStart > today)) start = addDays(today, -83)
  return { start, end }
}
export function previousRange(range: { start: string; end: string }) { const n = daysBetween(range.start, range.end) + 1; return { start: addDays(range.start, -n), end: addDays(range.start, -1) } }
