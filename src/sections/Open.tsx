import { Suspense, lazy, useState } from 'react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import type { Finish } from '../content'
import { finishes, openView } from '../content'
import { cx } from '../lib/cx'

const BottleScene = lazy(() => import('../components/BottleScene').then((m) => ({ default: m.BottleScene })))

export function Open() {
  const [finish, setFinish] = useState<Finish>('polished')

  return (
    <section id="open" className="border-t border-line bg-bg py-20 sm:py-24 lg:py-36">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
          <div className="relative order-last h-[420px] sm:h-[520px] lg:order-first">
            <Suspense fallback={null}>
              <BottleScene finish={finish} variant="open" className="absolute inset-x-0 bottom-12 top-0" />
            </Suspense>
            <div className="absolute inset-x-0 bottom-0 flex justify-center">
              <div className="flex items-center gap-1 rounded-full bg-surface p-1">
                {finishes.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFinish(f.id)}
                    aria-pressed={finish === f.id}
                    className={cx(
                      'flex items-center gap-2 rounded-full px-2.5 py-1.5 text-[11px] transition-colors',
                      finish === f.id ? 'bg-bg text-primary' : 'text-muted hover:text-primary',
                    )}
                  >
                    <span className="round h-3 w-3 shrink-0 rounded-full ring-1 ring-line" style={{ background: f.swatch }} />
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Reveal>
              <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{openView.eyebrow}</p>
              <h2 className="mt-4 max-w-[16ch] font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.01em] text-primary">
                {openView.title}
              </h2>
              <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-muted">{openView.description}</p>
            </Reveal>

            <dl className="mt-9 space-y-6">
              {openView.points.map((point, i) => (
                <Reveal key={point.title} delay={0.06 * i}>
                  <div className="border-t border-line pt-5">
                    <dt className="text-[14px] font-medium text-primary">{point.title}</dt>
                    <dd className="mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-muted">{point.description}</dd>
                  </div>
                </Reveal>
              ))}
            </dl>
          </div>
        </div>
      </Container>
    </section>
  )
}