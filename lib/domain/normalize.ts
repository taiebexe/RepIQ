import { z } from 'zod'
import type { HevyWorkout } from '../types'
import { getMuscleGroup } from './catalog'

const number = z.number().finite().nullable().optional()
const timestamp = z.union([z.string(), z.number()]).transform(value => {
  const date = new Date(typeof value === 'number' ? value * 1000 : value)
  if (!Number.isFinite(+date)) throw new Error('Hevy returned an invalid timestamp.')
  return date.toISOString()
})
const rawSet = z.object({ index:z.number().int().optional(), set_type:z.enum(['normal','warmup','failure','dropset']).optional(), type:z.enum(['normal','warmup','failure','dropset']).optional(), weight_kg:number, reps:number, rpe:number, distance_meters:number, distance_km:number, duration_seconds:number })
const rawExercise = z.object({ index:z.number().int().optional(), title:z.string().default('Untitled exercise'), notes:z.string().nullable().optional(), exercise_template_id:z.string().optional(), muscle_group:z.string().optional(), primary_muscle_group:z.string().optional(), sets:z.array(rawSet).max(300) })
const rawWorkout = z.object({ id:z.string().min(1), title:z.string().optional(), name:z.string().optional(), description:z.string().nullable().optional(), start_time:timestamp, end_time:timestamp, updated_at:timestamp.optional(), created_at:timestamp.optional(), exercises:z.array(rawExercise).max(150) })
export const templateSchema=z.object({id:z.string(),title:z.string(),type:z.string(),primary_muscle_group:z.string(),secondary_muscle_groups:z.array(z.string()).default([]),equipment:z.string().optional()})
export type Template=z.infer<typeof templateSchema>

function fallback(title:string,provided?:string):{muscle:string;type:string} {
  const group=getMuscleGroup({title,muscle_group:provided})
  const lower=title.toLowerCase()
  const muscle=provided||(/curl/.test(lower)&&!/leg/.test(lower)?'biceps':/tricep|skull/.test(lower)?'triceps':({Chest:'chest',Back:'upper_back',Legs:'quadriceps',Shoulders:'shoulders',Arms:'arms',Core:'abdominals',Other:'unknown'}[group]||'unknown'))
  const type=/assisted/.test(lower)?'bodyweight_assisted_reps':/pull up|chin up|chest dip|push up/.test(lower)?'bodyweight_reps':group!=='Other'&&!/plank|crunch|sit up|leg raise|ab wheel/.test(lower)?'weight_reps':'unknown'
  return {muscle,type}
}
export function normalizeWorkout(input:unknown,templates:Map<string,Template>=new Map()):HevyWorkout {
  const w=rawWorkout.parse(input)
  return {id:w.id,title:w.title||w.name||'Untitled workout',description:w.description||'',start_time:w.start_time,end_time:w.end_time,updated_at:w.updated_at,created_at:w.created_at,exercises:w.exercises.map((ex,index)=>{
    const template=ex.exercise_template_id?templates.get(ex.exercise_template_id):undefined
    const inferred=fallback(ex.title,ex.muscle_group||ex.primary_muscle_group)
    return {index:ex.index??index,title:ex.title,notes:ex.notes||'',exercise_template_id:ex.exercise_template_id,muscle_group:template?.primary_muscle_group||inferred.muscle,secondary_muscles:template?.secondary_muscle_groups||[],equipment:template?.equipment,exercise_type:template?.type||inferred.type,assistance_verified:false,sets:ex.sets.map((s,i)=>({index:s.index??i,set_type:s.set_type||s.type||'normal',weight_kg:s.weight_kg??null,reps:s.reps??null,rpe:s.rpe??null,distance_meters:s.distance_meters??(s.distance_km==null?null:s.distance_km*1000),duration_seconds:s.duration_seconds??null}))}
  })}
}
export const cachedDatasetSchema=z.object({workouts:z.array(z.unknown()).max(10000),bodyweights:z.array(z.object({date:z.iso.date(),weightKg:z.number().positive().max(600)})).max(10000),warnings:z.array(z.string()).max(30),syncedAt:z.iso.datetime().optional()})

// Separate schema for our cached domain model: never cast arbitrary JSON into workouts.
const domainSet=z.object({index:z.number().int(),set_type:z.enum(['normal','warmup','failure','dropset']),weight_kg:z.number().finite().nullable(),reps:z.number().finite().nullable(),rpe:z.number().finite().nullable(),distance_meters:z.number().finite().nullable(),duration_seconds:z.number().finite().nullable()})
export const datasetSchema=z.object({workouts:z.array(z.object({id:z.string().min(1),title:z.string(),description:z.string(),start_time:z.iso.datetime(),end_time:z.iso.datetime(),updated_at:z.string().optional(),created_at:z.string().optional(),exercises:z.array(z.object({index:z.number().int(),title:z.string(),notes:z.string(),exercise_template_id:z.string().optional(),muscle_group:z.string().optional(),secondary_muscles:z.array(z.string()).optional(),equipment:z.string().optional(),exercise_type:z.string().optional(),assistance_verified:z.boolean().optional(),sets:z.array(domainSet).max(300)})).max(150)})).max(10000),bodyweights:z.array(z.object({date:z.iso.date(),weightKg:z.number().positive().max(600)})).max(10000),warnings:z.array(z.string()).max(30),syncedAt:z.iso.datetime().optional()})
