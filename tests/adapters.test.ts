import { afterEach,it,expect,vi } from 'vitest'
import { normalizeWorkout } from '../lib/domain/normalize'
import { syncPublic } from '../lib/hevy/public'
import { hevyFetch } from '../lib/hevy/http'
import { guard,readJson,apiError,RequestError } from '../lib/server/security'
import { z } from 'zod'
import {workout,context} from './fixtures'
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers()})
it('preserves meters and converts kilometers independently',()=>{
 const raw=workout();raw.exercises[0].sets[0].distance_meters=500
 expect(normalizeWorkout(raw).exercises[0].sets[0].distance_meters).toBe(500)
 const km=JSON.parse(JSON.stringify(raw));delete km.exercises[0].sets[0].distance_meters;km.exercises[0].sets[0].distance_km=1.2
 expect(normalizeWorkout(km).exercises[0].sets[0].distance_meters).toBe(1200)
})
it('rejects malformed timestamps and nonfinite values',()=>{
 expect(()=>normalizeWorkout({...workout(),start_time:'not a date'})).toThrow()
 const raw=workout();raw.exercises[0].sets[0].weight_kg=NaN;expect(()=>normalizeWorkout(raw)).toThrow()
})
it('follows page_count, enriches metadata, and isolates fetch caching',async()=>{
 const mock=vi.fn(async(url:string,init:RequestInit)=>{
  expect(init.cache).toBe('no-store');expect(init.headers).toEqual({'api-key':'secret-test'})
  if(url.includes('exercise_templates'))return Response.json({page:1,page_count:1,exercise_templates:[{id:'bench',title:'Bench Press',type:'weight_reps',primary_muscle_group:'chest',secondary_muscle_groups:['triceps'],equipment:'barbell'}]})
  if(url.includes('body_measurements'))return Response.json({page:1,page_count:1,body_measurements:[{date:'2026-10-01',weight_kg:80}]})
  const page=Number(new URL(url).searchParams.get('page'));return Response.json({page,page_count:2,workouts:[{...workout(),id:String(page)}]})
 });vi.stubGlobal('fetch',mock)
 const data=await syncPublic('secret-test');expect(data.workouts).toHaveLength(2);expect(data.workouts[0].exercises[0].secondary_muscles).toEqual(['triceps']);expect(data.bodyweights[0].weightKg).toBe(80)
})
it('applies newest update/delete event only, retaining a stable since cursor',async()=>{
 const w=workout(),old={...workout(),id:'deleted'}
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  if(url.includes('exercise_templates'))return Response.json({page:1,page_count:1,exercise_templates:[]})
  if(url.includes('body_measurements'))return Response.json({page:1,page_count:1,body_measurements:[]})
  expect(new URL(url).searchParams.get('since')).toBe(context.now)
  return Response.json({page:1,page_count:1,events:[{type:'deleted',id:'deleted'},{type:'updated',workout:old},{type:'updated',workout:{...w,title:'Edited'}}]})
 }))
 const data=await syncPublic('key',{workouts:[w,old],bodyweights:[],warnings:[],syncedAt:context.now});expect(data.workouts).toHaveLength(1);expect(data.workouts[0].title).toBe('Edited')
})
it('retries a rate limit and never returns raw upstream errors',async()=>{
 vi.useFakeTimers();const mock=vi.fn().mockResolvedValueOnce(new Response('secret upstream text',{status:429,headers:{'Retry-After':'1'}})).mockResolvedValueOnce(Response.json({ok:true}));vi.stubGlobal('fetch',mock)
 const promise=hevyFetch('https://api.hevyapp.com/v1/workouts');await vi.runAllTimersAsync();expect((await promise).ok).toBe(true);expect(mock).toHaveBeenCalledTimes(2)
})
it('rejects an excessive retry delay gracefully',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('secret',{status:429,headers:{'Retry-After':'999'}})));await expect(hevyFetch('https://api.hevyapp.com/v1/workouts')).rejects.toThrow('Please wait')})
it('fails incomplete pagination rather than returning partial metrics',async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>Response.json(url.includes('workouts?')?{page:1,page_count:2,workouts:[]}:{page:1,page_count:1,[url.includes('exercise_templates')?'exercise_templates':'body_measurements']:[]})))
 await expect(syncPublic('key')).rejects.toThrow('incomplete page')
})
it('limits body size and validates shape',async()=>{await expect(readJson(new Request('http://localhost',{method:'POST',body:'123456'}),z.object({}),3)).rejects.toMatchObject({status:413})})
it('redacts unknown errors and marks responses private',async()=>{const res=apiError(new Error('password=private'));expect(await res.text()).not.toContain('password');expect(res.headers.get('Cache-Control')).toContain('no-store');expect(apiError(new RequestError(429,'Wait')).headers.get('Retry-After')).toBe('60')})
it('rejects cross-origin requests',async()=>{
 await expect(guard(new Request('http://localhost/api',{headers:{Origin:'https://evil.invalid'}}),'test')).rejects.toMatchObject({status:403})
})
it('allows production requests without Redis and still enforces the in-memory limit',async()=>{
 vi.stubEnv('NODE_ENV','production');vi.stubEnv('UPSTASH_REDIS_REST_URL','');vi.stubEnv('UPSTASH_REDIS_REST_TOKEN','')
 vi.spyOn(console,'warn').mockImplementation(()=>{})
 const req=()=>new Request('http://localhost/api',{headers:{'x-forwarded-for':'203.0.113.7'}})
 for(let i=0;i<3;i++) await expect(guard(req(),'memory-test',3)).resolves.toBeUndefined()
 await expect(guard(req(),'memory-test',3)).rejects.toMatchObject({status:429})
})
it('falls back to the in-memory limit when Redis is unreachable',async()=>{
 vi.stubEnv('UPSTASH_REDIS_REST_URL','https://redis.invalid');vi.stubEnv('UPSTASH_REDIS_REST_TOKEN','t')
 vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('down')))
 vi.spyOn(console,'warn').mockImplementation(()=>{})
 await expect(guard(new Request('http://localhost/api',{headers:{'x-forwarded-for':'203.0.113.8'}}),'redis-down')).resolves.toBeUndefined()
})
it('passes Hevy error messages through with a sensible status',async()=>{
 vi.spyOn(console,'error').mockImplementation(()=>{})
 const { HevyError }=await import('../lib/hevy/http')
 const bad=apiError(new HevyError(401,'Incorrect email/username or password.'))
 expect(bad.status).toBe(401);expect((await bad.json()).error).toBe('Incorrect email/username or password.')
 expect(apiError(new HevyError(500,'Hevy could not complete this request.')).status).toBe(502)
 expect(apiError(new HevyError(429,'Hevy rate limit reached. Try again shortly.')).status).toBe(429)
})
it('normalizes Hevy session expiry to epoch milliseconds',async()=>{
 const { toEpochMs }=await import('../lib/hevy-internal')
 expect(toEpochMs('2026-10-30T09:46:00.000Z')).toBe(Date.parse('2026-10-30T09:46:00.000Z'))
 expect(toEpochMs(1793353560)).toBe(1793353560000)
 expect(toEpochMs(1793353560000)).toBe(1793353560000)
 expect(toEpochMs('1793353560')).toBe(1793353560000)
 expect(toEpochMs(null)).toBeUndefined();expect(toEpochMs('soon')).toBeUndefined()
})
it('fetches internal workouts in concurrent waves, streams progress/partial, and stops cleanly at EOF',async()=>{
 const { fetchAllWorkoutsInternal }=await import('../lib/hevy-internal')
 const totalWorkouts=38
 const all=Array.from({length:totalWorkouts},(_,i)=>({...workout(`2026-10-${String(1+(i%28)).padStart(2,'0')}T12:${String(i%60).padStart(2,'0')}:00Z`),id:`w-${i}`}))
 const seenOffsets:number[]=[]
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  const offset=Number(new URL(url).searchParams.get('offset'))
  seenOffsets.push(offset)
  // Simulate an error well past EOF in the same wave; it must be ignored once an earlier offset hits EOF.
  if(offset>=45)return new Response('past end',{status:500})
  return Response.json({workouts:all.slice(offset,offset+5)})
 }))
 const progressCounts:number[]=[],partialCounts:number[]=[]
 const result=await fetchAllWorkoutsInternal('tok','athlete',{
  onProgress:({loaded})=>progressCounts.push(loaded),
  onPartial:(ws)=>partialCounts.push(ws.length),
 })
 expect(result).toHaveLength(totalWorkouts)
 expect(seenOffsets[0]).toBe(0)
 expect(progressCounts[0]).toBe(5)
 expect(partialCounts).toEqual([30])
})
it('requests 100 templates per page, skips templates when incremental sync has no updates, and fetches multi-page workouts concurrently',async()=>{
 const urls:string[]=[]
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  urls.push(url)
  const u=new URL(url),page=Number(u.searchParams.get('page'))
  if(url.includes('exercise_templates'))return Response.json({page,page_count:1,exercise_templates:[]})
  if(url.includes('body_measurements'))return Response.json({page,page_count:1,body_measurements:[]})
  if(url.includes('workouts/events'))return Response.json({page:1,page_count:1,events:[]})
  return Response.json({page,page_count:8,workouts:Array.from({length:10},(_,i)=>({...workout(),id:`p${page}-${i}`}))})
 }))
 const partials:number[]=[]
 const full=await syncPublic('key',undefined,{onPartial:(d)=>partials.push(d.workouts.length)})
 expect(full.workouts).toHaveLength(80)
 expect(partials).toHaveLength(1)
 expect(partials[0]).toBeGreaterThanOrEqual(20)
 expect(urls.some(u=>u.includes('exercise_templates')&&u.includes('pageSize=100'))).toBe(true)

 urls.length=0
 const incremental=await syncPublic('key',full)
 expect(incremental.workouts).toHaveLength(80)
 expect(urls.some(u=>u.includes('exercise_templates'))).toBe(false)
})
it('compacts and expands datasets without losing fields and shrinks storage significantly',async()=>{
 const { generateDemo }=await import('../lib/demo')
 const { compactDataset,expandDataset }=await import('../lib/client/session')
 const demo=generateDemo()
 const fullJson=JSON.stringify(demo)
 const compact=compactDataset(demo)
 const compactJson=JSON.stringify(compact)
 expect(compactJson.length).toBeLessThan(fullJson.length*0.6)
 const restored=expandDataset(JSON.parse(compactJson))
 expect(restored.workouts).toHaveLength(demo.workouts.length)
 expect(restored.bodyweights).toEqual(demo.bodyweights)
 expect(restored.workouts[0].exercises[0].sets).toEqual(demo.workouts[0].exercises[0].sets)
})
it('consumes NDJSON progress, partial, and final dataset stream frames',async()=>{
 const { consumeSyncResponse }=await import('../lib/client/session')
 const base={workouts:[workout()],bodyweights:[],warnings:[],syncedAt:context.now}
 const frames=[
  JSON.stringify({type:'progress',loaded:10,total:20}),
  JSON.stringify({type:'partial',dataset:base,loaded:10,total:20}),
  JSON.stringify({type:'done',dataset:{...base,workouts:[workout(),{...workout(),id:'w2'}]}}),
 ].join('\n')+'\n'
 const encoder=new TextEncoder()
 const stream=new ReadableStream<Uint8Array>({
  start(controller){
   controller.enqueue(encoder.encode(frames.slice(0,50)))
   controller.enqueue(encoder.encode(frames.slice(50)))
   controller.close()
  },
 })
 const progress:number[]=[],partials:number[]=[]
 const res=new Response(stream,{status:200,headers:{'Content-Type':'application/x-ndjson; charset=utf-8'}})
 const result=await consumeSyncResponse(res,{
  onProgress:(p)=>progress.push(p.loaded),
  onPartial:(d)=>partials.push(d.workouts.length),
 })
 expect(progress).toEqual([10])
 expect(partials).toEqual([1])
 expect(result.workouts).toHaveLength(2)
})
it('streams NDJSON progress/partial/done and sanitized errors from POST /api/hevy/workouts',async()=>{
 const { POST }=await import('../app/api/hevy/workouts/route')
 const { consumeSyncResponse }=await import('../lib/client/session')
 const all=Array.from({length:34},(_,i)=>({...workout(`2026-10-${String(1+(i%28)).padStart(2,'0')}T12:${String(i%60).padStart(2,'0')}:00Z`),id:`s-${i}`}))
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
  const offset=Number(new URL(url).searchParams.get('offset'))
  return Response.json({workouts:all.slice(offset,offset+5)})
 }))
 const req=new Request('http://localhost/api/hevy/workouts',{
  method:'POST',
  headers:{'Content-Type':'application/json',Accept:'application/x-ndjson','x-forwarded-for':'198.51.100.42'},
  body:JSON.stringify({authType:'credentials',accessToken:'tok',username:'lifter',partial:true}),
 })
 const res=await POST(req)
 expect(res.status).toBe(200)
 expect(res.headers.get('Content-Type')).toContain('application/x-ndjson')
 expect(res.headers.get('Cache-Control')).toContain('no-store')
 const partials:number[]=[],progress:number[]=[]
 const dataset=await consumeSyncResponse(res,{
  onProgress:(p)=>progress.push(p.loaded),
  onPartial:(d)=>partials.push(d.workouts.length),
 })
 expect(dataset.workouts).toHaveLength(34)
 expect(partials).toEqual([30])
 expect(progress.length).toBeGreaterThanOrEqual(2)

 // Streamed upstream auth errors must surface cleanly without leaking raw upstream text.
 vi.stubGlobal('fetch',vi.fn(async()=>new Response('raw secret body',{status:401})))
 const errRes=await POST(new Request('http://localhost/api/hevy/workouts',{
  method:'POST',
  headers:{'Content-Type':'application/json',Accept:'application/x-ndjson','x-forwarded-for':'198.51.100.43'},
  body:JSON.stringify({authType:'credentials',accessToken:'bad',username:'lifter',partial:true}),
 }))
 await expect(consumeSyncResponse(errRes)).rejects.toThrow('Hevy did not accept this session')
})
