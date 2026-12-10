import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { patina } from '../content'

export function Patina() {
  return (
    <section id="patina" className="bg-primary py-20 text-primary-text sm:py-28 lg:py-36">
      <Container>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.24em] text-primary-text/60">{patina.eyebrow}</p>
          <h2 className="mt-4 max-w-[20ch] font-display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.01em]">
            {patina.title}
          </h2>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-primary-text/70">{patina.description}</p>
        </Reveal>

        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          {patina.stages.map((stage, i) => (
            <Reveal key={stage.when} delay={i * 0.08}>
              <article className="rounded-card bg-primary-text/5 p-6">
                <span className="round block h-16 w-16 rounded-full" style={{ background: stage.swatch }} />
                <p className="mt-6 text-[11px] uppercase tracking-[0.2em] text-primary-text/50">{stage.when}</p>
                <h3 className="mt-2 text-[16px] font-medium">{stage.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-primary-text/70">{stage.description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}