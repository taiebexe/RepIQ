// Compatibility facade for the original cards. All numeric calculations live in metrics/.
import type { HevyWorkout, DashboardData } from './types'
import { computeMetrics, localDate, addDays, type MetricContext } from './metrics'
export function analyze(workouts: HevyWorkout[], supplied?: MetricContext): DashboardData {
  const context: MetricContext = supplied || { now: new Date().toISOString(), timezone: 'UTC', estimator: 'epley', bodyweights: [] }
  const today = localDate(context.now, context.timezone)
  const range = context.range || { start: workouts[0] ? localDate(workouts[0].start_time, context.timezone) : today, end: today }
  const metrics = computeMetrics(workouts, { ...context, range })
  const frequency = computeMetrics(workouts, { ...context, range: { start: addDays(today, -83), end: today } })
  const summary = metrics.summary
  const topLifts = Object.fromEntries(metrics.exercises.map(ex => [ex.title, ex.sessions.filter(s => s.e1rm != null).map(s => ({ date: s.date, estimated1RM: s.e1rm!, maxWeightKg: s.topWeight || 0, totalVolumeKg: s.volume }))]).filter(([, sessions]) => sessions.length))
  return {
    summary: { totalWorkouts: summary.workouts, totalVolumeKg: summary.volume, totalSets: summary.sets, trainingStreakWeeks: summary.streak, avgSessionDurationMin: Math.round(summary.duration || 0), avgSessionsPerWeek: Math.round(frequency.summary.frequency * 10) / 10, topMuscleGroup: metrics.muscles[0]?.muscle || 'Unknown' },
    topLifts,
    weeklyVolume: metrics.weeks.slice(-8).map(w => ({ weekLabel: w.date, muscleGroups: w.muscles })),
    frequency: metrics.days.slice(-365),
    plateaus: metrics.exercises.filter(ex => ex.trend.status === 'stalled' || ex.trend.status === 'declining').map(ex => ({ exercise: ex.title, sessionsStalled: ex.trend.sessions, lastPRDate: ex.sessions[0].date, lastPRWeightKg: ex.bestE1rm || 0, trend: ex.trend.status === 'stalled' ? 'plateau' : 'declining', slope: ex.trend.slope, weeks: ex.trend.weeks, confidence: ex.trend.confidence })),
    aiContext: JSON.stringify({ frequency: frequency.summary.frequency, frequencyWindow: '12 weeks', muscles: metrics.muscles, trends: metrics.exercises.map(e => ({ title: e.title, trend: e.trend, bestE1rm: e.bestE1rm })) }),
    recentPRs: metrics.records.map(r => ({ exercise: r.exercise, type: r.type, value: r.value, date: r.date })),
    muscleDistribution: metrics.muscles.map(m => ({ group: m.muscle, sets: m.sets, volume: 0, percentage: m.percentage })),
    sessionDurations: metrics.workouts.map(w => ({ date: localDate(w.start_time, context.timezone), durationMin: (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60000 })).filter(d => d.durationMin > 0 && d.durationMin < 300),
    weeklyVolumeTrend: metrics.weeks.slice(-12).map(w => ({ weekLabel: w.date, totalVolume: w.volume, totalSets: w.sets })),
    repRanges: [ [1, 5, 'Strength (1-5)'], [6, 12, 'Hypertrophy (6-12)'], [13, 20, 'Endurance (13-20)'], [21, Infinity, 'High Rep (21+)'] ].map(([lo, hi, label]) => { const count = metrics.exercises.flatMap(e => e.sessions.flatMap(s => s.sets)).filter(s => s.set.reps! >= Number(lo) && s.set.reps! <= Number(hi)).length; return { range: String(label), count, percentage: summary.sets ? count / summary.sets * 100 : 0 } }),
    timeOfDay: Array.from({ length: 24 }, (_, hour) => ({ hour, label: `${hour}:00`, count: workouts.filter(w => Number(new Intl.DateTimeFormat('en-GB', { timeZone: context.timezone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(w.start_time))) === hour).length })),
    exerciseRanking: metrics.exercises.map(e => ({ title: e.title, muscleGroup: e.muscle, sessions: e.sessions.length, totalVolume: e.volume, best1RM: e.bestE1rm || 0, trend: e.trend.status === 'rising' ? 'up' : e.trend.status === 'declining' ? 'down' : 'stable' })),
  }
}
