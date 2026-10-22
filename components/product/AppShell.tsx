'use client'
import { createContext,useContext,useEffect,useMemo,useState,type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname,useRouter,useSearchParams } from 'next/navigation'
import { z } from 'zod'
import { Logo,Button,Skeleton } from '@/components/ui'
import { computeMetrics,localDate,rangeFor,type Dataset,type MetricContext,type Metrics,type Estimator,type Goal } from '@/lib/metrics'
import { DEMO_NOW } from '@/lib/demo'
import { datasetSchema } from '@/lib/domain/normalize'
const authSchema=z.discriminatedUnion('type',[z.object({type:z.literal('api_key'),apiKey:z.string().min(1),username:z.string().optional()}),z.object({type:z.literal('credentials'),accessToken:z.string().min(1),username:z.string().min(1),expiresAt:z.number().optional()})])
const settingsSchema=z.object({estimator:z.enum(['epley','brzycki','average']).default('epley'),bodyweight:z.number().positive().max(600).optional(),goal:z.enum(['strength','hypertrophy','general']).default('hypertrophy'),increment:z.number().positive().max(25).default(2.5)})
export type Settings=z.infer<typeof settingsSchema>
interface Analysis {dataset:Dataset;metrics:Metrics;context:MetricContext;demo:boolean;settings:Settings;setSettings:(s:Settings)=>void;href:(path:string)=>string;sync:()=>void;syncing:boolean}
const AnalysisContext=createContext<Analysis|null>(null)
export function useAnalysis(){const value=useContext(AnalysisContext);if(!value)throw new Error('Analysis provider unavailable');return value}
const cache=new Map<string,Dataset>()
const pending=new Map<string,Promise<Dataset>>()
const NAV=[['/dashboard','Overview','01'],['/exercises','Exercises','02'],['/records','Records','03'],['/coach','Coach','04']]
async function identity(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(n=>n.toString(16).padStart(2,'0')).join('')}
async function loadLive(authString:string,refresh=false){
 const auth=authSchema.parse(JSON.parse(authString)),key=await identity(authString)
 if(!cache.has(key)){try{const parsed=JSON.parse(sessionStorage.getItem('repiq_dataset')||'null');if(parsed?.identity===key)cache.set(key,datasetSchema.parse(parsed.dataset))}catch{sessionStorage.removeItem('repiq_dataset')}}
 if(!refresh&&cache.has(key))return cache.get(key)!
 if(pending.has(key))return pending.get(key)!
 const promise=(async()=>{const res=await fetch('/api/hevy/workouts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({authType:auth.type,...auth,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,previous:auth.type==='api_key'?cache.get(key):undefined})});const body=await res.json();if(!res.ok)throw new Error(body.error||'Could not load Hevy workouts.');const data=datasetSchema.parse(body.dataset);cache.set(key,data);try{sessionStorage.setItem('repiq_dataset',JSON.stringify({identity:key,dataset:data}))}catch{/* In-memory session cache remains available when storage is full. */}return data})().finally(()=>pending.delete(key));pending.set(key,promise);return promise
}
export default function AppShell({children}:{children:ReactNode}){
 const params=useSearchParams(),path=usePathname(),router=useRouter(),demo=params.get('demo')==='1'
 const [dataset,setDataset]=useState<Dataset|null>(null),[error,setError]=useState(''),[syncing,setSyncing]=useState(false),[settings,setSettingsState]=useState<Settings>({estimator:'epley',goal:'hypertrophy',increment:2.5}),[clock,setClock]=useState(DEMO_NOW),[timezone,setTimezone]=useState('UTC')
 useEffect(()=>{let active=true;setDataset(null);setError('');setClock(demo?DEMO_NOW:new Date().toISOString());setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);try{const saved=settingsSchema.safeParse(JSON.parse(sessionStorage.getItem('repiq_settings')||'{}'));if(saved.success)setSettingsState(saved.data)}catch{/* Safe defaults. */}
  const load=async()=>{if(demo)return(await import('@/lib/demo')).generateDemo();const auth=sessionStorage.getItem('hevy_auth');if(!auth){router.replace('/');return null}return loadLive(auth)}
  load().then(data=>{if(active&&data)setDataset(data)}).catch(err=>{if(active)setError(err instanceof Error?err.message:'Could not load training history.')});return()=>{active=false}
 },[demo,router])
 function setSettings(s:Settings){setSettingsState(s);sessionStorage.setItem('repiq_settings',JSON.stringify(s))}
 async function sync(){if(demo)return;setSyncing(true);setError('');try{const auth=sessionStorage.getItem('hevy_auth');if(!auth)throw new Error('Sign in again to sync.');setDataset(await loadLive(auth,true));setClock(new Date().toISOString())}catch(err){setError(err instanceof Error?err.message:'Sync failed.')}finally{setSyncing(false)}}
 function signOut(){sessionStorage.removeItem('hevy_auth');sessionStorage.removeItem('repiq_dataset');sessionStorage.removeItem('repiq_settings');cache.clear();setDataset(null);router.push('/')}
 function href(target:string){const query=params.toString();return`${target}${query?`?${query}`:''}`}
 const range=useMemo(()=>rangeFor('12w',clock,timezone,dataset?.workouts[0]?localDate(dataset.workouts[0].start_time,timezone):localDate(clock,timezone)),[clock,timezone,dataset])
 const context=useMemo<MetricContext>(()=>({now:clock,timezone,estimator:settings.estimator,bodyweights:dataset?.bodyweights||[],manualBodyweight:settings.bodyweight,range}),[clock,timezone,settings,dataset,range])
 const metrics=useMemo(()=>dataset?computeMetrics(dataset.workouts,context):null,[dataset,context])
 const active=NAV.find(([url])=>path.startsWith(url))
 return <div className="min-h-screen lg:pl-[220px]">
  <a href="#main" className="skip-link">Skip to content</a>
  <aside className="fixed inset-y-0 left-0 z-30 hidden w-[220px] flex-col border-r border-line bg-canvas lg:flex"><Link href={href('/dashboard')} className="px-6 py-6" aria-label="RepIQ overview"><Logo/></Link><div className="px-6 pb-5"><span className="eyebrow">TRAINING INTELLIGENCE</span></div><nav aria-label="Main navigation" className="space-y-1 px-3">{NAV.map(([url,label,no])=><Link key={url} href={href(url)} aria-current={path.startsWith(url)?'page':undefined} className={`nav-link ${path.startsWith(url)?'nav-active':''}`}><span className="font-mono text-[10px] opacity-50">{no}</span>{label}</Link>)}</nav><div className="mt-auto border-t border-line p-5"><div className="mb-4 flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full border border-accent/30 bg-accent/10 text-xs text-accent">{demo?'D':'H'}</span><div><p className="text-[13px] font-medium">{demo?'Demo athlete':'Hevy connected'}</p><p className="text-xs text-muted">{demo?'Synthetic · 18 months':'Private browser session'}</p></div></div><button onClick={demo?()=>router.push('/'):signOut} className="text-xs text-muted hover:text-ink">{demo?'Exit demo ↗':'Sign out ↗'}</button></div></aside>
  <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur"><div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-8"><Link href={href('/dashboard')} className="lg:hidden"><Logo/></Link><p className="hidden text-sm font-medium lg:block">{active?.[1]||'Training detail'}</p><div className="flex items-center gap-3">{demo?<span className="rounded border border-accent/30 bg-accent/5 px-2 py-1 text-[11px] text-accent">DEMO DATA</span>:<Button variant="ghost" onClick={sync} disabled={syncing}>{syncing?'Syncing…':'Sync Hevy'}</Button>}<Link href="/" className="text-xs text-muted lg:hidden">{demo?'Exit':'Home'}</Link><span className="hidden text-xs text-muted sm:inline">{demo?'Snapshot · 22 Oct 2026':`Synced ${dataset?.syncedAt?.slice(0,10)||'—'}`}</span></div></div><nav aria-label="Mobile navigation" className="flex gap-1 overflow-x-auto px-3 lg:hidden">{NAV.map(([url,label])=><Link key={url} href={href(url)} aria-current={path.startsWith(url)?'page':undefined} className={`whitespace-nowrap border-b-2 px-3 py-3 text-xs ${path.startsWith(url)?'border-accent text-ink':'border-transparent text-muted'}`}>{label}</Link>)}</nav></header>
  <main id="main" className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
   {error&&<div role="alert" className="rounded-lg border border-negative/30 bg-negative/5 p-4 text-sm"><p>{error}</p><Button variant="secondary" className="mt-3" onClick={()=>dataset?sync():location.reload()}>Retry</Button></div>}
   {!dataset||!metrics?<div aria-busy="true" aria-label="Loading training history"><Skeleton className="mb-6 h-10 w-64"/><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1,2,3,4].map(n=><Skeleton key={n} className="h-28"/>)}</div><Skeleton className="mt-6 h-80"/></div>:<AnalysisContext.Provider value={{dataset,metrics,context,demo,settings,setSettings,href,sync,syncing}}>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">YOUR WORK. MADE VISIBLE.</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{active?.[1]||'Session detail'}</h1><p className="mt-2 text-[13px] text-muted">{range.start} — {range.end} <span className="px-1 text-faint">/</span> Last 12 weeks · {timezone}</p></div><details className="settings"><summary>Analysis settings <span aria-hidden="true">↗</span></summary><div className="mt-4 grid gap-4"><label className="label">e1RM formula<select className="input mt-1" value={settings.estimator} onChange={e=>setSettings({...settings,estimator:e.target.value as Estimator})}><option value="epley">Epley</option><option value="brzycki">Brzycki</option><option value="average">Average</option></select></label><label className="label">Bodyweight fallback (kg)<input className="input mt-1" type="number" min="20" max="600" step="0.1" value={settings.bodyweight||''} placeholder="Use dated Hevy measurements" onChange={e=>setSettings({...settings,bodyweight:Number(e.target.value)>0?Number(e.target.value):undefined})}/><span className="mt-1 block text-xs font-normal text-muted">Applies to sessions with no earlier dated measurement. Estimates are labeled.</span></label><label className="label">Training goal<select className="input mt-1" value={settings.goal} onChange={e=>setSettings({...settings,goal:e.target.value as Goal})}><option value="hypertrophy">Hypertrophy</option><option value="strength">Strength</option><option value="general">General fitness</option></select></label></div></details></div>
    {dataset.warnings.length>0&&<details className="text-xs text-caution"><summary className="cursor-pointer">Data quality · {dataset.warnings.length} notes</summary><ul className="mt-2 list-disc pl-5">{dataset.warnings.map(w=><li key={w}>{w}</li>)}</ul></details>}
    {children}
   </AnalysisContext.Provider>}
   <footer className="flex flex-wrap justify-between gap-2 border-t border-line py-5 text-[11px] text-muted"><p>Built from every set. Estimates are guidance, never guarantees.</p><a href="https://github.com/taiebexe/RepIQ" target="_blank" rel="noreferrer" className="hover:text-ink">Source & methodology ↗</a></footer>
  </main>
 </div>
}
