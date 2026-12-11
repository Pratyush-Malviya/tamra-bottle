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
import { Admin } from './pages/Admin'
import { ProductPage } from './pages/ProductPage'
import { Shop } from './pages/Shop'
import { usePath } from './lib/router'

function Landing() {
  return (
    <>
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
    </>
  )
}

export function App() {
  const path = usePath()
  const product = path.match(/^\/shop\/([^/]+)$/)
  const isAdmin = path === '/admin' || path === '/admin/login'

  return (
    <>
      {!isAdmin ? <Nav /> : null}
      <main id="top">
        {isAdmin ? (
          <Admin />
        ) : path === '/shop' ? (
          <Shop />
        ) : product ? (
          <ProductPage slug={decodeURIComponent(product[1])} />
        ) : (
          <Landing />
        )}
      </main>
      {!isAdmin ? <Footer /> : null}
    </>
  )
}
