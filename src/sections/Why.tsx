import type { ReactNode } from 'react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { why } from '../content'

const icons: Record<'droplet' | 'temperature' | 'patina', ReactNode> = {
  droplet: <path d="M12 3.2c3.1 3.7 5.5 6.6 5.5 9.4a5.5 5.5 0 0 1-11 0c0-2.8 2.4-5.7 5.5-9.4Z" />,
  temperature: (
    <>
      <path d="M10 14.6V5.5a2 2 0 0 1 4 0v9.1a4 4 0 1 1-4 0Z" />
      <path d="M12 12.5v4.2" />
    </>
  ),
  patina: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 3.6a8.4 8.4 0 0 0 0 16.8" />
      <path d="M8.4 9.2c2.4 1 4.8 1 7.2 0" />
    </>
  ),
}

export function Why() {
  return (
    <section id="why" className="border-t border-line bg-bg py-20 sm:py-28 lg:py-36">
      <Container>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{why.eyebrow}</p>
          <h2 className="mt-4 max-w-[20ch] font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.01em] text-primary">
            {why.title}
          </h2>
          <p className="mt-4 max-w-[42ch] text-[16px] leading-relaxed text-muted">{why.description}</p>
        </Reveal>

        <div className="mt-14 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
          {why.items.map((item, i) => (
            <Reveal key={item.title} delay={i * 0.08}>
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-primary">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" className="h-5 w-5">
                    {icons[item.icon]}
                  </svg>
                </span>
                <h3 className="mt-5 text-[18px] font-medium text-primary">{item.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}