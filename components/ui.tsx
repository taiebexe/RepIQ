'use client'

import { ReactNode, useState } from 'react'

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}

export function Logo({ withWordmark = true, className }: { withWordmark?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <rect x="2" y="12" width="4" height="8" rx="1" fill="#e8642c" opacity="0.45" />
        <rect x="9" y="7" width="4" height="13" rx="1" fill="#e8642c" opacity="0.7" />
        <rect x="16" y="2" width="4" height="18" rx="1" fill="#e8642c" />
      </svg>
      {withWordmark && (
        <span className="text-[15px] font-semibold tracking-tight text-ink">RepIQ</span>
      )}
    </span>
  )
}

export function Card({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn('rounded-lg border border-line bg-surface', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 px-5 pt-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-medium text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn('px-5 pb-5', title || action ? 'pt-4' : 'pt-5', bodyClassName)}>
        {children}
      </div>
    </section>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost'

export function Button({
  variant = 'primary',
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-accent text-canvas hover:bg-accent-hover disabled:bg-raised disabled:text-faint disabled:opacity-100',
    secondary: 'border border-line bg-raised text-ink hover:border-line-strong',
    ghost: 'text-muted hover:bg-raised hover:text-ink',
  }
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
        styles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn('inline-flex rounded-md border border-line bg-canvas p-0.5', className)}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex-1 rounded-[5px] font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
              active ? 'bg-raised text-ink shadow-sm' : 'text-muted hover:text-ink-2',
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export function Empty({ children, height = 200 }: { children: ReactNode; height?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-md border border-dashed border-line text-[13px] text-muted"
      style={{ height }}
    >
      {children}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent',
        className,
      )}
      aria-hidden="true"
    />
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded bg-raised', className)} />
}

/** Defers rendering heavy detail tables until the disclosure is actually opened. */
export function LazyDetails({
  summary,
  className,
  children,
}: {
  summary: ReactNode
  className?: string
  children: () => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <details
      className={cn('mt-3 text-xs text-muted', className)}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="w-fit cursor-pointer rounded py-1 hover:text-ink">
        {summary}
      </summary>
      {open ? children() : null}
    </details>
  )
}

/** Shared tooltip body for Recharts charts. */
export function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter,
}: {
  active?: boolean
  payload?: { value?: number | string; name?: string | number; color?: string; payload?: { fill?: string } }[]
  label?: string | number
  labelFormatter?: (label: string) => string
  valueFormatter?: (value: number, name: string, item: unknown) => string
}) {
  if (!active || !payload || payload.length === 0) return null
  const rows = payload.filter((p) => p.value != null && p.value !== 0)
  return (
    <div className="min-w-[140px] rounded-md border border-line-strong bg-raised px-3 py-2 text-xs shadow-xl shadow-black/40">
      {label != null && label !== '' && (
        <p className="mb-1.5 font-medium text-ink">
          {labelFormatter ? labelFormatter(String(label)) : String(label)}
        </p>
      )}
      <div className="space-y-1">
        {(rows.length ? rows : payload).map((item, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              {payload.length > 1 && (
                <span
                  className="h-2 w-2 rounded-[2px]"
                  style={{ backgroundColor: item.color || item.payload?.fill }}
                />
              )}
              {item.name}
            </span>
            <span className="tnum font-medium text-ink">
              {valueFormatter ? valueFormatter(Number(item.value), String(item.name), item) : item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
