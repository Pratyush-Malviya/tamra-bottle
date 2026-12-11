import { useEffect, useState } from 'react'

import { Container } from '../components/Container'
import { ProductScene } from '../components/ProductScene'
import type { Finish } from '../content'
import { finishes, productCare, shop } from '../content'
import { fetchProduct, useProducts, type StoredProduct } from '../lib/products'
import { cx } from '../lib/cx'
import { Link } from '../lib/router'

function FinishPicker({ productFinishes, finish, onChange }: { productFinishes: Finish[]; finish: Finish; onChange: (next: Finish) => void }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{shop.detail.finishLabel}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {finishes
          .filter((f) => productFinishes.includes(f.id))
          .map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChange(f.id)}
              aria-pressed={finish === f.id}
              className={cx(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] transition-colors',
                finish === f.id ? 'border-primary bg-surface text-primary' : 'border-line bg-bg text-muted hover:text-primary',
              )}
            >
              <span className="round h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-line" style={{ background: f.swatch }} />
              {f.label}
            </button>
          ))}
      </div>
      <p className="mt-2.5 text-[12.5px] text-muted">{finishes.find((f) => f.id === finish)?.note}</p>
    </div>
  )
}

export function ProductPage({ slug }: { slug: string }) {
  const [product, setProduct] = useState<StoredProduct | null>(null)
  const [loading, setLoading] = useState(true)
  const [finish, setFinish] = useState<Finish>('polished')
  const [added, setAdded] = useState(false)
  const { products: allProducts } = useProducts()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchProduct(slug)
      .then((p) => {
        if (cancelled) return
        setProduct(p)
        setFinish(p?.finishes[0] ?? 'polished')
        setAdded(false)
      })
      .catch(() => {
        if (cancelled) return
        setProduct(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  if (loading) {
    return (
      <section className="bg-bg pb-24 pt-32">
        <Container>
          <p className="text-[14px] text-muted">Loading…</p>
        </Container>
      </section>
    )
  }

  if (!product) {
    return (
      <section className="bg-bg pb-24 pt-32">
        <Container>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{shop.eyebrow}</p>
          <h1 className="mt-4 max-w-[18ch] font-display text-[clamp(2.2rem,4.6vw,3.6rem)] leading-[0.98] tracking-[-0.02em] text-primary">
            {shop.detail.missingTitle}
          </h1>
          <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-muted">{shop.detail.missingBody}</p>
          <Link
            to="/shop"
            className="mt-7 inline-flex h-11 items-center rounded-control bg-accent px-5 text-[14px] font-medium text-bg"
          >
            {shop.detail.missingCta}
          </Link>
        </Container>
      </section>
    )
  }

  const others = allProducts.filter((entry) => entry.id !== product.id)

  return (
    <>
      <section className="bg-bg pb-14 pt-24 sm:pt-28">
        <Container>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.18em] text-muted transition-colors hover:text-primary"
          >
            <span aria-hidden="true">←</span>
            {shop.back}
          </Link>

          <div className="mt-7 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div>
              <div className="relative h-[52svh] min-h-[360px] overflow-hidden rounded-card bg-surface sm:h-[64svh] sm:max-h-[680px]">
                <ProductScene product={product} finish={finish} className="absolute inset-0" />
                <span className="pointer-events-none absolute bottom-4 left-5 text-[10px] uppercase tracking-[0.22em] text-muted">
                  Drag to turn
                </span>
              </div>
              <div className="mt-5">
                <FinishPicker productFinishes={product.finishes} finish={finish} onChange={setFinish} />
              </div>
              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="mt-6 w-full rounded-card object-cover"
                />
              ) : null}
            </div>

            <div className="lg:pt-2">
              <p className="text-[11px] uppercase tracking-[0.24em] text-muted">
                {product.capacityMl} ml · {product.cap === 'cork' ? 'Cork seal' : 'Threaded cap'}
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.2rem,4.4vw,3.6rem)] leading-[0.96] tracking-[-0.025em] text-primary">
                {product.name}
              </h1>
              <p className="mt-5 max-w-[46ch] text-[16px] leading-relaxed text-muted">{product.story}</p>

              <div className="mt-7 flex items-baseline gap-3 border-t border-line pt-6">
                <span className="font-display text-[42px] leading-none tracking-[-0.02em] text-primary">${product.price}</span>
                <span className="text-[12.5px] text-muted">{shop.detail.ships}</span>
              </div>

              <button
                type="button"
                onClick={() => setAdded(true)}
                className="mt-6 flex h-13 w-full items-center justify-center rounded-control-lg bg-accent text-[15px] font-medium text-bg transition-colors hover:bg-black active:scale-[0.99] sm:max-w-[340px]"
              >
                {shop.detail.addToBag} — ${product.price}
              </button>
              <p aria-live="polite" className={cx('mt-3 text-[12.5px]', added ? 'text-primary' : 'text-muted')}>
                {added ? shop.detail.added : shop.detail.ships}
              </p>

              <div className="mt-9">
                <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{shop.detail.highlightsLabel}</p>
                <ul className="mt-3 space-y-2.5">
                  {product.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[14px] text-muted">
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className="mt-0.5 h-4 w-4 shrink-0 text-primary">
                        <path d="M4 10.5 8 14.5 16 5.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-9 grid gap-8 border-t border-line pt-6 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{shop.detail.specsLabel}</p>
                  <dl className="mt-3 space-y-2">
                    {product.specs.map((spec) => (
                      <div key={spec.label} className="flex items-baseline justify-between gap-4 text-[13px]">
                        <dt className="text-muted">{spec.label}</dt>
                        <dd className="text-right text-primary">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{shop.detail.careLabel}</p>
                  <ul className="mt-3 space-y-2">
                    {productCare.map((line) => (
                      <li key={line} className="text-[13px] leading-relaxed text-muted">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-line bg-bg py-16 sm:py-20">
        <Container>
          <h2 className="font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-none tracking-[-0.02em] text-primary">
            {shop.detail.related}
          </h2>
          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            {others.map((other) => (
              <Link
                key={other.id}
                to={`/shop/${other.slug}`}
                className="group flex items-center justify-between gap-6 rounded-card bg-surface p-6 transition-colors hover:bg-surface-2 sm:p-7"
              >
                <div>
                  <p className="font-display text-[22px] leading-none text-primary">{other.name}</p>
                  <p className="mt-2 text-[13px] text-muted">
                    {other.capacityMl} ml · ${other.price}
                  </p>
                </div>
                <span className="text-[13px] text-muted transition-transform duration-300 group-hover:translate-x-1">→</span>
              </Link>
            ))}
          </div>
        </Container>
      </section>
    </>
  )
}
