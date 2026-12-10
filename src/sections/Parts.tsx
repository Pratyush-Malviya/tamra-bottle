import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { parts } from '../content'

export function Parts() {
  return (
    <section id="parts" className="border-t border-line bg-bg py-20 sm:py-28 lg:py-36">
      <Container>
        <Reveal>
          <h2 className="font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[0.95] tracking-[-0.02em] text-primary">
            {parts.title}
          </h2>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted">{parts.description}</p>
        </Reveal>

        <div className="mt-12 flex gap-4 overflow-x-auto pb-4">
          {parts.items.map((item, i) => (
            <Reveal key={item.label} delay={i * 0.08}>
              <article className="min-w-[280px] flex-1 rounded-card bg-surface p-6 sm:min-w-0">
                <div className="aspect-[4/3] rounded-card-sm bg-bg" />
                <h3 className="mt-5 text-[18px] font-medium text-primary">{item.label}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{item.note}</p>
              </article>
            </Reveal>
          ))}
        </div>
        <p className="mt-4 text-[12px] text-muted">Scroll or drag to view more</p>
      </Container>
    </section>
  )
}