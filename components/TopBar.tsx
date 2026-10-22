'use client'

import { Logo, cn } from './ui'
import { TABS, Tab } from './Sidebar'

export default function TopBar({
  activeTab,
  onTabChange,
  onSignOut,
}: {
  activeTab: Tab
  onTabChange: (tab: Tab) => void
  onSignOut: () => void
}) {
  const current = TABS.find((t) => t.id === activeTab) ?? TABS[0]

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur-md">
      {/* Mobile: brand + sign out */}
      <div className="flex h-14 items-center justify-between px-4 lg:hidden">
        <Logo />
        <button
          onClick={onSignOut}
          className="rounded-md px-2.5 py-1.5 text-[13px] text-muted hover:bg-raised hover:text-ink"
        >
          Sign out
        </button>
      </div>

      {/* Mobile: tab row */}
      <nav className="-mb-px flex gap-1 overflow-x-auto px-3 lg:hidden" aria-label="Main">
        {TABS.map((tab) => {
          const active = tab.id === activeTab
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'whitespace-nowrap border-b-2 px-2.5 pb-2.5 pt-1 text-[13px] font-medium transition-colors',
                active ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink-2',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      {/* Desktop: page title */}
      <div className="mx-auto hidden h-14 max-w-[1280px] items-center px-8 lg:flex">
        <h1 className="text-[15px] font-semibold text-ink">{current.label}</h1>
        <span className="mx-3 h-4 w-px bg-line" />
        <p className="text-[13px] text-muted">{current.description}</p>
      </div>
    </header>
  )
}
