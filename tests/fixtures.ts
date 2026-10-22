import type { HevyWorkout, HevyExercise, HevySet } from '../lib/types'
import type { MetricContext } from '../lib/metrics'
export const context:MetricContext={now:'2026-10-22T20:00:00Z',timezone:'Europe/Berlin',estimator:'epley',bodyweights:[]}
export const set=(weight=60,reps=10,extra:Partial<HevySet>={}):HevySet=>({index:0,set_type:'normal',weight_kg:weight,reps,rpe:8,distance_meters:null,duration_seconds:null,...extra})
export const exercise=(sets:HevySet[]=[set()],extra:Partial<HevyExercise>={}):HevyExercise=>({index:0,title:'Bench Press',notes:'',exercise_template_id:'bench',muscle_group:'chest',secondary_muscles:['triceps','shoulders'],exercise_type:'weight_reps',equipment:'barbell',sets,...extra})
export const workout=(date='2026-10-19T16:00:00Z',ex:HevyExercise=exercise(),id=date):HevyWorkout=>({id,title:'Push',description:'',start_time:date,end_time:new Date(Date.parse(date)+3600000).toISOString(),exercises:[ex]})
