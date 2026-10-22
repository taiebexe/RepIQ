import type { ReactNode } from 'react'
export interface Column<T>{label:string;render:(row:T)=>ReactNode;numeric?:boolean}
export default function Table<T>({caption,columns,rows}:{caption:string;columns:Column<T>[];rows:T[]}){
  return <div className="overflow-x-auto"><table className="data-table"><caption className="sr-only">{caption}</caption><thead><tr>{columns.map(c=><th key={c.label} scope="col" className={c.numeric?'text-right':''}>{c.label}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{columns.map(c=><td key={c.label} className={c.numeric?'text-right tnum':''}>{c.render(r)}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="py-8 text-center text-sm text-muted">No data in this period.</p>}</div>
}
