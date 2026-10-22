'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DashboardData, AIInsight, AuthSession } from '@/lib/types'
import { formatNumber, formatVolume } from '@/lib/format'
import { Button, Card, Logo } from '@/components/ui'
import LoadingOverlay from '@/components/LoadingOverlay'
import StatCard from '@/components/StatCard'
import InsightCard, { InsightSkeleton } from '@/components/InsightCard'
import ProgressChart from '@/components/ProgressChart'
import VolumeChart from '@/components/VolumeChart'
import FrequencyGrid from '@/components/FrequencyGrid'
import PlateauSection from '@/components/PlateauSection'
import MuscleDistribution from '@/components/MuscleDistribution'
import DurationTrend from '@/components/DurationTrend'
import VolumeTrend from '@/components/VolumeTrend'
import RepRangeChart from '@/components/RepRangeChart'
import TimeOfDay from '@/components/TimeOfDay'
import ExerciseRanking from '@/components/ExerciseRanking'
import PRTimeline from '@/components/PRTimeline'
import GoalGenerator from '@/components/GoalGenerator'
import DataChat from '@/components/DataChat'
import NutritionHints from '@/components/NutritionHints'
import Sidebar, { Tab } from '@/components/Sidebar'
import TopBar from '@/components/TopBar'

const SUPPORT_URL = 'https://paypal.me/TaiebBourbia'
const GITHUB_URL = 'https://github.com/taiebexe/RepIQ'

