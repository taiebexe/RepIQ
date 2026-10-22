'use client'

import { Logo, cn } from './ui'

export type Tab = 'dashboard' | 'ai-coach' | 'exercises' | 'records'

const iconProps = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const TABS: { id: Tab; label: string; description: string; icon: JSX.Element }[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    description: 'Training summary across your full Hevy history',
    icon: (
      <svg {...iconProps}>
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </svg>
    ),
  },
  {
    id: 'exercises',
    label: 'Exercises',
    description: 'Your most-trained lifts and how they are progressing',
    icon: (
      <svg {...iconProps}>
        <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" />
      </svg>
    ),
  },
  {
    id: 'records',
    label: 'Records',
    description: 'Personal records and lifts that need attention',
    icon: (
      <svg {...iconProps}>
        <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
        <path d="M17 6h3v1a3 3 0 0 1-3 3M7 6H4v1a3 3 0 0 0 3 3" />
      </svg>
    ),
  },
  {
    id: 'ai-coach',
    label: 'Coach',
    description: 'Suggestions, targets and answers based on your numbers',
    icon: (
      <svg {...iconProps}>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
    ),
  },
]

function initialsFor(name: string) {
  return (
    name
      .split(/[\s._-]/)
      .map((w) => w[0]?.toUpperCase() || '')
      .slice(0, 2)
      .join('') || 'U'
  )
}

export default function Sidebar({
  activeTab,
  onTabChange,
  username,
  authType,
  onSignOut,
}: {
  activeTab: Tab
  onTabChange: (tab: Tab) => void
  username: string
  authType: string
  onSignOut: () => void
}) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-line bg-canvas lg:flex">
      <div className="flex h-14 items-center px-5">
        <Logo />
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-3" aria-label="Main">
        {TABS.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] font-medium transition-colors',
                active ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink-2',
              )}
            >
              <span className={active ? 'text-accent' : 'text-faint'}>{tab.icon}</span>
              {tab.label}
            </button>
          )
        })}
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised text-[11px] font-semibold text-ink-2 ring-1 ring-line-strong">
            {initialsFor(username)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">{username}</p>
            <p className="text-2xs text-muted">
              {authType === 'api_key' ? 'Connected with API key' : 'Hevy account'}
            </p>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-[13px] text-muted transition-colors hover:bg-raised hover:text-ink"
        >
          Sign out
        </button>
      </div>
    </aside>
  )
}
