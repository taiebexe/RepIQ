'use client'
import dynamic from 'next/dynamic'
import type {ChartPoint} from './TimeChart'
import Table from './Table'
const TimeChart=dynamic(()=>import('./TimeChart'),{ssr:false,loading:()=> <div className="h-[240px] animate-pulse rounded bg-raised" aria-label="Loading chart"/>})
export default function Chart({data,unit='kg',bars=false,label}:{data:ChartPoint[];unit?:string;bars?:boolean;label:string}){
 if(!data.some(p=>p.value!=null))return <p className="grid min-h-48 place-items-center text-sm text-muted">No eligible data for this period.</p>
 return <><TimeChart data={data} unit={unit} bars={bars}/><details className="mt-3 text-xs text-muted"><summary className="w-fit cursor-pointer rounded py-1 hover:text-ink">View exact values</summary><Table caption={label} columns={[{label:'Date',render:p=>p.date},{label:`${label} (${unit})`,render:p=>p.value?.toLocaleString('en-GB',{maximumFractionDigits:2})??'Unavailable',numeric:true},...(data.some(p=>p.trend!=null)?[{label:`Rolling mean (${unit})`,render:(p:ChartPoint)=>p.trend?.toFixed(2)??'—',numeric:true}]:[])]} rows={data}/></details></>
}