export default function Dashboard() {
  const router = useRouter()
  const [data, setData] = useState<DashboardData | null>(null)
  const [insights, setInsights] = useState<AIInsight[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authType, setAuthType] = useState<string>('')
  const [username, setUsername] = useState<string>('')
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')

  useEffect(() => {
    const authStr = sessionStorage.getItem('hevy_auth')
    if (!authStr) {
      router.push('/')
      return
    }

    const auth: AuthSession = JSON.parse(authStr)
    setAuthType(auth.type)
    setUsername(auth.username || 'Athlete')

    const body =
      auth.type === 'credentials'
        ? { authType: 'credentials', accessToken: auth.accessToken, username: auth.username }
        : { authType: 'api_key', apiKey: auth.apiKey }

    fetch('/api/hevy/workouts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('We couldn’t load your workouts from Hevy.')
        return res.json()
      })
      .then((dashData: DashboardData) => {
        setData(dashData)
        setLoading(false)

        fetch('/api/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            aiContext: dashData.aiContext,
            plateaus: dashData.plateaus,
          }),
        })
          .then((res) => res.json())
          .then((d) => setInsights(d.insights || []))
          .catch(() => setInsights([]))
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [router])

  function changeTab(tab: Tab) {
    setActiveTab(tab)
    window.scrollTo({ top: 0 })
  }

  function handleSignOut() {
    sessionStorage.removeItem('hevy_auth')
    router.push('/')
  }

  if (loading) return <LoadingOverlay message="Loading your workouts" />

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6">
        <Logo className="mb-8" />
        <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6 text-center">
          <p className="text-sm font-medium text-ink">Something went wrong</p>
          <p className="mt-1.5 text-[13px] text-muted">
            {error} Your session may have expired — sign in again to retry.
          </p>
          <Button onClick={handleSignOut} variant="secondary" className="mt-5 w-full">
            Back to sign in
          </Button>
        </div>
      </div>
    )
  }

  if (!data) return null

  const liftCount = Object.keys(data.topLifts).length
  const { summary } = data

  return (
    <div className="min-h-screen lg:pl-[232px]">
      <Sidebar
        activeTab={activeTab}
        onTabChange={changeTab}
        username={username}
        authType={authType}
        onSignOut={handleSignOut}
      />

      <TopBar activeTab={activeTab} onTabChange={changeTab} onSignOut={handleSignOut} />

      <main className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === 'dashboard' && (
          <>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
              <StatCard label="Workouts" value={formatNumber(summary.totalWorkouts)} sub="All time" />
              <StatCard label="Total volume" value={formatVolume(summary.totalVolumeKg)} sub="Weight × reps" />
              <StatCard label="Working sets" value={formatNumber(summary.totalSets)} sub="Excludes warm-ups" />
              <StatCard
                label="Current streak"
                value={`${summary.trainingStreakWeeks} wk`}
                sub="Consecutive weeks"
              />
              <StatCard label="Session length" value={`${summary.avgSessionDurationMin} min`} sub="Average" />
              <StatCard label="Frequency" value={`${summary.avgSessionsPerWeek}×`} sub="Sessions/week · last 12 weeks" />
            </div>

            <Card title="Training days" description="Last 12 months">
              <FrequencyGrid data={data.frequency} />
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card title="Lift progression" description="Estimated one-rep max per session">
                <ProgressChart topLifts={data.topLifts} />
              </Card>
              <Card title="Weekly totals" description="Last 12 weeks">
                <VolumeTrend data={data.weeklyVolumeTrend} />
              </Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
              <Card title="Muscle split" description="Share of working sets, all time">
                <MuscleDistribution data={data.muscleDistribution} />
              </Card>
              <Card title="Sets per muscle group" description="Last 8 weeks">
                <VolumeChart data={data.weeklyVolume} />
              </Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <Card title="Session length" description="Minutes per workout">
                <DurationTrend data={data.sessionDurations} />
              </Card>
              <Card title="Rep ranges" description="Share of working sets">
                <RepRangeChart data={data.repRanges} />
              </Card>
              <Card title="Start time" description="When your workouts begin">
                <TimeOfDay data={data.timeOfDay} />
              </Card>
            </div>
          </>
        )}

        {activeTab === 'exercises' && (
          <>
            <Card
              title="Most trained exercises"
              description={`Top ${data.exerciseRanking.length} by number of sessions`}
              bodyClassName="px-0 pb-1"
            >
              <ExerciseRanking data={data.exerciseRanking} />
            </Card>

            <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
              <Card
                title="Lift progression"
                description={
                  liftCount > 0
                    ? `Estimated one-rep max · ${liftCount} lifts tracked`
                    : 'Estimated one-rep max per session'
                }
              >
                <ProgressChart topLifts={data.topLifts} />
              </Card>
              <Card title="Rep ranges" description="Share of working sets">
                <RepRangeChart data={data.repRanges} />
              </Card>
            </div>
          </>
        )}

        {activeTab === 'records' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Personal records" description="Most recent first">
              <PRTimeline data={data.recentPRs || []} />
            </Card>
            <Card
              title="Strength signals"
              description="Main lifts that have stalled or dropped recently"
              bodyClassName="px-0 pb-1"
            >
              <PlateauSection plateaus={data.plateaus} />
            </Card>
          </div>
        )}

        {activeTab === 'ai-coach' && (
          <>
            <section>
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 className="text-sm font-medium text-ink">Coaching notes</h2>
                <p className="text-xs text-muted">Written by AI from your training data</p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {insights === null ? (
                  <>
                    <InsightSkeleton />
                    <InsightSkeleton />
                    <InsightSkeleton />
                  </>
                ) : insights.length > 0 ? (
                  insights.map((insight, i) => <InsightCard key={i} insight={insight} />)
                ) : (
                  <p className="rounded-lg border border-dashed border-line p-6 text-center text-[13px] text-muted md:col-span-3">
                    Coaching notes aren&apos;t available right now. If you&apos;re running RepIQ
                    yourself, add an AI provider key to <code className="text-ink-2">.env.local</code>.
                  </p>
                )}
              </div>
            </section>

            <div className="grid items-start gap-5 lg:grid-cols-2">
              <Card title="Ask about your training" description="Answers use your full workout history">
                <DataChat aiContext={data.aiContext} biometrics={data.biometrics} />
              </Card>
              <div className="space-y-5">
                <Card title="8-week targets" description="Realistic goals based on your recent progress">
                  <GoalGenerator
                    aiContext={data.aiContext}
                    topLifts={data.topLifts}
                    biometrics={data.biometrics}
                  />
                </Card>
                <Card title="Nutrition" description="Calorie, protein and recovery guidance">
                  <NutritionHints
                    aiContext={data.aiContext}
                    biometrics={data.biometrics}
                    summary={data.summary}
                  />
                </Card>
              </div>
            </div>
          </>
        )}

        <footer className="flex flex-col gap-2 border-t border-line pt-5 text-xs text-faint sm:flex-row sm:justify-between">
          <p>Not affiliated with Hevy. Estimated 1RM uses the Epley formula.</p>
          <div className="flex gap-5">
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink-2">
              Source code
            </a>
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink-2">
              Support the project
            </a>
          </div>
        </footer>
      </main>
    </div>
  )
}
