import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties } from 'react'

import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { hero, sequence } from '../content'
import { cx } from '../lib/cx'

const loadFilmScene = () => import('../components/FilmScene')
const FilmScene = lazy(() => loadFilmScene().then((m) => ({ default: m.FilmScene })))

/**
 * The page is the timeline: a full-viewport sticky stage holds the 3D film, and
 * every scroll step advances it one rendered frame. Around the render sits a
 * parallax stack — sky, ghost wordmark, orbit rings, horizon rule, motes and
 * foreground bokeh — each plane moving at its own rate, so the stage has depth
 * before the bottle even turns. The scroll position and the pointer both feed
 * the same three CSS variables, damped in one rAF loop.
 */

const STAGE_VARS = { '--p': 0, '--mx': 0, '--my': 0 } as CSSProperties

// A deterministic mote field, so the composition is the same on every visit.
const motes = (() => {
  let seed = 20261208
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  return Array.from({ length: 30 }, () => ({
    x: next() * 100,
    y: next() * 100,
    size: 1.1 + next() * 2.6,
    depth: 0.25 + next() * 0.75,
    opacity: 0.16 + next() * 0.44,
    blur: next() > 0.72 ? 1 : 0,
  }))
})()

const pad = (value: number) => String(value).padStart(3, '0')

