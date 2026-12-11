import { useEffect, useRef, useState } from 'react'

import { Container } from '../components/Container'
import { ProductScene } from '../components/ProductScene'
import { Reveal } from '../components/Reveal'
import type { Finish } from '../content'
import { finishes, products, range } from '../content'
import { cx } from '../lib/cx'
import { Link } from '../lib/router'

// Mount a WebGL canvas only when the card is close to the viewport, so the
// hero keeps the first frame to itself.
function useNearViewport<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '250px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return { ref, near }
}

function ProductCard({ index, finish }: { index: number; finish: Finish }) {
  const product = products[index]
  const { ref, near } = useNearViewport<HTMLDivElement>()

  return (
    <article className="flex flex-col rounded-card bg-surface p-5 sm:p-7">
      <div ref={ref} className="relative h-[360px] overflow-hidden rounded-card-sm bg-bg sm:h-[420px]">
        {near ? <ProductScene product={product} finish={finish} className="absolute inset-0" /> : null}
        <p className="pointer-events-none absolute bottom-3 right-4 text-[10px] uppercase tracking-[0.22em] text-muted">
          {range.dragHint}
        </p>
      </div>

      <div className="mt-6 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[18px] font-medium text-primary">{product.name}</h3>
          <p className="mt-1 text-[13px] text-muted">
            {product.capacityMl} ml · {product.cap === 'cork' ? 'Cork seal' : 'Threaded cap'}
          </p>
        </div>
        <span className="font-display text-[24px] leading-none text-primary">${product.price}</span>
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{product.note}</p>
    </article>
  )
}

export function Range() {
  const [finish, setFinish] = useState<Finish>('polished')

  return (
    <section id="range" className="border-t border-line bg-bg py-20 sm:py-28 lg:py-36">
      <Container>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{range.eyebrow}</p>
          <h2 className="mt-4 max-w-[20ch] font-display text-[clamp(2.2rem,4.6vw,3.4rem)] leading-[0.98] tracking-[-0.02em] text-primary">
            {range.title}
          </h2>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted">{range.description}</p>
        </Reveal>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] uppercase tracking-[0.2em] text-muted">{range.finishLabel}</span>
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
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:gap-6">
          {products.map((product, i) => (
            <Reveal key={product.id} delay={i * 0.08}>
              <ProductCard index={i} finish={finish} />
            </Reveal>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-muted">{range.scaleNote}</p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.18em] text-primary transition-colors hover:text-accent"
          >
            {range.allLink}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </Container>
    </section>
  )
}
