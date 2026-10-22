'use client'
// Original anatomical schematic constructed for RepIQ from simple bilateral Bézier paths.
// Coordinates and silhouettes are authored here; no third-party illustration or tracing is used.
interface Region {muscle:string;d:string;mirror?:boolean}
const FRONT:Region[]=[
 {muscle:'chest',d:'M108 94 Q93 79 78 91 L73 113 Q91 127 108 114 Z',mirror:true},
 {muscle:'shoulders',d:'M77 85 Q61 83 54 105 L62 122 L76 108 Z',mirror:true},
 {muscle:'biceps',d:'M57 116 Q47 130 47 155 L58 164 L69 128 Z',mirror:true},
 {muscle:'forearms',d:'M47 162 L57 169 L47 204 L37 210 L37 198 Z',mirror:true},
 {muscle:'abdominals',d:'M90 129 L107 124 L108 151 L89 150 Z M89 154 L108 155 L108 177 L88 178 Z M89 182 L108 181 L108 207 L96 203 Z',mirror:true},
 {muscle:'quadriceps',d:'M86 220 L106 229 L103 278 L97 299 L81 292 L78 255 Z',mirror:true},
 {muscle:'calves',d:'M82 314 L98 315 L97 352 L91 390 L81 389 L76 345 Z',mirror:true},
]
const BACK:Region[]=[
 {muscle:'upper_back',d:'M108 72 L83 88 L75 110 L107 124 Z',mirror:true},
 {muscle:'shoulders',d:'M77 85 Q61 83 54 105 L62 122 L76 108 Z',mirror:true},
 {muscle:'triceps',d:'M57 116 Q47 130 47 155 L58 164 L69 128 Z',mirror:true},
 {muscle:'forearms',d:'M47 162 L57 169 L47 204 L37 210 L37 198 Z',mirror:true},
 {muscle:'lats',d:'M76 116 L107 129 L107 169 L90 186 L82 155 Z',mirror:true},
 {muscle:'lower_back',d:'M107 172 L91 190 L91 209 L107 217 Z',mirror:true},
 {muscle:'glutes',d:'M88 214 Q77 224 82 243 Q99 248 108 230 L108 219 Z',mirror:true},
 {muscle:'hamstrings',d:'M82 249 L105 246 L102 280 L96 304 L81 300 L77 273 Z',mirror:true},
 {muscle:'calves',d:'M81 315 Q72 331 79 354 L84 389 L93 389 L98 350 L98 315 Z',mirror:true},
]
const silhouette='M82 78 Q110 66 138 78 L151 108 L138 161 L133 211 L143 250 L143 292 L135 331 L137 392 L124 396 L116 334 L110 282 L104 334 L96 396 L83 392 L85 331 L77 292 L77 250 L87 211 L82 161 L69 108 Z'
export function bodyColor(weekly:number|null){return weekly==null?'#30302c':weekly<=0?'#30302c':weekly<5?'#6e4731':weekly<10?'#b25d32':weekly<=20?'#ed985b':'#ffd0a0'}
export default function BodyMap({rows,selected,onSelect}:{rows:{muscle:string;weekly:number|null}[];selected:string;onSelect:(muscle:string)=>void}){
 const value=(muscle:string)=>rows.find(r=>r.muscle===muscle)?.weekly??null
 return <svg viewBox="0 0 440 440" className="mx-auto w-full max-w-[440px]" role="group" aria-label="Original front and back muscle map. Select a muscle to see weekly sets.">
  <title>Weekly estimated hard sets by muscle</title>
  {[{label:'Front',x:0,regions:FRONT},{label:'Back',x:220,regions:BACK}].map(({label,x,regions})=><g key={label} transform={`translate(${x},0)`}>
   <text x="110" y="18" textAnchor="middle" fill="#aaa99f" fontSize="11">{label.toUpperCase()}</text><ellipse cx="110" cy="48" rx="16" ry="19" fill="#292927"/><path d="M101 66 L119 66 L122 80 L98 80 Z" fill="#292927"/><path d={silhouette} fill="#242422" stroke="#48483f" strokeWidth="1"/>
   <path d="M63 102 Q48 112 43 158 L33 200 L35 222 L44 224 L60 180 L75 127 Z M157 102 Q172 112 177 158 L187 200 L185 222 L176 224 L160 180 L145 127 Z" fill="#242422" stroke="#48483f"/>
   {regions.flatMap((r,i)=>(r.mirror?[false,true]:[false]).map(flip=><path key={`${i}-${flip}`} d={r.d} transform={flip?'translate(220,0) scale(-1,1)':undefined} fill={bodyColor(value(r.muscle))} stroke={selected===r.muscle?'#f0efec':'#0c0c0b'} strokeWidth={selected===r.muscle?2:1.5} tabIndex={0} role="button" aria-pressed={selected===r.muscle} aria-label={`${label} ${r.muscle.replaceAll('_',' ')}: ${value(r.muscle)?.toFixed(1)??'unavailable'} sets per week`} className="cursor-pointer outline-none focus:stroke-white" onClick={()=>onSelect(r.muscle)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(r.muscle)}}}><title>{r.muscle.replaceAll('_',' ')} · {value(r.muscle)?.toFixed(1)??'unknown'} sets/week</title></path>)))}
   <path d="M83 394 L97 394 L100 404 L76 405 Z M123 394 L137 394 L144 405 L120 404 Z" fill="#363630"/>
  </g>)}
 </svg>
}
