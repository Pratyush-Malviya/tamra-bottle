import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { craft } from '../content'

export function Craft() {
  return (
    <section id="craft" className="border-t border-line bg-surface py-20 sm:py-28 lg:py-36">
      <Container>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">{craft.eyebrow}</p>
          <h2 className="mt-4 max-w-[20ch] font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.01em] text-primary">
            {craft.title}
          </h2>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted">{craft.description}</p>
        </Reveal>

        <div className="mt-14 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
          {craft.steps.map((step, i) => (
            <Reveal key={step.n} delay={i * 0.08}>
              <div className="border-t border-line pt-6 first:border-t-0 first:pt-0 md:border-t-0 md:pt-0">
                <p className="font-display text-[40px] font-light leading-none text-muted">{step.n}</p>
                <h3 className="mt-4 text-[22px] font-light leading-[1.22] tracking-[-0.01em] text-primary">
                  {step.title}
                </h3>
                <p className="mt-3 text-[16px] leading-relaxed text-muted">{step.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}