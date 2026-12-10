import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { specs } from '../content'

export function Specs() {
  return (
    <section id="specs" className="border-t border-line bg-bg py-20 sm:py-28 lg:py-36">
      <Container>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">Technical Specs</p>
          <h2 className="mt-4 font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.01em] text-primary">
            Parameters
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {specs.map((item, i) => (
            <Reveal key={item.label} delay={i * 0.06}>
              <div className="border-t border-line pt-6">
                <p className="font-display text-[30px] leading-none tracking-[-0.01em] text-primary">{item.value}</p>
                <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-muted">{item.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}