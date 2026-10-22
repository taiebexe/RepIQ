import { describe,it,expect } from 'vitest'
import { e1rm,streak,frequency,effectiveLoad,computeMetrics,muscleSets,regression,sessionMetric,repRecords,nextSession,delta,localDate,monday,rangeFor,previousRange,midnight } from '../lib/metrics'
import { context,set,exercise,workout } from './fixtures'

describe('one-rep estimates',()=>{
  it('uses explicit formulas and average',()=>{expect(e1rm(100,10)).toBeCloseTo(133.3333);expect(e1rm(100,10,'brzycki')).toBeCloseTo(133.3333);expect(e1rm(60,8,'average')).toBeCloseTo((76+2160/29)/2)})
  it('uses an actual single without inflation',()=>expect(e1rm(100,1)).toBe(100))
  it.each([0,13,20,-1,1.5,NaN])('rejects reps %s',r=>expect(e1rm(60,r)).toBeNull())
  it.each([0,-10,Infinity,NaN])('rejects invalid load %s',w=>expect(e1rm(w,8)).toBeNull())
})
describe('local calendar, streak, and frequency',()=>{
  it('counts the in-progress week with one session',()=>expect(streak([workout('2026-10-19T16:00:00Z'),workout('2026-10-12T16:00:00Z')],context)).toBe(2))
  it('allows an unfinished empty current week',()=>expect(streak([workout('2026-10-12T16:00:00Z')],context)).toBe(1))
  it('breaks on a missed completed week',()=>expect(streak([workout('2026-10-05T16:00:00Z')],context)).toBe(0))
  it('ignores future workouts',()=>expect(streak([workout('2026-10-26T16:00:00Z')],context)).toBe(0))
  it('uses ISO Monday across new year',()=>expect(monday('2027-01-01')).toBe('2026-12-28'))
  it('uses the athlete timezone on UTC Monday',()=>{expect(localDate('2026-10-19T00:30:00Z','America/Los_Angeles')).toBe('2026-10-18');expect(monday(localDate('2026-10-19T00:30:00Z','America/Los_Angeles'))).toBe('2026-10-12')})
  it('counts calendar days across DST',()=>expect((midnight('2026-03-30','Europe/Berlin')-midnight('2026-03-29','Europe/Berlin'))/3600000).toBe(23))
  it('counts rolling-window sessions including breaks in that window only',()=>{const ws=[workout('2020-01-01T12:00:00Z'),...Array.from({length:24},(_,i)=>workout(`2026-10-${String(i%20+1).padStart(2,'0')}T12:00:00Z`,exercise(),String(i)))];expect(frequency(ws,'2026-07-31','2026-10-22','UTC')).toBe(2)})
  it('clamps leap-day month arithmetic and creates equal previous periods',()=>{const r=rangeFor('1y','2024-02-29T12:00:00Z','UTC','2020-01-01');expect(r.start).toBe('2023-03-01');expect(previousRange({start:'2026-10-01',end:'2026-10-07'})).toEqual({start:'2026-09-24',end:'2026-09-30'})})
})
describe('bodyweight and volume',()=>{
  const ctx={...context,bodyweights:[{date:'2026-09-01',weightKg:80},{date:'2026-10-21',weightKg:82}]}
  it('adds bodyweight to external load using a dated measurement',()=>expect(effectiveLoad(set(10),exercise([],{exercise_type:'bodyweight_reps'}),'2026-10-19',ctx)).toBe(90))
  it('subtracts verified assistance',()=>expect(effectiveLoad(set(25),exercise([],{exercise_type:'bodyweight_assisted_reps',assistance_verified:true}),'2026-10-19',ctx)).toBe(55))
  it('does not guess assistance semantics or missing weight',()=>{expect(effectiveLoad(set(25),exercise([],{exercise_type:'bodyweight_assisted_reps'}),'2026-10-19',ctx)).toBeNull();expect(effectiveLoad(set(0),exercise([],{exercise_type:'bodyweight_reps'}),'2026-10-19',context)).toBeNull()})
  it('excludes warm-ups and includes failure/drop sets',()=>{const w=workout(undefined,exercise([set(100,10,{set_type:'warmup'}),set(60,10),set(40,10,{set_type:'failure'}),set(20,10,{set_type:'dropset'})]));const m=computeMetrics([w],context);expect(m.summary.volume).toBe(1200);expect(m.summary.sets).toBe(3);expect(m.exercises[0].volume).toBe(m.summary.volume)})
  it('keeps high-rep volume when no estimate is supported',()=>{const m=computeMetrics([workout(undefined,exercise([set(60,20)]))],context);expect(m.summary.volume).toBe(1200);expect(m.exercises[0].bestE1rm).toBeNull()})
  it('never replaces calculated volume with an upstream estimate',()=>expect(computeMetrics([{...workout(),estimated_volume_kg:999999}],context).summary.volume).toBe(600))
  it('marks unknown workload without calling it zero load',()=>{const m=computeMetrics([workout(undefined,exercise([set(0)],{exercise_type:'bodyweight_reps'}))],context);expect(m.summary.unknownVolumeSets).toBe(1)})
  it('excludes missing/invalid duration from the average',()=>{const w=workout();expect(computeMetrics([w,{...w,id:'bad',end_time:w.start_time}],context).summary.duration).toBe(60)})
})
describe('hard-set accounting',()=>{
  it('weights secondary sets by 0.5, deduplicates, and excludes warm-ups',()=>{const ms=muscleSets([workout(undefined,exercise([set(),set(),set(20,10,{set_type:'warmup'})],{secondary_muscles:['triceps','chest','triceps']}))],2);expect(ms.find(m=>m.muscle==='chest')?.weekly).toBe(1);expect(ms.find(m=>m.muscle==='triceps')?.sets).toBe(1)})
})
describe('regression evidence',()=>{
  const points=(values:number[],gap=7)=>values.map((v,i)=>({workoutId:String(i),date:`2026-09-${String(1+i*gap).padStart(2,'0')}`,timestamp:Date.parse('2026-09-01T12:00:00Z')+i*gap*86400000,e1rm:v}))
  it('requires four sessions and three weeks',()=>{expect(regression(points([100,100]),context.now).status).toBe('insufficient');expect(regression(points([100,100,100,100],1),context.now).status).toBe('insufficient')})
  it('classifies stable, rising, and declining with the same engine',()=>{expect(regression(points([100,100,100,100]),context.now).status).toBe('stalled');expect(regression(points([100,102,104,106]),context.now).status).toBe('rising');const r=regression(points([100,98,96,94]),context.now);expect(r.status).toBe('declining');expect(r.slope).toBeCloseTo(-2/97*100)})
  it('deduplicates a session and drops stale observations',()=>{const p=points([100,100,100,100]);expect(regression([...p,p[0]],context.now).sessions).toBe(4);expect(regression(p,'2027-01-01T12:00:00Z').status).toBe('insufficient')})
})
describe('records and suggestions',()=>{
  it('uses prior history for a PR baseline and ignores ties',()=>{const ws=[workout('2026-01-01T12:00:00Z',exercise([set(80,8)])),workout('2026-10-01T12:00:00Z',exercise([set(60,8)])),workout('2026-10-02T12:00:00Z',exercise([set(80,8)]))];expect(computeMetrics(ws,context).records).toHaveLength(0)})
  it('keeps 13–15 rep records without generating an e1RM',()=>{const sessions=[sessionMetric(workout(undefined,exercise([set(40,15)])),exercise([set(40,15)]),context)];expect(repRecords(sessions)[14].best?.weight).toBe(40);expect(sessions[0].e1rm).toBeNull()})
  it('increases reps, then load only at the ceiling',()=>{const ex=exercise([set(60,10),set(60,10),set(60,10)]);expect(nextSession([sessionMetric(workout(undefined,ex),ex,context)],'hypertrophy').title).toContain('3×11 @ 60');const top=exercise([set(60,12),set(60,12),set(60,12)]);expect(nextSession([sessionMetric(workout(undefined,top),top,context)],'hypertrophy').title).toContain('3×8 @ 62.5')})
  it('does not return infinite percentage deltas',()=>expect(delta(10,0)).toEqual({absolute:10,percent:null}))
})
it('falls back safely on malformed custom ranges and preserves a real leap day',()=>{
 expect(rangeFor('custom',context.now,'UTC','2025-01-01','2026-13-01','2026-01-01')).toEqual({start:'2026-07-31',end:'2026-10-22'})
 expect(rangeFor('custom',context.now,'UTC','2025-01-01','2027-01-01','2027-02-01')).toEqual({start:'2026-07-31',end:'2026-10-22'})
 expect(rangeFor('custom',context.now,'UTC','2020-01-01','2024-02-29','2024-03-01')).toEqual({start:'2024-02-29',end:'2024-03-01'})
})
it('aggregates multiple local-day sessions, with volume-based intensity and exact totals',async()=>{
 const {workoutTotals,heatLevel}=await import('../lib/metrics');const a=workout('2026-10-19T08:00:00Z'),b=workout('2026-10-19T18:00:00Z',exercise([set(100,10)]),'second');const m=computeMetrics([a,b],context),day=m.days.find(d=>d.date==='2026-10-19')!
 expect(day.count).toBe(2);expect(day.workoutIds).toHaveLength(2);expect(day.volume).toBe(1600);expect(workoutTotals(a,context).volume+workoutTotals(b,context).volume).toBe(day.volume);expect(heatLevel(200,1000)).toBe(1);expect(heatLevel(900,1000)).toBe(4);expect(heatLevel(0,1000)).toBe(0)
})
it('uses only complete weeks for muscle guidelines and treats missing effort as estimated',async()=>{
 const {muscleIntelligence}=await import('../lib/metrics');const ctx={...context,range:{start:'2026-10-01',end:'2026-10-22'}}
 const w=[workout('2026-10-02T12:00:00Z'),workout('2026-10-05T12:00:00Z',exercise([set(60,10,{rpe:5}),set(60,10,{rpe:null})])),workout('2026-10-19T12:00:00Z')]
 const intel=muscleIntelligence(w,ctx);expect(intel.completeWeeks).toBe(2);expect(intel.rows.find(r=>r.muscle==='chest')?.weekly).toBe(0.5);expect(intel.rows.find(r=>r.muscle==='chest')?.current).toBe(1);expect(intel.unratedSets).toBe(1)
 expect(muscleIntelligence(w,{...context,range:{start:'2026-10-19',end:'2026-10-22'}}).rows[0].weekly).toBeNull()
})
