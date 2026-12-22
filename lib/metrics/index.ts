import type { HevyExercise, HevySet, HevyWorkout } from '../types'
import { addDays, daysBetween, localDate, monday, DAY } from './calendar'
import type { Estimator, ExerciseMetric, ExerciseSession, Goal, MetricContext, Metrics, MuscleMetric, RecordMetric, Trend } from './types'
export * from './types'
export * from './calendar'

export function e1rm(weight: number | null, reps: number | null, estimator: Estimator = 'epley'): number | null {
  if (weight == null || reps == null || !Number.isFinite(weight) || weight <= 0 || !Number.isInteger(reps) || reps < 1 || reps > 12) return null
  if (reps === 1) return weight
  const epley = weight * (1 + reps / 30), brzycki = 36 * weight / (37 - reps)
  return estimator === 'epley' ? epley : estimator === 'brzycki' ? brzycki : (epley + brzycki) / 2
}
export const working = (set: HevySet) => set.set_type !== 'warmup' && set.reps != null && Number.isInteger(set.reps) && set.reps > 0
export function exerciseId(ex: HevyExercise): string { return ex.exercise_template_id || `local-${encodeURIComponent(ex.title.toLowerCase().trim())}` }
export function muscle(ex: HevyExercise): string { return ex.muscle_group || 'unknown' }
export function bodyweight(date: string, context: MetricContext): { weight: number | null; estimated: boolean } {
  let bestDate = ''
  let bestWeight: number | null = null
  for (const b of context.bodyweights) {
    if (b.weightKg > 0 && b.date <= date && b.date > bestDate) {
      bestDate = b.date
      bestWeight = b.weightKg
    }
  }
  if (bestWeight != null) return { weight: bestWeight, estimated: false }
  return { weight: context.manualBodyweight && context.manualBodyweight > 0 ? context.manualBodyweight : null, estimated: !!context.manualBodyweight }
}
function effectiveLoadWithBw(set: HevySet, ex: HevyExercise, bw: number | null): number | null {
  const type = ex.exercise_type || 'unknown'
  if (type === 'bodyweight_reps' || type === 'bodyweight_assisted_reps') {
    if (bw == null) return null
    // Adapter supplies assistance as a positive magnitude only when source semantics are known.
    if (type === 'bodyweight_assisted_reps' && !ex.assistance_verified) return null
    const extra = set.weight_kg ?? 0
    const load = type === 'bodyweight_assisted_reps' ? bw - extra : bw + extra
    return Number.isFinite(load) && load > 0 && extra >= 0 ? load : null
  }
  if (type !== 'weight_reps') return null
  return set.weight_kg != null && Number.isFinite(set.weight_kg) && set.weight_kg > 0 ? set.weight_kg : null
}
export function effectiveLoad(set: HevySet, ex: HevyExercise, date: string, context: MetricContext): number | null {
  const type = ex.exercise_type || 'unknown'
  const bw = type === 'bodyweight_reps' || type === 'bodyweight_assisted_reps' ? bodyweight(date, context).weight : null
  return effectiveLoadWithBw(set, ex, bw)
}
export function streak(workouts: HevyWorkout[], context: MetricContext): number {
  const nowMs = Date.parse(context.now)
  const weeks = new Set<string>()
  for (const w of workouts) {
    if (Date.parse(w.start_time) <= nowMs) weeks.add(monday(localDate(w.start_time, context.timezone)))
  }
  let cursor = monday(localDate(context.now, context.timezone)), total = 0
  if (!weeks.has(cursor)) cursor = addDays(cursor, -7)
  while (weeks.has(cursor)) { total++; cursor = addDays(cursor, -7) }
  return total
}
export function regression(sessions: Pick<ExerciseSession, 'date' | 'timestamp' | 'e1rm' | 'workoutId'>[], now: string): Trend {
  const nowMs = Date.parse(now)
  const cutoff = nowMs - 56 * DAY
  const dedup = new Map<string, Pick<ExerciseSession, 'date' | 'timestamp' | 'e1rm' | 'workoutId'>>()
  for (const s of sessions) {
    if (s.e1rm != null && s.e1rm > 0 && s.timestamp >= cutoff && s.timestamp <= nowMs) dedup.set(s.workoutId, s)
  }
  const points = [...dedup.values()].sort((a, b) => a.timestamp - b.timestamp)
  const n = points.length, start = points[0]?.date || '', end = points[n - 1]?.date || ''
  const weeks = n ? daysBetween(start, end) / 7 : 0
  const base: Trend = { status: 'insufficient', slope: null, confidence: 'low', sessions: n, weeks, start, end, uncertainty: null }
  if (n < 4 || weeks < 3) return base
  const xs = points.map(p => (p.timestamp - points[0].timestamp) / (7 * DAY)), ys = points.map(p => p.e1rm!)
  const mx = xs.reduce((a,b)=>a+b,0)/n, my = ys.reduce((a,b)=>a+b,0)/n
  const xx = xs.reduce((a,x)=>a+(x-mx)**2,0)
  if (!xx || my <= 0) return base
  const slope = xs.reduce((a,x,i)=>a+(x-mx)*(ys[i]-my),0)/xx
  const residual = ys.reduce((a,y,i)=>a+(y-(my+slope*(xs[i]-mx)))**2,0)
  const uncertainty = 2.776 * Math.sqrt(residual/(n-2)/xx) / my * 100
  const pct = slope / my * 100
  return { ...base, slope: pct, uncertainty, status: pct > 0.5 ? 'rising' : pct < -0.5 ? 'declining' : 'stalled', confidence: n >= 8 && weeks >= 5 && uncertainty < 0.5 ? 'high' : n >= 5 && uncertainty < 1 ? 'moderate' : 'low' }
}
export function sessionMetric(w: HevyWorkout, ex: HevyExercise, context: MetricContext, dateOverride?: string, tsOverride?: number): ExerciseSession {
  const date = dateOverride ?? localDate(w.start_time, context.timezone)
  const timestamp = tsOverride ?? Date.parse(w.start_time)
  const isBw = ex.exercise_type?.startsWith('bodyweight') ?? false
  const bwInfo = isBw ? bodyweight(date, context) : null
  const sets = []
  let maxE1rm: number | null = null
  let maxWeight: number | null = null
  let volume = 0
  let unknownVolumeSets = 0
  for (const set of ex.sets) {
    if (!working(set)) continue
    const load = effectiveLoadWithBw(set, ex, bwInfo?.weight ?? null)
    const rm = e1rm(load, set.reps, context.estimator)
    const setVol = load == null ? null : load * set.reps!
    sets.push({ set, load, e1rm: rm, volume: setVol, bodyweightEstimated: bwInfo ? bwInfo.estimated : false })
    if (rm != null && (maxE1rm == null || rm > maxE1rm)) maxE1rm = rm
    if (load != null && (maxWeight == null || load > maxWeight)) maxWeight = load
    if (setVol == null) unknownVolumeSets++
    else volume += setVol
  }
  return { workoutId: w.id, title: w.title, date, timestamp, exercise: ex, e1rm: maxE1rm, topWeight: maxWeight, volume, unknownVolumeSets, sets }
}
export function frequency(workouts: HevyWorkout[], start: string, end: string, timezone: string): number {
  const weeks = Math.max(1, daysBetween(start,end)+1)/7
  return workouts.filter(w=>{ const d=localDate(w.start_time,timezone);return d>=start&&d<=end }).length/weeks
}
export function muscleSets(workouts: HevyWorkout[], weeks: number): MuscleMetric[] {
  const groups: Record<string,{direct:number;secondary:number}> = {}
  for(const w of workouts) for(const ex of w.exercises) {
    const sets=ex.sets.filter(s=>working(s)&&(s.rpe==null||s.rpe>=6)).length, primary=muscle(ex)
    groups[primary]??={direct:0,secondary:0};groups[primary].direct+=sets
    for(const secondary of new Set(ex.secondary_muscles||[])) if(secondary!==primary) {groups[secondary]??={direct:0,secondary:0};groups[secondary].secondary+=sets*0.5}
  }
  const total=Object.values(groups).reduce((a,g)=>a+g.direct+g.secondary,0)
  return Object.entries(groups).map(([name,g])=>({muscle:name,...g,sets:g.direct+g.secondary,weekly:(g.direct+g.secondary)/Math.max(1,weeks),percentage:total?(g.direct+g.secondary)/total*100:0})).sort((a,b)=>b.sets-a.sets)
}
export function computeMetrics(all: HevyWorkout[], context: MetricContext): Metrics {
  const nowMs = Date.parse(context.now)
  const parsedWorkouts: { w: HevyWorkout; ts: number }[] = []
  for (const w of all) {
    const ts = Date.parse(w.start_time)
    if (Number.isFinite(ts) && ts <= nowMs) parsedWorkouts.push({ w, ts })
  }
  parsedWorkouts.sort((a, b) => a.ts - b.ts)

  const today = localDate(context.now, context.timezone)
  const range = context.range || { start: addDays(today, -83), end: today }
  const inRange = (date: string) => date >= range.start && date <= range.end

  const dayMap = new Map<string, Metrics['days'][number]>()
  for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
    dayMap.set(date, { date, count: 0, volume: 0, workoutIds: [], unknown: 0 })
  }
  const weekMap = new Map<string, Metrics['weeks'][number]>()
  for (let date = monday(range.start); date <= range.end; date = addDays(date, 7)) {
    weekMap.set(date, { date, volume: 0, sets: 0, muscles: {}, partial: date < range.start || addDays(date, 6) > range.end })
  }

  const workouts: HevyWorkout[] = []
  const allExercises = new Map<string, { ex: HevyExercise; sessions: ExerciseSession[] }>()
  const streakWeeks = new Set<string>()
  let totalSets = 0, volume = 0, unknown = 0
  const durations: number[] = []

  // Single pass over all chronological workouts: builds exercise history, streak weeks,
  // and in-range daily/weekly aggregates without recomputing sessionMetric twice.
  for (const { w, ts } of parsedWorkouts) {
    const date = localDate(ts, context.timezone)
    const weekStart = monday(date)
    streakWeeks.add(weekStart)

    const isInRange = inRange(date)
    let day: Metrics['days'][number] | undefined
    let week: Metrics['weeks'][number] | undefined
    if (isInRange) {
      workouts.push(w)
      day = dayMap.get(date)!
      week = weekMap.get(weekStart)!
      day.count++
      day.workoutIds.push(w.id)
      const duration = (Date.parse(w.end_time) - ts) / 60000
      if (duration > 0 && duration < 300) durations.push(duration)
    }

    for (const ex of w.exercises) {
      const id = exerciseId(ex)
      let item = allExercises.get(id)
      if (!item) {
        item = { ex, sessions: [] }
        allExercises.set(id, item)
      }
      const session = sessionMetric(w, ex, context, date, ts)
      if (isInRange && day && week) {
        totalSets += session.sets.length
        volume += session.volume
        unknown += session.unknownVolumeSets
        day.volume += session.volume
        day.unknown += session.unknownVolumeSets
        week.volume += session.volume
        week.sets += session.sets.length
        const mName = muscle(ex)
        week.muscles[mName] = (week.muscles[mName] || 0) + session.sets.length
      }

      const last = item.sessions.at(-1)
      const duplicate = last?.workoutId === w.id ? last : item.sessions.find(s => s.workoutId === w.id)
      if (duplicate) {
        duplicate.sets.push(...session.sets)
        duplicate.volume += session.volume
        duplicate.unknownVolumeSets += session.unknownVolumeSets
        duplicate.e1rm = Math.max(duplicate.e1rm || 0, session.e1rm || 0) || null
        duplicate.topWeight = Math.max(duplicate.topWeight || 0, session.topWeight || 0) || null
      } else {
        item.sessions.push(session)
      }
    }
  }

  let streakCount = 0
  let cursor = monday(today)
  if (!streakWeeks.has(cursor)) cursor = addDays(cursor, -7)
  while (streakWeeks.has(cursor)) { streakCount++; cursor = addDays(cursor, -7) }

  const records: RecordMetric[] = []
  const exercises: ExerciseMetric[] = []
  for (const [id, item] of allExercises) {
    const best = { e1rm: 0, weight: 0, volume: 0 }
    const rangeSessions: ExerciseSession[] = []
    let bestE1rm: number | null = null
    let topWeight: number | null = null
    let exVolume = 0

    for (const s of item.sessions) {
      const sessionInRange = inRange(s.date)
      for (const type of ['e1rm', 'weight', 'volume'] as const) {
        const v = type === 'weight' ? s.topWeight : s[type]
        if (v != null && v > best[type] + 1e-8) {
          // First observations establish a baseline; they are not improvement PRs.
          if (best[type] > 0 && sessionInRange) {
            records.push({ exerciseId: id, exercise: item.ex.title, workoutId: s.workoutId, date: s.date, type, value: v })
          }
          best[type] = v
        }
      }
      if (sessionInRange) {
        rangeSessions.push(s)
        if (s.e1rm != null && (bestE1rm == null || s.e1rm > bestE1rm)) bestE1rm = s.e1rm
        if (s.topWeight != null && (topWeight == null || s.topWeight > topWeight)) topWeight = s.topWeight
        exVolume += s.volume
      }
    }
    if (!rangeSessions.length) continue
    exercises.push({
      id,
      title: item.ex.title,
      muscle: muscle(item.ex),
      secondary: item.ex.secondary_muscles || [],
      relative: ['machine', 'cable'].includes(item.ex.equipment || ''),
      sessions: rangeSessions,
      bestE1rm,
      topWeight,
      volume: exVolume,
      trend: regression(rangeSessions, context.now),
    })
  }
  exercises.sort((a, b) => b.sessions.length - a.sessions.length || a.title.localeCompare(b.title))
  const weeksCount = Math.max(1, daysBetween(range.start, range.end) + 1) / 7
  const muscles = muscleSets(workouts, weeksCount)
  return {
    summary: {
      workouts: workouts.length,
      volume,
      sets: totalSets,
      streak: streakCount,
      duration: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
      frequency: workouts.length / weeksCount,
      unknownVolumeSets: unknown,
      frequencyWeeks: weeksCount,
    },
    exercises,
    records: records.sort((a, b) => b.date.localeCompare(a.date)),
    muscles,
    days: [...dayMap.values()],
    weeks: [...weekMap.values()],
    workouts,
  }
}
export function repRecords(sessions:ExerciseSession[]) {
  return Array.from({length:15},(_,i)=>{const reps=i+1;const candidates=sessions.flatMap(s=>s.sets.filter(m=>m.set.reps===reps&&m.load!=null).map(m=>({weight:m.load!,date:s.date,workoutId:s.workoutId}))).sort((a,b)=>b.weight-a.weight);return {reps,best:candidates[0]||null}})
}
export function nextSession(sessions:ExerciseSession[], goal:Goal, increment=2.5):{title:string;reason:string} {
  const last=sessions.at(-1),low=goal==='strength'?4:8,high=goal==='strength'?6:12
  if(!last||last.sets.length<2)return {title:'More comparable sets needed',reason:'Log at least two working sets with a known effective load.'}
  const sets=last.sets
  if(sets.some(s=>s.load==null||s.load!==sets[0].load)||last.exercise.exercise_type==='bodyweight_assisted_reps')return {title:'Choose a consistent working load',reason:'Mixed or assisted loads need a stable prescription before double progression can suggest an increase.'}
  const load=sets[0].load!,reps=Math.min(...sets.map(s=>s.set.reps!)),n=sets.length
  const lastPrescription=new Set(sets.map(s=>s.set.reps)).size===1?`${n}×${reps}`:`${sets.map(s=>s.set.reps).join('/')} reps`
  if(reps>=high) return {title:`Last: ${lastPrescription} @ ${load} kg → try ${n}×${low} @ ${load+increment} kg`,reason:`All ${n} working sets reached the ${high}-rep ceiling. Increase by your ${increment} kg increment and return to ${low} reps. Effective load is shown for bodyweight lifts.`}
  return {title:`Last: ${lastPrescription} @ ${load} kg → try ${n}×${Math.min(reps+1,high)} @ ${load} kg`,reason:`Build reps at the same load until every working set reaches ${high}. Based on ${last.date}; this is a prescription to try, not a predicted result. Effective load is shown for bodyweight lifts.`}
}
export function delta(current:number,previous:number):{absolute:number;percent:number|null}{return {absolute:current-previous,percent:previous>0?(current-previous)/previous*100:null}}

