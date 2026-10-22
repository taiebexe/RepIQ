import { it,expect } from 'vitest'
import { generateDemo,DEMO_NOW } from '../lib/demo'
import { computeMetrics,localDate,daysBetween } from '../lib/metrics'
it('generates a stable eighteen-month training history with a vacation and known assistance',()=>{
 const data=generateDemo();expect(data).toEqual(generateDemo());expect(data.workouts.length).toBeGreaterThan(220);expect(data.workouts.length).toBeLessThan(280)
 const dates=data.workouts.map(w=>w.start_time.slice(0,10));expect(daysBetween(dates[0],dates.at(-1)!)).toBeGreaterThan(530);expect(dates.some((d,i)=>i&&daysBetween(dates[i-1],d)>=21)).toBe(true)
 expect(data.workouts.some(w=>w.exercises.some(e=>e.assistance_verified))).toBe(true)
})
it('matches independently reviewable demo golden totals',()=>{
 const data=generateDemo();const m=computeMetrics(data.workouts,{now:DEMO_NOW,timezone:'Europe/Berlin',estimator:'epley',bodyweights:data.bodyweights,range:{start:localDate(data.workouts[0].start_time,'Europe/Berlin'),end:'2026-10-22'}})
 expect({workouts:m.summary.workouts,sets:m.summary.sets,volume:Math.round(m.summary.volume),records:m.records.length,streak:m.summary.streak}).toMatchInlineSnapshot(`
   {
     "records": 670,
     "sets": 3630,
     "streak": 43,
     "volume": 1710616,
     "workouts": 252,
   }
 `)
 // Cross-aggregation invariants catch dataset/engine drift rather than duplicating formulas.
 expect(m.exercises.reduce((a,e)=>a+e.volume,0)).toBeCloseTo(m.summary.volume)
 expect(m.days.reduce((a,d)=>a+d.volume,0)).toBeCloseTo(m.summary.volume)
 expect(m.weeks.reduce((a,w)=>a+w.volume,0)).toBeCloseTo(m.summary.volume)
 expect(m.summary.unknownVolumeSets).toBe(0)
})
it('has a hand-checked first bench session: 50 kg × 8, 8, 7; warm-up excluded',()=>{
 const data=generateDemo();const w=data.workouts[0];const bench=w.exercises[0];expect(bench.sets.filter(s=>s.set_type!=='warmup').map(s=>[s.weight_kg,s.reps])).toEqual([[50,8],[50,8],[50,7]])
 const m=computeMetrics([w],{now:DEMO_NOW,timezone:'Europe/Berlin',estimator:'epley',bodyweights:data.bodyweights,range:{start:w.start_time.slice(0,10),end:w.start_time.slice(0,10)}})
 expect(m.exercises.find(e=>e.id==='bench')?.volume).toBe(1150)
 expect(m.exercises.find(e=>e.id==='bench')?.bestE1rm).toBeCloseTo(63.3333333)
})
