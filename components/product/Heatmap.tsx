'use client'
import {useEffect,useRef,useState} from 'react'
import Link from 'next/link'
import {Card} from '@/components/ui'
import {heatLevel,monday,daysBetween,addDays} from '@/lib/metrics'
import {useAnalysis} from './AppShell'
import {kg} from './Screens'
import Table from './Table'
export default function Heatmap(){
 const {metrics:m,href}=useAnalysis(),scroll=useRef<HTMLDivElement>(null),[selected,setSelected]=useState<string|null>(null)
 const first=m.days[0]?.date,offset=first?daysBetween(monday(first),first):0,cols=Math.ceil((offset+m.days.length)/7),max=Math.max(0,...m.days.map(d=>d.volume))
 useEffect(()=>{if(scroll.current)scroll.current.scrollLeft=scroll.current.scrollWidth},[cols])
 const choose=m.days.find(d=>d.date===selected)
 const colors=['#262624','#6c361e','#9e431f','#c65324','#ef773d']
 const describe=(d:typeof m.days[number])=>`${d.date}: ${d.count} sessions, ${kg(d.volume)} working volume${d.unknown?`, ${d.unknown} sets have unknown load`:''}`
 return <Card title="Training calendar" description="Training calendar · intensity encodes working volume, not session count">
  <div className="mb-4 flex flex-wrap justify-between gap-2 text-xs text-muted"><span>{m.summary.workouts} workouts · {m.days.filter(d=>d.count).length} active days</span><span className="tnum">0 → {kg(max)} / day</span></div>
  <div ref={scroll} className="max-w-full overflow-x-auto pb-3"><div className="mb-2 grid h-3 w-max gap-1 text-[10px] text-muted" style={{gridTemplateColumns:`repeat(${cols},15px)`}}>{Array.from({length:cols},(_,i)=>{const d=addDays(monday(first||'2026-01-01'),i*7);return <span key={d} className="overflow-visible whitespace-nowrap">{i===0||new Date(`${d}T12:00:00Z`).getUTCMonth()!==new Date(`${addDays(d,-7)}T12:00:00Z`).getUTCMonth()?new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'}):''}</span>})}</div><div className="grid w-max gap-1" style={{gridTemplateRows:'repeat(7, 15px)',gridTemplateColumns:`repeat(${cols},15px)`,gridAutoFlow:'column'}}>
   {Array.from({length:offset},(_,i)=><span key={`empty-${i}`} aria-hidden="true"/>)}
   {m.days.map(d=>{const style={background:d.unknown&&d.volume===0?'repeating-linear-gradient(45deg,#5e5d58,#5e5d58 2px,#262624 2px,#262624 4px)':colors[heatLevel(d.volume,max)]};return !d.count?<span key={d.date} style={style} className="rounded-[2px]" title={`${d.date}: rest day`} aria-label={`${d.date}: rest day`}/>:d.count===1?<Link key={d.date} href={href(`/workouts/${encodeURIComponent(d.workoutIds[0])}`)} style={style} className="rounded-[2px] ring-offset-canvas hover:ring-1 hover:ring-ink" aria-label={describe(d)} title={describe(d)}/>:<button key={d.date} style={style} className="rounded-[2px]" aria-label={`${describe(d)}; choose session`} title={describe(d)} onClick={()=>setSelected(d.date)}/>})}
  </div></div>
  <div className="mt-1 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted"><span>Scale is relative to this period. Hatched cells mean unknown load.</span><div className="flex items-center gap-1.5"><span>Less</span>{colors.map(color=><span aria-hidden="true" key={color} className="h-2.5 w-2.5 rounded-sm" style={{background:color}}/>)}<span>More</span></div></div>
  {choose&&<div className="mt-4 rounded border border-line p-3" role="region" aria-label={`Sessions on ${choose.date}`}><p className="mb-2 text-xs text-muted">{choose.date} · choose a session</p>{choose.workoutIds.map(id=><Link key={id} className="mr-4 inline-block py-2 text-sm text-accent" href={href(`/workouts/${encodeURIComponent(id)}`)}>{m.workouts.find(w=>w.id===id)?.title||'Workout'} ↗</Link>)}</div>}
  <details className="mt-3 text-xs text-muted"><summary className="w-fit cursor-pointer py-1">Calendar as a table</summary><Table caption="Training calendar" rows={m.days.filter(d=>d.count)} columns={[{label:'Date',render:d=>d.date},{label:'Volume kg',render:d=>d.volume.toFixed(1),numeric:true},{label:'Sessions',render:d=><div className="flex flex-wrap gap-3">{d.workoutIds.map(id=><Link className="text-accent" key={id} href={href(`/workouts/${encodeURIComponent(id)}`)}>{m.workouts.find(w=>w.id===id)?.title} ↗</Link>)}</div>}]} /></details>
 </Card>
}
