import { Buy } from './sections/Buy'
import { Craft } from './sections/Craft'
import { Footer } from './sections/Footer'
import { Nav } from './sections/Nav'
import { Open } from './sections/Open'
import { Parts } from './sections/Parts'
import { Patina } from './sections/Patina'
import { Pour } from './sections/Pour'
import { Range } from './sections/Range'
import { Sequence } from './sections/Sequence'
import { Specs } from './sections/Specs'
import { Why } from './sections/Why'

export function App() {
  return (
    <>
      <Nav />
      <main id="top">
        {/* The film starts at the very top: the hero is its first chapter. */}
        <Sequence />
        <Parts />
        <Range />
        <Craft />
        <Pour />
        <Patina />
        <Open />
        <Why />
        <Specs />
        <Buy />
      </main>
      <Footer />
    </>
  )
}