export function workoutTotals(w:HevyWorkout,context:MetricContext){
 const sessions=w.exercises.map(ex=>sessionMetric(w,ex,context)),duration=(Date.parse(w.end_time)-Date.parse(w.start_time))/60000
 return {volume:sessions.reduce((a,s)=>a+s.volume,0),sets:sessions.reduce((a,s)=>a+s.sets.length,0),unknown:sessions.reduce((a,s)=>a+s.unknownVolumeSets,0),duration:duration>0&&duration<300?duration:null}
}
export function repRangesFor(metrics:Metrics){
 const sets=metrics.exercises.flatMap(e=>e.sessions.flatMap(s=>s.sets)),ranges=[{label:'Strength (1-5)',low:1,high:5},{label:'Hypertrophy (6-12)',low:6,high:12},{label:'Endurance (13-20)',low:13,high:20},{label:'High Rep (21+)',low:21,high:Infinity}]
 return ranges.map(r=>{const count=sets.filter(s=>s.set.reps!>=r.low&&s.set.reps!<=r.high).length;return {range:r.label,count,percentage:sets.length?Math.round(count/sets.length*1000)/10:0}})
}
export function heatLevel(volume:number,max:number):number {return volume<=0||max<=0?0:Math.min(4,Math.max(1,Math.ceil(volume/max*4)))}

