import { useState } from 'react'

import { BottleScene } from '../components/BottleScene'
import { Button } from '../components/Button'
import { Container } from '../components/Container'
import type { Finish } from '../content'
import { finishes, hero } from '../content'
import { cx } from '../lib/cx'

export function Hero() {
  const [finish, setFinish] = useState<Finish>('polished')
  const active = finishes.find((f) => f.id === finish) ?? finishes[0]

  return (
    <section id="bottle" className="relative overflow-hidden bg-bg">
      <Container className="relative min-h-[100svh]">
        <div className="flex min-h-[100svh] flex-col">
          <div className="relative flex-1">
            {/* Warm ambient copper aura behind bottle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 46% 42% at 50% 56%, rgba(229,138,88,0.13) 0%, rgba(229,138,88,0.03) 55%, transparent 78%)',
              }}
            />

            {/* Giant editorial wordmark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-[18%] flex justify-center sm:top-[20%]"
            >
              <span
                className="select-none whitespace-nowrap leading-none tracking-[-0.03em] text-transparent"
                style={{
                  fontFamily: "'Instrument Serif', Georgia, serif",
                  fontSize: 'clamp(5.5rem, 21vw, 19rem)',
                  fontWeight: 400,
                  WebkitTextStroke: '0.5px rgba(168,88,48,0.12)',
                  background:
                    'linear-gradient(180deg, rgba(168,88,48,0.24) 0%, rgba(168,88,48,0.09) 60%, rgba(168,88,48,0.015) 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                Tamra
              </span>
            </div>

            {/* Product render overlapping the wordmark */}
            <div className="relative mx-auto mt-10 h-[60svh] w-full max-w-[520px] sm:mt-14 sm:h-[66svh]">
              <BottleScene finish={finish} className="absolute inset-0" />
              <p className="pointer-events-none absolute bottom-3 right-0 text-[10px] uppercase tracking-[0.22em] text-muted">
                {hero.dragHint}
              </p>
            </div>
          </div>

          <div className="relative z-10 pb-16 sm:pb-20">
            <p className="text-[13px] uppercase tracking-[0.06em] text-muted">{hero.eyebrow}</p>
            <h1 className="mt-3 font-display text-[clamp(2.4rem,6vw,4.6rem)] leading-[0.95] tracking-[-0.02em] text-primary">
              {hero.title[0]} <span className="text-muted">{hero.title[1]}</span>
            </h1>
            <p className="mt-5 max-w-[52ch] text-pretty text-[16px] leading-relaxed text-muted">
              {hero.description}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button href={hero.primary.href} size="lg">
                {hero.primary.label}
              </Button>
              <Button href={hero.secondary.href} variant="secondary" size="lg">
                {hero.secondary.label}
              </Button>
            </div>
            <p className="mt-4 text-[12px] text-muted">{hero.footnote}</p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {finishes.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFinish(f.id)}
                  aria-pressed={finish === f.id}
                  className={cx(
                    'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] transition-colors',
                    finish === f.id ? 'bg-surface text-primary' : 'text-muted hover:text-primary',
                  )}
                >
                  <span className="round h-3 w-3 shrink-0 rounded-full ring-1 ring-line" style={{ background: f.swatch }} />
                  {f.label}
                </button>
              ))}
              <span className="text-[11px] text-muted">{active.note}</span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}