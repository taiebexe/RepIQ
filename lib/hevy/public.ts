import { z } from 'zod'
import { normalizeWorkout,templateSchema,datasetSchema,type Template } from '../domain/normalize'
import type { Dataset } from '../metrics/types'
import { hevyFetch,HevyError } from './http'

const BASE='https://api.hevyapp.com/v1'
const pageSchema=z.object({page:z.number().int().positive(),page_count:z.number().int().nonnegative()})
async function get(path:string,key:string){return (await hevyFetch(`${BASE}${path}`,{headers:{'api-key':key}})).json() as Promise<unknown>}
async function pages(path:string,key:string,field:string):Promise<unknown[]> {
  const result:unknown[]=[]
  for(let page=1;page<=10000;page++){
    const raw=await get(`${path}${path.includes('?')?'&':'?'}page=${page}&pageSize=10`,key)
    const parsed=pageSchema.passthrough().parse(raw),items=z.array(z.unknown()).parse(parsed[field])
    if(parsed.page!==page)throw new Error('Hevy pagination did not advance.')
    result.push(...items)
    if(page>=parsed.page_count)return result
    if(!items.length)throw new Error('Hevy returned an incomplete page. Retry sync.')
  }
  throw new Error('Workout history exceeds the supported import size.')
}
export async function syncPublic(key:string,previous?:Dataset):Promise<Dataset> {
  const syncedAt=new Date().toISOString(),warnings:string[]=[]
  const templates=new Map<string,Template>()
  try {for(const raw of await pages('/exercise_templates',key,'exercise_templates')){const t=templateSchema.parse(raw);templates.set(t.id,t)}} catch(err){if(err instanceof HevyError&&err.status===401)throw err;warnings.push('Exercise metadata unavailable. Unknown exercise types and muscles are shown explicitly.')}
  const bodyweights:Dataset['bodyweights']=[]
  try {for(const raw of await pages('/body_measurements',key,'body_measurements')){const b=z.object({date:z.iso.date(),weight_kg:z.number().positive().max(600).nullable()}).parse(raw);if(b.weight_kg)bodyweights.push({date:b.date,weightKg:b.weight_kg})}}catch{warnings.push('Dated bodyweight unavailable. Enter a bodyweight override for estimates.')}
  let workouts
  if(previous?.syncedAt){
    const cache=datasetSchema.parse(previous)
    // Re-enrich cached domain data without throwing away normalized exercise metadata.
    const map=new Map(previous.workouts.map(w=>[w.id,w]))
    const events=await pages(`/workouts/events?since=${encodeURIComponent(cache.syncedAt!)}`,key,'events')
    const seen=new Set<string>()
    for(const raw of events){const event=z.discriminatedUnion('type',[z.object({type:z.literal('updated'),workout:z.unknown()}),z.object({type:z.literal('deleted'),id:z.string()})]).parse(raw)
      const w=event.type==='updated'?normalizeWorkout(event.workout,templates):null,id=w?w.id:(event as {id:string}).id
      if(seen.has(id))continue;seen.add(id)
      if(w)map.set(id,w);else map.delete(id)
    }
    workouts=[...map.values()]
  }else workouts=(await pages('/workouts',key,'workouts')).map(w=>normalizeWorkout(w,templates))
  return {workouts:[...new Map(workouts.map(w=>[w.id,w])).values()].sort((a,b)=>a.start_time.localeCompare(b.start_time)),bodyweights,warnings,syncedAt}
}
