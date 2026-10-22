import { Suspense } from 'react'
import AppShell from '@/components/product/AppShell'
export default function ProductLayout({children}:{children:React.ReactNode}){return <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading RepIQ…</div>}><AppShell>{children}</AppShell></Suspense>}
