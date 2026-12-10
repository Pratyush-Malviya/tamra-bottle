import { Suspense, lazy, useEffect, useRef, useState } from 'react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { pour } from '../content'

const loadPourScene = () => import('../components/PourScene')
const PourScene = lazy(() => loadPourScene().then((m) => ({ default: m.PourScene })))

export function Pour() {
  const sectionRef = useRef<HTMLElement>(null)
  const [mountScene, setMountScene] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)
  const labelsRef = useRef<(HTMLSpanElement | null)[]>([])

  useEffect(() => {
    const preload = () => {
      void loadPourScene()
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = globalThis.setTimeout(preload, 300)
    return () => globalThis.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const el = sectionRef.current
    if (!el || mountScene) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMountScene(true)
          io.disconnect()
        }
      },
      { rootMargin: '1200px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [mountScene])

  const handleProgress = (p: number) => {
    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${p.toFixed(4)})`
    }
    const activeIdx = p < 0.25 ? 0 : p < 0.55 ? 1 : 2
    labelsRef.current.forEach((node, i) => {
      if (!node) return
      node.dataset.active = i === activeIdx ? 'true' : 'false'
    })
  }

  return (
    <section ref={sectionRef} id="pour" className="border-t border-line bg-surface py-20 sm:py-24 lg:py-36">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1fr] lg:gap-14">
          <div>
            <Reveal>
              <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{pour.eyebrow}</p>
              <h2 className="mt-4 max-w-[17ch] font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.01em] text-primary">
                {pour.title}
              </h2>
              <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-muted">{pour.description}</p>
            </Reveal>

            <dl className="mt-9 space-y-6">
              {pour.points.map((point, i) => (
                <Reveal key={point.title} delay={0.06 * i}>
                  <div className="border-t border-line pt-5">
                    <dt className="text-[14px] font-medium text-primary">{point.title}</dt>
                    <dd className="mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-muted">{point.description}</dd>
                  </div>
                </Reveal>
              ))}
            </dl>
          </div>

          <div className="relative -mr-5 h-[420px] sm:-mr-8 sm:h-[520px] lg:mr-[min(0px,calc((1400px-100vw)/2))] lg:h-[600px]">
            {mountScene ? (
              <Suspense fallback={null}>
                <PourScene className="absolute inset-0" onProgress={handleProgress} />
              </Suspense>
            ) : null}
            <div className="pointer-events-none absolute inset-x-6 -bottom-2 flex flex-col items-center gap-2 sm:inset-x-12">
              <div className="flex w-full max-w-[260px] items-center justify-between text-[10px] uppercase tracking-[0.2em]">
                {(['Tilt', 'Pour', 'Fill'] as const).map((label, i) => (
                  <span
                    key={label}
                    ref={(el) => {
                      labelsRef.current[i] = el
                    }}
                    data-active={i === 0 ? 'true' : 'false'}
                    className="text-muted/60 transition-colors duration-300 data-[active=true]:text-primary"
                  >
                    {label}
                  </span>
                ))}
              </div>
              <div className="relative h-px w-full max-w-[260px] overflow-hidden bg-line">
                <div
                  ref={barRef}
                  className="absolute inset-0 origin-left bg-primary/70 will-change-transform"
                  style={{ transform: 'scaleX(0)' }}
                />
              </div>
              <p className="text-center text-[11px] leading-relaxed text-muted">{pour.caption}</p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}