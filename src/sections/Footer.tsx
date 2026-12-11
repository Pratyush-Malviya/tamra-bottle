import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { brand, footer, finishes, launchList } from '../content'
import { cx } from '../lib/cx'
import { Link } from '../lib/router'

type Summary = { total: number; latest: string | null }

const finishLabel = (id: unknown) => finishes.find((f) => f.id === id)?.label ?? null

export function Footer() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [note, setNote] = useState<{ text: string; tone: 'error' | 'ok' } | null>(null)

  useEffect(() => {
    let live = true
    fetch('/api/subscribe')
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: unknown) => {
        if (!live) return
        const payload = data as { total?: unknown; recent?: { finish?: unknown }[] }
        setSummary({
          total: typeof payload.total === 'number' ? payload.total : 0,
          latest: finishLabel(payload.recent?.[0]?.finish),
        })
      })
      .catch(() => live && setNote({ text: launchList.error, tone: 'error' }))
    return () => {
      live = false
    }
  }, [])

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setNote({ text: launchList.invalid, tone: 'error' })
      return
    }

    setBusy(true)
    setNote(null)
    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: address }),
      })
      const data = (await response.json().catch(() => ({}))) as { created?: boolean; total?: number; error?: string }
      if (!response.ok) {
        setNote({ text: data.error ?? launchList.error, tone: 'error' })
        return
      }
      const total = typeof data.total === 'number' ? data.total : summary?.total ?? 0
      setSummary({ total, latest: summary?.latest ?? null })
      setEmail('')
      setNote({ text: data.created === false ? launchList.already : launchList.done, tone: 'ok' })
    } catch {
      setNote({ text: launchList.error, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const status =
    note?.text ??
    (summary
      ? summary.total === 0
        ? launchList.empty
        : [launchList.waiting(summary.total), summary.latest ? launchList.latest(summary.latest) : null]
            .filter(Boolean)
            .join(' · ')
      : null)

  return (
    <footer className="border-t border-line bg-surface py-14">
      <Container>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-display text-[22px] leading-none text-primary">{brand.full}</p>
            <p className="mt-3 max-w-[34ch] text-[13px] leading-relaxed text-muted">{footer.blurb}</p>
          </div>
          {footer.columns.map((col) => (
            <div key={col.title}>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-[13px] text-muted transition-colors hover:text-primary">
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-6 border-t border-line pt-8 sm:grid-cols-[1.4fr_1fr] sm:items-start">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted">{launchList.title}</p>
            <p className="mt-3 max-w-[42ch] text-[13px] leading-relaxed text-muted">{launchList.description}</p>
          </div>
          <form onSubmit={join} className="flex flex-col gap-2">
            <label className="sr-only" htmlFor="launch-list-email">
              {launchList.label}
            </label>
            <div className="flex gap-2">
              <input
                id="launch-list-email"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={launchList.placeholder}
                className="h-11 min-w-0 flex-1 rounded-control border border-line bg-bg px-4 text-[14px] text-primary placeholder:text-muted focus:border-primary focus:outline-none"
              />
              <Button type="submit" size="md" disabled={busy}>
                {busy ? launchList.saving : launchList.cta}
              </Button>
            </div>
            <p
              aria-live="polite"
              className={cx('min-h-[1.2em] text-[12px] leading-relaxed', note?.tone === 'error' ? 'text-red-600' : 'text-muted')}
            >
              {status}
            </p>
          </form>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[12px] text-muted">
          <p>{footer.legal}</p>
          <Link to="/admin" className="transition-colors hover:text-primary">
            {footer.admin}
          </Link>
        </div>
      </Container>
    </footer>
  )
}