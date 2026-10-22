import type { HevyWorkout, HevyExercise, HevySet } from '../types'

export type Estimator = 'epley' | 'brzycki' | 'average'
export type Goal = 'strength' | 'hypertrophy' | 'general'
export type RangePreset = '4w' | '12w' | '6m' | '1y' | 'all' | 'custom'
export interface Bodyweight { date: string; weightKg: number }
export interface MetricContext {
  now: string
  timezone: string
  estimator: Estimator
  bodyweights: Bodyweight[]
  manualBodyweight?: number
  range?: { start: string; end: string }
}
export interface Dataset { workouts: HevyWorkout[]; bodyweights: Bodyweight[]; warnings: string[]; syncedAt?: string }
export interface Trend {
  status: 'rising' | 'stalled' | 'declining' | 'insufficient'
  slope: number | null
  confidence: 'low' | 'moderate' | 'high'
  sessions: number
  weeks: number
  start: string
  end: string
  uncertainty: number | null
}
export interface SetMetric { set: HevySet; load: number | null; e1rm: number | null; volume: number | null; bodyweightEstimated: boolean }
export interface ExerciseSession {
  workoutId: string; date: string; timestamp: number; title: string; exercise: HevyExercise
  e1rm: number | null; topWeight: number | null; volume: number; unknownVolumeSets: number; sets: SetMetric[]
}
export interface ExerciseMetric {
  id: string; title: string; muscle: string; secondary: string[]; relative: boolean
  sessions: ExerciseSession[]; bestE1rm: number | null; topWeight: number | null; volume: number; trend: Trend
}
export interface RecordMetric { exerciseId: string; exercise: string; workoutId: string; date: string; type: 'e1rm' | 'weight' | 'volume'; value: number }
export interface MuscleMetric { muscle: string; direct: number; secondary: number; sets: number; weekly: number; percentage: number }
export interface Summary {
  workouts: number; volume: number; sets: number; streak: number; duration: number | null; frequency: number
  unknownVolumeSets: number; frequencyWeeks: number
}
export interface Metrics {
  summary: Summary; exercises: ExerciseMetric[]; records: RecordMetric[]; muscles: MuscleMetric[]
  days: { date: string; count: number; volume: number; workoutIds: string[]; unknown: number }[]
  weeks: { date: string; volume: number; sets: number; muscles: Record<string, number>; partial: boolean }[]
  workouts: HevyWorkout[]
}
