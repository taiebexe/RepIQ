'use client'

import { useState, useRef, useEffect, FormEvent } from 'react'
import { ChatMessage } from '@/lib/types'
import { Button, cn } from './ui'

const SUGGESTIONS = [
  'Which muscle group am I training most?',
  'Am I training too often?',
  'What is my strongest lift?',
  'How has my volume changed recently?',
]

export default function DataChat({
  aiContext,
  biometrics,
}: {
  aiContext: string
  biometrics?: { weightKg: number | null; heightCm: number | null; age: number | null; gender: string | null }
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  async function send(text?: string) {
    const question = (text || input).trim()
    if (!question || loading) return

    const next: ChatMessage[] = [...messages, { role: 'user', content: question }]
    setMessages(next)
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, aiContext, biometrics }),
      })
      const data = await res.json()
      setMessages([...next, { role: 'assistant', content: data.reply || data.error || 'No response.' }])
    } catch {
      setMessages([...next, { role: 'assistant', content: 'Something went wrong. Try again.' }])
    } finally {
      setLoading(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    send()
  }

  return (
    <div className="flex h-[440px] flex-col">
      <div ref={scrollRef} className="-mx-1 flex-1 space-y-3 overflow-y-auto px-1">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-end">
            <p className="mb-2 text-xs text-muted">Try asking</p>
            <div className="space-y-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="block w-full rounded-md border border-line px-3 py-2 text-left text-[13px] text-ink-2 transition-colors hover:border-line-strong hover:bg-raised"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[85%] whitespace-pre-wrap rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed',
                  msg.role === 'user' ? 'bg-raised text-ink' : 'border border-line text-ink-2',
                )}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="flex gap-1 rounded-lg border border-line px-3.5 py-3" aria-label="Thinking">
              {[0, 150, 300].map((d) => (
                <span
                  key={d}
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted"
                  style={{ animationDelay: `${d}ms` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about your training"
          aria-label="Question"
          className="input"
        />
        <Button type="submit" disabled={loading || !input.trim()}>
          Send
        </Button>
      </form>
    </div>
  )
}
