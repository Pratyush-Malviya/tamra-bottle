import { useState } from 'react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import type { Finish } from '../content'
import { buy, finishes } from '../content'
import { cx } from '../lib/cx'

export function Buy() {
  const [finish, setFinish] = useState<Finish>('brushed')
  const [added, setAdded] = useState(false)

  return (
    <section id="buy" className="border-t border-line bg-surface py-20 sm:py-28 lg:py-36">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
          <Reveal>
            <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{buy.eyebrow}</p>
            <h2 className="mt-4 max-w-[18ch] font-display text-[clamp(2rem,4.4vw,3.2rem)] leading-[1.02] tracking-[-0.01em] text-primary">
              {buy.title}
            </h2>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-muted">{buy.description}</p>

            <div className="mt-8 flex items-baseline gap-3">
              <span className="font-display text-[52px] leading-none tracking-[-0.02em] text-primary">
                {buy.currency}
                {buy.price}
              </span>
              <span className="text-[12px] text-muted">{buy.note}</span>
            </div>

            <ul className="mt-8 space-y-2.5 border-t border-line pt-6">
              {buy.includes.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[13.5px] text-muted">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className="mt-0.5 h-4 w-4 shrink-0 text-primary">
                    <path d="M4 10.5 8 14.5 16 5.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="rounded-card bg-bg p-6 sm:p-7">
              <p className="text-[11px] uppercase tracking-[0.2em] text-muted">Finish</p>
              <div className="mt-4 space-y-2">
                {finishes.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFinish(f.id)
                      setAdded(false)
                    }}
                    aria-pressed={finish === f.id}
                    className={cx(
                      'flex w-full items-center gap-4 rounded-control border px-4 py-3 text-left transition-colors',
                      finish === f.id
                        ? 'border-primary bg-surface'
                        : 'border-line bg-bg hover:bg-surface',
                    )}
                  >
                    <span className="round h-8 w-8 shrink-0 rounded-full ring-1 ring-line" style={{ background: f.swatch }} />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-medium text-primary">{f.label}</span>
                      <span className="block truncate text-[12px] text-muted">{f.note}</span>
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAdded(true)}
                className="mt-6 flex h-12 w-full items-center justify-center rounded-control-lg bg-primary text-[15px] font-medium text-primary-text transition-colors hover:bg-black active:scale-[0.99]"
              >
                {buy.cta} — {buy.currency}
                {buy.price}
              </button>
              <p
                aria-live="polite"
                className={cx('mt-3 text-center text-[12px] leading-relaxed', added ? 'text-primary' : 'text-muted')}
              >
                {added ? buy.added : buy.note}
              </p>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  )
}