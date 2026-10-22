'use client'

import { Logo, Spinner } from './ui'

export default function LoadingOverlay({ message }: { message: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas px-6">
      <Logo className="mb-8" />
      <div className="flex items-center gap-2.5 text-[13px] text-ink-2">
        <Spinner className="h-3.5 w-3.5 text-accent" />
        {message}
      </div>
      <p className="mt-2 text-xs text-faint">Long histories can take up to a minute.</p>
    </div>
  )
}