export const hardSet=(set:HevySet)=>working(set)&&(set.rpe==null||set.rpe>=6)
export function muscleIntelligence(workouts:HevyWorkout[],context:MetricContext){
 const range=context.range||{start:addDays(localDate(context.now,context.timezone),-83),end:localDate(context.now,context.timezone)},lastWeek=monday(range.end),complete=new Set<string>()
 for(let d=monday(range.start);addDays(d,7)<=range.end;d=addDays(d,7))if(d>=range.start)complete.add(d)
 const selected=workouts.filter(w=>{const d=localDate(w.start_time,context.timezone);return d>=range.start&&d<=range.end&&Date.parse(w.start_time)<=Date.parse(context.now)})
 const completed=selected.filter(w=>complete.has(monday(localDate(w.start_time,context.timezone))))
 const current=muscleSets(selected.filter(w=>monday(localDate(w.start_time,context.timezone))===lastWeek),1)
 const averages=muscleSets(completed,complete.size),allMuscles=new Set([...averages.map(m=>m.muscle),...current.map(m=>m.muscle)])
 const rows=[...allMuscles].map(muscle=>{const row=averages.find(m=>m.muscle===muscle);const weekly=complete.size?(row?.sets||0)/complete.size:null;return {muscle,direct:row?.direct||0,secondary:row?.secondary||0,weekly,current:current.find(m=>m.muscle===muscle)?.sets||0,status:weekly==null?'Insufficient weeks':weekly<10?'Below guideline':weekly>20?'Above guideline':'Within guideline'}}).sort((a,b)=>(b.weekly||0)-(a.weekly||0))
 return {rows,completeWeeks:complete.size,currentWeek:lastWeek,unratedSets:selected.reduce((a,w)=>a+w.exercises.reduce((b,e)=>b+e.sets.filter(s=>hardSet(s)&&s.rpe==null).length,0),0)}
}
