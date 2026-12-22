'use client'

import { useState, useEffect, FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button, Logo, SegmentedControl, Spinner } from '@/components/ui'
import { prefetchLive } from '@/lib/client/session'

type LoginTab = 'credentials' | 'api_key'

const GITHUB_URL = 'https://github.com/taiebexe/RepIQ'
const SUPPORT_URL = 'https://paypal.me/TaiebBourbia'

export default function Home() {
  const router = useRouter()
  const [tab, setTab] = useState<LoginTab>('api_key')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const auth = sessionStorage.getItem('hevy_auth')
    if (auth) router.push('/dashboard')
  }, [router])

  async function handleCredentialsLogin() {
    if (!email.trim() || !password.trim()) {
      setError('Enter your email or username and password.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/hevy/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailOrUsername: email.trim(),
          password,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Sign in failed.')
        setLoading(false)
        return
      }

      const authPayload = JSON.stringify({
        type: 'credentials',
        accessToken: data.accessToken,
        expiresAt: data.expiresAt,
        username: data.username,
      })
      sessionStorage.setItem('hevy_auth', authPayload)
      prefetchLive(authPayload)

      setPassword('')
      router.push('/dashboard')
    } catch {
      setError('Could not reach the server. Try again.')
      setLoading(false)
    }
  }

  async function handleApiKeyLogin() {
    if (!apiKey.trim()) {
      setError('Enter your API key.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/hevy/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      })

      const data = await res.json()

      if (data.valid) {
        const authPayload = JSON.stringify({
          type: 'api_key',
          apiKey: apiKey.trim(),
        })
        sessionStorage.setItem('hevy_auth', authPayload)
        prefetchLive(authPayload)
        router.push('/dashboard')
      } else {
        setError(data.error || 'That API key was not accepted.')
        setLoading(false)
      }
    } catch {
      setError('Could not reach the server. Try again.')
      setLoading(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    if (tab === 'credentials') handleCredentialsLogin()
    else handleApiKeyLogin()
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[13px] text-muted transition-colors hover:text-ink"
        >
          GitHub
        </a>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-10 px-6 pb-10 pt-8 sm:pt-16 lg:grid-cols-[1fr_400px] lg:gap-x-20 lg:gap-y-0">
        {/* Intro */}
        <div className="max-w-xl lg:self-end">
          <h1 className="text-[2.5rem] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-5xl">
            See what your training history is telling you.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted">
            RepIQ reads your Hevy workouts and turns them into clear numbers: volume by
            muscle group, estimated one-rep maxes, plateaus, and personal records — across
            every session you&apos;ve logged.
          </p>
          <div className="mt-7"><Link href="/dashboard?demo=1" className="inline-flex items-center gap-4 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-accent-hover">Try with demo data <span aria-hidden="true">↗</span></Link><p className="mt-3 text-xs text-muted">18 months of realistic training. No account needed.</p></div>
        </div>

        {/* Sign in — sits beside the intro on desktop, right after the headline on mobile */}
        <div className="w-full lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div className="rounded-lg border border-line bg-surface p-6 shadow-2xl shadow-black/30">
            <h2 className="text-base font-semibold text-ink">Connect your Hevy account</h2>
            <p className="mt-1 text-[13px] text-muted">
              Use a Hevy Pro API key for the supported integration. Optional account login uses Hevy’s internal web API.
            </p>

            <SegmentedControl
              className="mt-5 flex w-full"
              value={tab}
              onChange={(v) => {
                setTab(v)
                setError('')
              }}
              options={[
                { value: 'credentials', label: 'Hevy login' },
                { value: 'api_key', label: 'API key' },
              ]}
            />

            <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
              {tab === 'credentials' ? (
                <>
                  <div>
                    <label htmlFor="email" className="label">
                      Email or username
                    </label>
                    <input
                      id="email"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="password" className="label">
                      Password
                    </label>
                    <input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label htmlFor="apikey" className="label">
                    API key
                  </label>
                  <input
                    id="apikey"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="input font-mono text-[13px]"
                  />
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    Requires Hevy Pro. Get your key at{' '}
                    <a
                      href="https://hevy.com/settings?developer"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink"
                    >
                      hevy.com/settings?developer
                    </a>
                    . Some charts have less detail with an API key.
                  </p>
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-md border border-negative/30 bg-negative/10 px-3 py-2 text-[13px] text-negative">
                  {error}
                </p>
              )}

              <Button type="submit" disabled={loading} className="w-full py-2.5">
                {loading && <Spinner className="h-3.5 w-3.5" />}
                {loading
                  ? tab === 'credentials'
                    ? 'Signing in to Hevy…'
                    : 'Checking key…'
                  : 'Continue'}
              </Button>
              {loading && tab === 'credentials' && (
                <p className="text-center text-xs text-muted">
                  Completing Hevy sign-in — this usually takes a few seconds.
                </p>
              )}
            </form>

            <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
              Your password passes through RepIQ’s server to Hevy and is never saved or logged. Your key or access token stays in this browser tab until you sign out or close it.
            </p>
          </div>
        </div>

        <div className="max-w-xl lg:self-start">
          <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-3 lg:mt-10">
            <div>
              <dt className="text-sm font-medium text-ink">Full history</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-muted">
                Every workout since your first session, not just the last 30 days.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-ink">Strength trends</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-muted">
                Estimated 1RM per lift, with stalls and declines flagged early.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-ink">Coaching notes</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-muted">
                Optional written suggestions and 8-week targets based on your numbers.
              </dd>
            </div>
          </dl>

          <SamplePreview />
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
        <p>RepIQ is an independent project and is not affiliated with Hevy.</p>
        <div className="flex gap-5">
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink-2">
            Source code
          </a>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink-2">
            Support the project
          </a>
        </div>
      </footer>
    </div>
  )
}

/** Static example of the kind of numbers the dashboard shows. */
function SamplePreview() {
  const points = [92, 92, 94, 93, 96, 97, 97, 99, 100, 99, 102, 104]
  const min = 90
  const max = 106
  const w = 280
  const h = 64
  const path = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w
      const y = h - ((p - min) / (max - min)) * h
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className="mt-10 hidden max-w-md rounded-lg border border-line bg-surface/60 p-5 sm:block" aria-hidden="true">
      <div className="flex items-baseline justify-between">
        <p className="text-[13px] text-muted">Bench Press (Barbell) · est. 1RM</p>
        <p className="text-xs text-faint">Example</p>
      </div>
      <div className="mt-2 flex items-baseline gap-3">
        <p className="text-3xl font-semibold tracking-tight text-ink">104 kg</p>
        <p className="text-[13px] font-medium text-positive">+13% in 12 weeks</p>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-16 w-full" preserveAspectRatio="none">
        <path d={path} fill="none" stroke="#e8642c" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  )
}