export function Sequence() {
  const trackRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [mountScene, setMountScene] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  // The hero is chapter one of the same film; the bottle never cuts away.
  const [inHero, setInHero] = useState(true)

  const gaugeFillRef = useRef<HTMLDivElement>(null)
  const gaugeDotRef = useRef<HTMLDivElement>(null)
  const gaugeTextRef = useRef<HTMLSpanElement>(null)
  const barFillRef = useRef<HTMLDivElement>(null)
  const barDotRef = useRef<HTMLDivElement>(null)
  const mobileFrameRef = useRef<HTMLSpanElement>(null)
  const ringCircleRef = useRef<SVGCircleElement>(null)
  const ringTextRef = useRef<HTMLSpanElement>(null)

  const step = sequence.steps[stepIndex]
  const ring = 2 * Math.PI * 25

  useEffect(() => {
    const preload = () => {
      void loadFilmScene()
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = globalThis.setTimeout(preload, 300)
    return () => globalThis.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const el = trackRef.current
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

  const handleProgress = (progress: number, frame: number) => {
    const pct = (progress * 100).toFixed(3)
    const scale = progress.toFixed(4)
    if (gaugeFillRef.current) gaugeFillRef.current.style.transform = `scaleY(${scale})`
    if (gaugeDotRef.current) gaugeDotRef.current.style.transform = `translate3d(0, ${pct}%, 0)`
    if (barFillRef.current) barFillRef.current.style.transform = `scaleX(${scale})`
    if (barDotRef.current) barDotRef.current.style.transform = `translate3d(${pct}%, 0, 0)`
    if (ringCircleRef.current) ringCircleRef.current.style.strokeDashoffset = String(ring * (1 - progress))

    const padded = pad(frame)
    if (gaugeTextRef.current) gaugeTextRef.current.textContent = padded
    if (ringTextRef.current) ringTextRef.current.textContent = padded
    if (mobileFrameRef.current) mobileFrameRef.current.textContent = `${padded} / ${sequence.frames - 1}`

    const nextStep = sequence.steps.reduce((acc, entry, i) => (frame >= entry.at ? i : acc), 0)
    setStepIndex((prev) => (prev === nextStep ? prev : nextStep))

    const heroNow = progress < 0.12
    setInHero((prev) => (prev === heroNow ? prev : heroNow))
  }

  // One damped loop drives the whole parallax stack. CSS does the transforms,
  // JS only writes three numbers, so scrolling never thrashes the layout.
  useEffect(() => {
    const stage = stageRef.current
    const track = trackRef.current
    if (!stage || !track) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      stage.style.setProperty('--p', '0')
      stage.style.setProperty('--mx', '0')
      stage.style.setProperty('--my', '0')
      return
    }

    let raf = 0
    let pTarget = 0
    let p = 0
    let xTarget = 0
    let yTarget = 0
    let x = 0
    let y = 0

    const write = () => {
      stage.style.setProperty('--p', p.toFixed(4))
      stage.style.setProperty('--mx', x.toFixed(4))
      stage.style.setProperty('--my', y.toFixed(4))
    }

    const loop = () => {
      p += (pTarget - p) * 0.2
      x += (xTarget - x) * 0.075
      y += (yTarget - y) * 0.075
      write()
      const settled =
        Math.abs(pTarget - p) < 0.0005 && Math.abs(xTarget - x) < 0.0006 && Math.abs(yTarget - y) < 0.0006
      raf = settled ? 0 : requestAnimationFrame(loop)
    }

    const start = () => {
      if (!raf) raf = requestAnimationFrame(loop)
    }

    const measure = () => {
      const rect = track.getBoundingClientRect()
      const total = rect.height - window.innerHeight
      pTarget = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0
      start()
    }

    const onPointer = (event: PointerEvent) => {
      xTarget = (event.clientX / window.innerWidth) * 2 - 1
      yTarget = (event.clientY / window.innerHeight) * 2 - 1
      start()
    }

    write()
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('pointermove', onPointer, { passive: true })

    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onPointer)
    }
  }, [])

  return (
    <section id="bottle" className="relative">
      <div ref={trackRef} className="relative h-[560svh] sm:h-[680svh]">
        <div
          ref={stageRef}
          style={STAGE_VARS}
          className="sticky top-0 h-[100svh] w-full overflow-hidden bg-bg"
        >
          {/* depth 1 — the sky. Slowest plane, only the pointer moves it much. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[46%] h-[130vmax] w-[130vmax] rounded-full bg-[radial-gradient(circle,rgba(29,29,31,0.08),rgba(29,29,31,0.03)_36%,transparent_64%)] blur-[44px]"
            style={{
              transform:
                'translate3d(calc(-50% + var(--mx) * -16px), calc(-50% + var(--p) * -46px), 0) scale(calc(1 + var(--p) * 0.16))',
              opacity: 'calc(0.85 - var(--p) * 0.25)',
            }}
          />

          {/* depth 2 — the ghost wordmark, bleeding off both edges. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 flex justify-center"
            style={{ transform: 'translate3d(0, -50%, 0)' }}
          >
            <span
              className="select-none whitespace-nowrap font-display leading-[0.8] text-transparent"
              style={{
                fontSize: 'clamp(7rem, 26vw, 24rem)',
                letterSpacing: '0.015em',
                WebkitTextStroke: '1px rgba(29,29,31,0.12)',
                transform:
                  'translate3d(calc(var(--mx) * -30px), calc(var(--p) * -110px), 0) scale(calc(1 + var(--p) * 0.1))',
                opacity: 'calc(0.95 - var(--p) * 0.5)',
              }}
            >
              Tamra
            </span>
          </div>

          {/* depth 3 — orbit rings, turning as the sequence runs. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 800"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[min(128vh,1180px)] w-[min(128vh,1180px)]"
            style={{
              transform:
                'translate3d(calc(-50% + var(--mx) * -46px), calc(-50% + var(--p) * -58px), 0) rotate(calc(var(--p) * 34deg)) scale(calc(0.92 + var(--p) * 0.22))',
              opacity: 'calc(0.9 - var(--p) * 0.3)',
            }}
          >
            <circle cx="400" cy="400" r="148" fill="none" stroke="rgba(29,29,31,0.14)" strokeWidth="1" />
            <circle
              cx="400"
              cy="400"
              r="252"
              fill="none"
              stroke="rgba(29,29,31,0.10)"
              strokeWidth="1"
              strokeDasharray="1.5 11"
            />
            <circle cx="400" cy="400" r="340" fill="none" stroke="rgba(29,29,31,0.07)" strokeWidth="1" />
            <circle
              cx="400"
              cy="400"
              r="340"
              fill="none"
              stroke="rgba(29,29,31,0.18)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="46 2080"
              transform="rotate(-96 400 400)"
            />
          </svg>

          {/* depth 4 — a studio horizon, so the render sits on something. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[63%] h-px"
            style={{
              background:
                'linear-gradient(to right, transparent, rgba(29,29,31,0.16) 22%, rgba(29,29,31,0.22) 50%, rgba(29,29,31,0.16) 78%, transparent)',
              transform: 'translate3d(calc(var(--mx) * -20px), calc(var(--p) * -34px), 0)',
              opacity: 'calc(0.95 - var(--p) * 0.55)',
            }}
          />

          {/* Edge rails: a technical frame around the render, drifting a touch
              slower than the pointer so the near planes feel nearer. */}
          {(['left-[7%]', 'right-[7%]'] as const).map((side, i) => (
            <div
              key={side}
              aria-hidden="true"
              className={cx('pointer-events-none absolute inset-y-0 hidden w-[9px] sm:block', side)}
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, rgba(29,29,31,0.18) 0 1px, transparent 1px 36px)',
                maskImage: 'linear-gradient(to bottom, transparent, #000 22%, #000 78%, transparent)',
                transform: `translate3d(calc(var(--mx) * ${i === 0 ? -14 : 14}px), calc(var(--p) * -70px), 0)`,
                opacity: 'calc(0.55 + var(--p) * 0.25)',
              }}
            />
          ))}

          {/* depth 5 — the film itself (mounted as the section approaches view). */}
          {mountScene ? (
            <div
              className={cx(
                'absolute inset-0 transition-transform duration-700 ease-out',
                // The camera frames chapter one large and to the right; on a
                // narrow screen the render only lifts, to clear the copy.
                inHero ? '-translate-y-[13%] lg:translate-y-0' : 'translate-y-0',
              )}
            >
              <Suspense fallback={null}>
                <FilmScene trackRef={trackRef} onProgress={handleProgress} className="absolute inset-0 h-full w-full" />
              </Suspense>
            </div>
          ) : null}

          {/* depth 6 — motes, each on its own plane. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {motes.map((mote, i) => (
              <span
                key={i}
                className={cx('absolute rounded-full bg-[#1d1d1f]/20', mote.blur ? 'blur-[1.5px]' : '')}
                style={{
                  left: `${mote.x}%`,
                  top: `${mote.y}%`,
                  width: mote.size,
                  height: mote.size,
                  opacity: mote.opacity,
                  transform: `translate3d(calc(var(--mx) * ${(-34 * mote.depth).toFixed(1)}px), calc(var(--p) * ${(-300 * mote.depth).toFixed(1)}px + var(--my) * ${(-18 * mote.depth).toFixed(1)}px), 0)`,
                }}
              />
            ))}
          </div>

          {/* depth 7 — foreground bokeh, the fastest plane of all. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute -bottom-40 -left-28 h-[46vh] w-[46vh] rounded-full bg-[radial-gradient(circle,rgba(29,29,31,0.12),transparent_70%)] blur-[52px]"
              style={{
                transform: 'translate3d(calc(var(--mx) * 52px), calc(var(--p) * 90px + var(--my) * 26px), 0)',
                opacity: 'calc(0.6 + var(--p) * 0.2)',
              }}
            />
            <div
              className="absolute -right-24 -top-24 h-[38vh] w-[38vh] rounded-full bg-[radial-gradient(circle,rgba(29,29,31,0.08),transparent_70%)] blur-[46px]"
              style={{
                transform: 'translate3d(calc(var(--mx) * -40px), calc(var(--p) * -70px + var(--my) * -22px), 0)',
              }}
            />
          </div>

          {/* A vignette that closes in as the pour completes. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(0,0,0,0.08)_78%,rgba(255,255,255,0.92)_100%)]"
            style={{ opacity: 'calc(0.32 + var(--p) * 0.68)' }}
          />

          {/* Scrims, so the copy and the readout stay legible over the render. */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.92),rgba(255,255,255,0.55)_45%,transparent)] transition-opacity duration-500"
            style={{ opacity: inHero ? 0 : 1 }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[linear-gradient(to_top,rgba(255,255,255,0.96),rgba(255,255,255,0.6)_48%,transparent)] transition-opacity duration-500"
            style={{ opacity: inHero ? 0 : 1 }}
          />

          {/* Side columns. On a wide screen the margins carry the chapter list
              and a vertical frame gauge, so the stage has no empty edges. */}
          <div
            aria-hidden="true"
            className={cx(
              'pointer-events-none absolute left-[max(1.25rem,5.5%)] top-[57%] hidden -translate-y-1/2 transition-opacity duration-500 lg:block',
              inHero ? 'opacity-0' : 'opacity-100',
            )}
            style={{ transform: 'translate3d(calc(var(--mx) * -12px), calc(-50% + var(--p) * -18px), 0)' }}
          >
            <p className="mb-5 text-[9px] uppercase tracking-[0.34em] text-faint/70">Chapters</p>
            <ol className="space-y-[18px]">
              {sequence.steps.map((entry, i) => {
                const active = i === stepIndex
                const passed = stepIndex >= i
                return (
                  <li key={entry.at} className="flex items-center gap-3">
                    <span
                      className={cx(
                        'h-px transition-all duration-500',
                        active ? 'w-10 bg-accent' : passed ? 'w-6 bg-accent/40' : 'w-6 bg-line-strong',
                      )}
                    />
                    <span
                      className={cx(
                        'text-[9.5px] tabular-nums tracking-[0.2em] transition-colors duration-500',
                        active ? 'text-accent' : 'text-faint/60',
                      )}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={cx(
                        'text-[10px] uppercase tracking-[0.2em] transition-colors duration-500',
                        active ? 'text-fg' : 'text-faint/55',
                      )}
                    >
                      {entry.label}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>

          <div
            aria-hidden="true"
            className={cx(
              'pointer-events-none absolute right-[max(1.25rem,5.5%)] top-[max(5rem,7%)] hidden flex-col items-center gap-4 transition-opacity duration-500 lg:flex',
              inHero ? 'opacity-0' : 'opacity-100',
            )}
            style={{ transform: 'translate3d(calc(var(--mx) * 12px), calc(var(--p) * -18px), 0)' }}
          >
            <span
              className="text-[9px] uppercase tracking-[0.32em] text-faint/70"
              style={{ writingMode: 'vertical-rl' }}
            >
              Frame
            </span>
            <div className="relative h-[28svh] w-px bg-line">
              <div
                ref={gaugeFillRef}
                className="absolute inset-0 origin-top bg-accent/70 will-change-transform"
                style={{ transform: 'scaleY(0)' }}
              />
              <div
                ref={gaugeDotRef}
                className="pointer-events-none absolute inset-0 will-change-transform"
                style={{ transform: 'translate3d(0, 0%, 0)' }}
              >
                <span className="absolute -left-[3px] top-0 h-[7px] w-[7px] -translate-y-1/2 rounded-full bg-accent shadow-[0_0_10px_rgba(29,29,31,0.35)]" />
              </div>
            </div>
            <span ref={gaugeTextRef} className="text-[10px] tabular-nums text-fg/70">
              {pad(0)}
            </span>
          </div>

          <div
            className="pointer-events-none absolute inset-0 flex flex-col justify-between transition-opacity duration-500"
            style={{ opacity: inHero ? 0 : 1 }}
          >
            <Container className="flex items-start justify-between gap-6 pt-20 sm:pt-24">
              <div
                className="relative z-10"
                style={{ transform: 'translate3d(calc(var(--mx) * -10px), calc(var(--p) * -22px), 0)' }}
              >
                <p className="text-[11px] uppercase tracking-[0.26em] text-accent">{sequence.eyebrow}</p>
                <h2 className="mt-3 max-w-[13ch] font-display text-[clamp(1.8rem,3.4vw,2.7rem)] leading-[1.04] tracking-[-0.01em]">
                  {sequence.title}
                </h2>
                <p className="mt-4 flex items-center gap-2.5 text-[10.5px] uppercase tracking-[0.22em] text-faint">
                  <span className="h-px w-8 bg-accent/50" />
                  Chapter {String(stepIndex + 1).padStart(2, '0')} / {String(sequence.steps.length).padStart(2, '0')}
                </p>
              </div>
            </Container>

            <Container className="pb-7 sm:pb-9">
              <div className="relative">
                {sequence.steps.map((entry, i) => (
                  <span
                    key={entry.at}
                    className={cx(
                      'absolute bottom-full mb-3 hidden text-[10px] uppercase tracking-[0.18em] transition-colors duration-300 sm:block',
                      i === 0 ? 'translate-x-0' : i === sequence.steps.length - 1 ? '-translate-x-full' : '-translate-x-1/2',
                      stepIndex >= i ? 'text-accent' : 'text-faint',
                    )}
                    style={{ left: `${(entry.at / (sequence.frames - 1)) * 100}%` }}
                  >
                    {entry.label}
                  </span>
                ))}

                <div className="relative h-[3px] w-full rounded-full bg-line">
                  <div
                    ref={barFillRef}
                    className="absolute inset-0 origin-left rounded-full bg-accent will-change-transform"
                    style={{ transform: 'scaleX(0)' }}
                  />
                  <div
                    ref={barDotRef}
                    className="pointer-events-none absolute inset-0 will-change-transform"
                    style={{ transform: 'translate3d(0%, 0, 0)' }}
                  >
                    <div className="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_12px_rgba(29,29,31,0.35)]" />
                  </div>
                  {sequence.steps.slice(1).map((entry) => (
                    <span
                      key={entry.at}
                      className="absolute inset-y-0 w-px bg-bg/80"
                      style={{ left: `${(entry.at / (sequence.frames - 1)) * 100}%` }}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                <div className="max-w-[52ch]">
                  <div className="flex items-baseline gap-3">
                    <span className="text-[10.5px] uppercase tracking-[0.24em] text-accent">{step.label}</span>
                    <span ref={mobileFrameRef} className="text-[11px] tabular-nums text-faint sm:hidden">
                      {pad(0)} / {sequence.frames - 1}
                    </span>
                  </div>
                  <p
                    key={step.at}
                    className="mt-1.5 animate-[step-in_600ms_cubic-bezier(0.16,1,0.3,1)] text-[13px] leading-relaxed text-muted"
                  >
                    {step.description}
                  </p>
                </div>

                <div className="hidden items-center gap-4 sm:flex">
                  <div className="relative h-14 w-14">
                    <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90" aria-hidden="true">
                      <circle cx="28" cy="28" r="25" fill="none" stroke="rgba(29,29,31,0.12)" strokeWidth="1.5" />
                      <circle
                        ref={ringCircleRef}
                        cx="28"
                        cy="28"
                        r="25"
                        fill="none"
                        stroke="var(--color-accent)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeDasharray={ring}
                        strokeDashoffset={ring}
                      />
                    </svg>
                    <span className="absolute inset-0 flex flex-col items-center justify-center">
                      <span ref={ringTextRef} className="text-[13px] leading-none tabular-nums text-fg/85">
                        {pad(0)}
                      </span>
                      <span className="mt-1 text-[8px] leading-none tracking-[0.16em] text-faint">FRAME</span>
                    </span>
                  </div>
                  <p className="max-w-[15ch] text-[11px] leading-relaxed text-faint">{sequence.hint}</p>
                </div>
              </div>
            </Container>
          </div>

          {/* Chapter one: the hero copy, over the same bottle that goes on to
              unseal and pour. Scrolling hands the stage to the chapters. */}
          <div
            className="absolute inset-0 z-20 flex flex-col justify-end transition-opacity duration-500"
            style={{ opacity: inHero ? 1 : 0, pointerEvents: inHero ? 'auto' : 'none' }}
            aria-hidden={!inHero}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] bg-[linear-gradient(to_top,rgba(255,255,255,0.99),rgba(255,255,255,0.94)_40%,rgba(255,255,255,0.45)_72%,transparent)] lg:hidden"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 hidden w-[64%] bg-[linear-gradient(to_right,#fff_30%,rgba(255,255,255,0.94)_52%,rgba(255,255,255,0.35)_78%,transparent)] lg:block"
            />
            <Container className="relative pb-12 sm:pb-16 lg:pb-24">
              <div className="lg:max-w-[48%]">
                <p className="text-[12px] uppercase tracking-[0.06em] text-muted sm:text-[13px]">{hero.eyebrow}</p>
                <h1 className="mt-3 max-w-[16ch] font-display text-[clamp(2.3rem,5.6vw,5rem)] leading-[0.95] tracking-[-0.025em] text-primary">
                  {hero.title[0]} <span className="text-muted">{hero.title[1]}</span>
                </h1>
                <p className="mt-5 max-w-[44ch] text-balance text-[16px] leading-relaxed text-muted sm:text-[17px]">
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
                <p className="mt-3 text-[12.5px] text-muted">{hero.footnote}</p>
              </div>
            </Container>
          </div>
        </div>
      </div>
    </section>
  )
}
