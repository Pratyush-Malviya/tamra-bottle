import { useEffect, useRef, useState } from 'react'

import { Container } from '../components/Container'
import { ProductScene } from '../components/ProductScene'
import { Reveal } from '../components/Reveal'
import type { Finish } from '../content'
import { finishes, shop } from '../content'
import { useProducts, type StoredProduct } from '../lib/products'
import { cx } from '../lib/cx'
import { Link } from '../lib/router'

// One canvas per card, mounted only when the card comes near the screen.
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
      { rootMargin: '300px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return { ref, near }
}

function ShopCard({ product, finish }: { product: StoredProduct; finish: Finish }) {
  const { ref, near } = useNearViewport<HTMLDivElement>()

  return (
    <Link to={`/shop/${product.slug}`} className="group flex flex-col">
      <div
        ref={ref}
        className="relative h-[340px] overflow-hidden rounded-card bg-surface sm:h-[440px]"
      >
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : near ? (
          <ProductScene product={product} finish={finish} className="absolute inset-0" />
        ) : null}
        <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-bg/85 px-3 py-1 text-[12px] tabular-nums text-primary backdrop-blur-sm">
          ${product.price}
        </span>
        {product.imageUrl ? null : (
          <span className="pointer-events-none absolute bottom-4 left-4 text-[10px] uppercase tracking-[0.22em] text-muted">
            Drag to turn
          </span>
        )}
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[clamp(1.35rem,2vw,1.7rem)] leading-none tracking-[-0.01em] text-primary">
          {product.name}
        </h2>
        <span className="shrink-0 text-[12px] uppercase tracking-[0.18em] text-muted">
          {product.capacityMl} ml
        </span>
      </div>
      <p className="mt-2.5 max-w-[42ch] text-[14px] leading-relaxed text-muted">{product.summary}</p>
      <span className="mt-4 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.18em] text-primary">
        {shop.view}
        <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
      </span>
    </Link>
  )
}

export function Shop() {
  const [finish, setFinish] = useState<Finish>('polished')
  const { products } = useProducts()

  return (
    <section className="bg-bg pb-20 pt-28 sm:pb-28 sm:pt-32">
      <Container>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{shop.eyebrow}</p>
          <h1 className="mt-4 max-w-[18ch] font-display text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[0.96] tracking-[-0.025em] text-primary">
            {shop.title}
          </h1>
          <p className="mt-5 max-w-[54ch] text-[16px] leading-relaxed text-muted">{shop.description}</p>
        </Reveal>

        <div className="mt-9 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] uppercase tracking-[0.2em] text-muted">{shop.finishLabel}</span>
          {finishes.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFinish(f.id)}
              aria-pressed={finish === f.id}
              className={cx(
                'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] transition-colors',
                finish === f.id ? 'bg-surface text-primary' : 'text-muted hover:text-primary',
              )}
            >
              <span className="round h-3 w-3 shrink-0 rounded-full ring-1 ring-line" style={{ background: f.swatch }} />
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product, i) => (
            <Reveal key={product.id} delay={i * 0.07}>
              <ShopCard product={product} finish={finish} />
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}
