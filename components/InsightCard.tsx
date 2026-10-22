'use client'

import { AIInsight } from '@/lib/types'
import { Skeleton } from './ui'

const LABELS: Record<AIInsight['type'], string> = {
  plateau: 'Plateau',
  volume: 'Volume',
  frequency: 'Frequency',
  recovery: 'Recovery',
  progress: 'Progress',
}

export default function InsightCard({ insight }: { insight: AIInsight }) {
  return (
    <article className="rounded-lg border border-line bg-surface p-5">
      <p className="text-xs font-medium text-accent">{LABELS[insight.type] || 'Note'}</p>
      <h3 className="mt-2 text-sm font-semibold leading-snug text-ink">{insight.title}</h3>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{insight.body}</p>
    </article>
  )
}

export function InsightSkeleton() {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <Skeleton className="h-3 w-14" />
      <Skeleton className="mt-3 h-4 w-3/4" />
      <Skeleton className="mt-3 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-5/6" />
    </div>
  )
}
