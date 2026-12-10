import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'

import { addSubscriber, readEmail, readFinish, readLaunchList, type Finish } from '../server/subscribers'

// The Worker in front of the static site. Add API routes here; everything
// else falls through to the built assets (single-page-application mode).
type Env = {
  ASSETS: Fetcher
  DB: D1Database
}

type SubscribeBody = { email?: unknown; finish?: unknown }

const app = new Hono<{ Bindings: Env }>()

app.use('/api/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) }))

app.get('/api/health', (c) => c.json({ ok: true }))

// Launch list. Addresses are stored in the site's D1 database and never read
// back out of the API: the public summary carries the count and the last
// finishes only.
app.get('/api/subscribe', async (c) => {
  try {
    const summary = await readLaunchList(c.env.DB)
    return c.json({ ok: true, ...summary })
  } catch (error) {
    console.error('launch list read failed', error)
    return c.json({ error: 'The launch list is unavailable right now.' }, 503)
  }
})

app.post('/api/subscribe', async (c) => {
  const body = await c.req.json<SubscribeBody>().catch(() => null)
  const email = readEmail(body?.email)
  if (!email) {
    return c.json({ error: 'Enter a valid email address.' }, 400)
  }

  const finish: Finish = readFinish(body?.finish)
  try {
    const created = await addSubscriber(c.env.DB, email, finish)
    const summary = await readLaunchList(c.env.DB)
    return c.json({ ok: true, created, total: summary.total })
  } catch (error) {
    console.error('launch list write failed', error)
    return c.json({ error: 'Could not save your address. Try again in a moment.' }, 503)
  }
})

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
