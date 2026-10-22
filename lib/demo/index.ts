import { addDays,daysBetween,localDate,monday,type Dataset } from '../metrics'
import type { HevyExercise,HevySet,HevyWorkout } from '../types'
export const DEMO_NOW='2026-10-22T20:00:00Z'
export const DEMO_VERSION='2026-10-v1'
interface Lift {id:string;title:string;muscle:string;secondary:string[];equipment:string;base:number;growth:number;type?:string}
export const DEMO_LIFTS:Lift[]=[
  {id:'bench',title:'Bench Press (Barbell)',muscle:'chest',secondary:['triceps','shoulders'],equipment:'barbell',base:50,growth:32},
  {id:'incline',title:'Incline Press (Dumbbell)',muscle:'chest',secondary:['triceps','shoulders'],equipment:'dumbbell',base:18,growth:14},
  {id:'ohp',title:'Overhead Press (Barbell)',muscle:'shoulders',secondary:['triceps'],equipment:'barbell',base:25,growth:17.5},
  {id:'triceps',title:'Triceps Extension (Cable)',muscle:'triceps',secondary:[],equipment:'cable',base:20,growth:15},
  {id:'dip',title:'Chest Dip',muscle:'chest',secondary:['triceps'],equipment:'none',base:0,growth:10,type:'bodyweight_reps'},
  {id:'pulldown',title:'Lat Pulldown (Cable)',muscle:'lats',secondary:['biceps','upper_back'],equipment:'cable',base:40,growth:30},
  {id:'row',title:'Seated Row (Cable)',muscle:'upper_back',secondary:['lats','biceps'],equipment:'cable',base:35,growth:32.5},
  {id:'curl',title:'Preacher Curl (Barbell)',muscle:'biceps',secondary:[],equipment:'barbell',base:20,growth:17.5},
  {id:'pullup',title:'Pull Up',muscle:'lats',secondary:['biceps','upper_back'],equipment:'none',base:0,growth:7.5,type:'bodyweight_reps'},
  {id:'assisted',title:'Pull Up (Assisted)',muscle:'lats',secondary:['biceps','upper_back'],equipment:'machine',base:35,growth:-20,type:'bodyweight_assisted_reps'},
  {id:'squat',title:'Squat (Barbell)',muscle:'quadriceps',secondary:['glutes','abdominals'],equipment:'barbell',base:55,growth:45},
  {id:'rdl',title:'Romanian Deadlift (Barbell)',muscle:'hamstrings',secondary:['glutes','lower_back'],equipment:'barbell',base:50,growth:40},
  {id:'legcurl',title:'Leg Curl (Machine)',muscle:'hamstrings',secondary:[],equipment:'machine',base:25,growth:17.5},
  {id:'calf',title:'Calf Raise (Machine)',muscle:'calves',secondary:[],equipment:'machine',base:40,growth:35},
  {id:'crunch',title:'Cable Crunch',muscle:'abdominals',secondary:[],equipment:'cable',base:20,growth:20},
]
function random(seed:number){let n=seed>>>0;return()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
export function generateDemo(seed=42,now=DEMO_NOW):Dataset {
  const rng=random(seed),today=localDate(now,'Europe/Berlin'),start=monday(addDays(today,-545)),workouts:HevyWorkout[]=[]
  const bodyweights=Array.from({length:19},(_,i)=>({date:addDays(start,i*30),weightKg:Math.round((78+i*0.28+Math.sin(i)*0.5)*10)/10})).filter(b=>b.date<=today)
  for(let day=0;day<=daysBetween(start,today);day++){
    const date=addDays(start,day),week=Math.floor(day/7),dow=day%7
    if(week>=33&&week<=35)continue // Deliberate three-week vacation, no fabricated points.
    const extra=dow===5&&week%3===0
    if(![0,2,4].includes(dow)&&!extra)continue
    const split=extra?week%3:dow===0?0:dow===2?1:2,deload=week%8===7
    const indices=split===0?[0,1,2,3,4]:split===1?[5,6,7,8,9]:[10,11,12,13,14]
    const exercises:HevyExercise[]=indices.map((idx,index)=>{
      const lift=DEMO_LIFTS[idx],progress=Math.min(1,week/72)
      let curve=progress
      if(lift.id==='pulldown')curve=Math.min(0.82,progress)
      if(lift.id==='curl'&&week>=42&&week<52)curve=42/72
      if(lift.id==='triceps'&&week>65)curve=65/72-(week-65)*0.012
      let weight=lift.base+lift.growth*curve
      if(deload&&!lift.type)weight*=0.85
      weight=Math.max(0,Math.round(weight/2.5)*2.5)
      const baseReps=lift.id==='pulldown'&&week>60?10:deload?8:8+(week%4)
      const count=deload?2:3
      const sets:HevySet[]=Array.from({length:count},(_,i)=>({index:i+1,set_type:i===2&&index===3?'failure':'normal',weight_kg:weight,reps:Math.max(4,baseReps-(i===2&&rng()>0.65?1:0)),rpe:deload?6:Math.round((7.5+i*0.5+rng()*0.4)*2)/2,distance_meters:null,duration_seconds:null}))
      if(!lift.type)sets.unshift({index:0,set_type:'warmup',weight_kg:Math.round(weight*0.5/2.5)*2.5,reps:10,rpe:4,distance_meters:null,duration_seconds:null})
      return {index,title:lift.title,notes:deload?'Scheduled deload':'',exercise_template_id:lift.id,muscle_group:lift.muscle,secondary_muscles:lift.secondary,equipment:lift.equipment,exercise_type:lift.type||'weight_reps',assistance_verified:lift.type==='bodyweight_assisted_reps',sets}
    })
    const hour=extra?10:17,minute=Math.floor(rng()*45),startTime=`${date}T${hour}:${String(minute).padStart(2,'0')}:00Z`
    workouts.push({id:`demo-${date}`,title:`${['Push','Pull','Legs'][split]}${deload?' · Deload':''}`,description:deload?'Lower load and fewer sets to manage fatigue.':'Synthetic training history for product exploration.',start_time:startTime,end_time:new Date(Date.parse(startTime)+(48+Math.floor(rng()*24))*60000).toISOString(),exercises})
  }
  return {workouts,bodyweights,warnings:[],syncedAt:now}
}
