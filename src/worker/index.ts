import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'

import { addSubscriber, readEmail, readFinish, readLaunchList, type Finish } from '../server/subscribers'
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  createProduct,
  createSession,
  deleteProduct,
  deleteSession,
  getProduct,
  listOrders,
  listProducts,
  lowStock,
  makeToken,
  recordOrder,
  updateProduct,
  verifySession,
  adjustStock,
  setStock,
} from '../server/products'

type Env = {
  ASSETS: Fetcher
  DB: D1Database
  IMAGES: R2Bucket
  ADMIN_PASSWORD?: string
}

type SubscribeBody = { email?: unknown; finish?: unknown }

const app = new Hono<{ Bindings: Env }>()

const smallBody = bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) })

// Uploads send a file, so they choose their own size limit in the route below.
app.use('/api/*', (c, next) => (c.req.path === '/api/admin/uploads' ? next() : smallBody(c, next)))

app.get('/api/health', (c) => c.json({ ok: true }))

// Launch list.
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

// Public product catalogue.
app.get('/api/products', async (c) => {
  try {
    const products = await listProducts(c.env.DB)
    return c.json({ ok: true, products })
  } catch (error) {
    console.error('product list failed', error)
    return c.json({ error: 'The catalogue is unavailable right now.' }, 503)
  }
})

app.get('/api/products/:slug', async (c) => {
  try {
    const product = await getProduct(c.env.DB, c.req.param('slug'))
    if (!product) return c.json({ error: 'That bottle is not in the shop.' }, 404)
    return c.json({ ok: true, product })
  } catch (error) {
    console.error('product read failed', error)
    return c.json({ error: 'The catalogue is unavailable right now.' }, 503)
  }
})

// Uploaded product images (public read, immutable keys).
app.get('/api/images/:key{.+}', async (c) => {
  if (!c.env.IMAGES) return c.json({ error: 'Image not found.' }, 404)
  const object = await c.env.IMAGES.get(c.req.param('key'))
  if (!object) return c.json({ error: 'Image not found.' }, 404)
  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('etag', object.httpEtag)
  headers.set('cache-control', 'public, max-age=31536000, immutable')
  return new Response(object.body, { headers })
})

// Admin login (no auth required).
app.post('/api/admin/login', async (c) => {
  const body = await c.req.json<{ password?: unknown }>().catch(() => null)
  const password = typeof body?.password === 'string' ? body.password : ''
  if (!c.env.ADMIN_PASSWORD) {
    return c.json({ error: 'Admin access is not configured.' }, 503)
  }
  if (password !== c.env.ADMIN_PASSWORD) {
    return c.json({ error: 'Wrong password.' }, 401)
  }
  const token = makeToken()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  await createSession(c.env.DB, token, expiresAt)
  return c.json({ ok: true, token, expiresAt })
})

// Auth middleware for everything else under /api/admin.
app.use('/api/admin/*', async (c, next) => {
  const auth = c.req.header('Authorization') || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return c.json({ error: 'Unauthorized.' }, 401)
  const ok = await verifySession(c.env.DB, token)
  if (!ok) return c.json({ error: 'Unauthorized.' }, 401)
  await next()
})

app.post('/api/admin/logout', async (c) => {
  const auth = c.req.header('Authorization') || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (token) await deleteSession(c.env.DB, token)
  return c.json({ ok: true })
})

// Product images, stored in R2 under a random key.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

app.post('/api/admin/uploads', async (c) => {
  if (!c.env.IMAGES) return c.json({ error: 'Image storage is not configured.' }, 503)
  let form: Record<string, unknown>
  try {
    form = await c.req.parseBody()
  } catch {
    return c.json({ error: 'Send the image as a form field named file.' }, 400)
  }
  const file = form.file
  if (!(file instanceof File)) return c.json({ error: 'Choose an image file to upload.' }, 400)
  const ext = IMAGE_TYPES[file.type]
  if (!ext) return c.json({ error: 'Use a PNG, JPEG, WebP or AVIF image.' }, 415)
  if (file.size > MAX_IMAGE_BYTES) return c.json({ error: 'The image must be 5 MB or smaller.' }, 413)
  if (file.size === 0) return c.json({ error: 'The image file is empty.' }, 400)
  const key = `products/${crypto.randomUUID()}.${ext}`
  await c.env.IMAGES.put(key, file.stream(), {
    httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' },
  })
  return c.json({ ok: true, key, url: `/api/images/${key}` }, 201)
})

// Admin product CRUD.
app.get('/api/admin/products', async (c) => {
  try {
    const products = await listProducts(c.env.DB)
    return c.json({ ok: true, products })
  } catch (error) {
    console.error('admin product list failed', error)
    return c.json({ error: 'Could not load products.' }, 500)
  }
})

app.post('/api/admin/products', async (c) => {
  const body = await c.req.json().catch(() => null)
  try {
    const product = await createProduct(c.env.DB, body ?? {})
    return c.json({ ok: true, product }, 201)
  } catch (error) {
    if (error instanceof ValidationError) return c.json({ error: error.errors.join(' ') }, 400)
    if (error instanceof ConflictError) return c.json({ error: error.message }, 409)
    console.error('product create failed', error)
    return c.json({ error: 'Could not create product.' }, 500)
  }
})

app.put('/api/admin/products/:id', async (c) => {
  const body = await c.req.json().catch(() => null)
  try {
    const product = await updateProduct(c.env.DB, c.req.param('id'), body ?? {})
    return c.json({ ok: true, product })
  } catch (error) {
    if (error instanceof ValidationError) return c.json({ error: error.errors.join(' ') }, 400)
    if (error instanceof ConflictError) return c.json({ error: error.message }, 409)
    if (error instanceof NotFoundError) return c.json({ error: error.message }, 404)
    console.error('product update failed', error)
    return c.json({ error: 'Could not update product.' }, 500)
  }
})

app.delete('/api/admin/products/:id', async (c) => {
  try {
    const product = await getProduct(c.env.DB, c.req.param('id'))
    const ok = await deleteProduct(c.env.DB, c.req.param('id'))
    if (!ok) return c.json({ error: 'Product not found.' }, 404)
    const key = product?.imageUrl.startsWith('/api/images/') ? product.imageUrl.slice('/api/images/'.length) : ''
    if (key && c.env.IMAGES) await c.env.IMAGES.delete(key).catch(() => undefined)
    return c.json({ ok: true })
  } catch (error) {
    console.error('product delete failed', error)
    return c.json({ error: 'Could not delete product.' }, 500)
  }
})

// Stock.
app.get('/api/admin/stock/low', async (c) => {
  try {
    const items = await lowStock(c.env.DB)
    return c.json({ ok: true, items })
  } catch (error) {
    console.error('low stock failed', error)
    return c.json({ error: 'Could not load stock.' }, 500)
  }
})

app.patch('/api/admin/products/:id/stock', async (c) => {
  const body = await c.req.json<{ finish?: unknown; quantity?: unknown }>().catch(() => null)
  const finish = body?.finish
  const quantity = Number(body?.quantity)
  try {
    await setStock(c.env.DB, c.req.param('id'), finish as any, quantity)
    const product = await getProduct(c.env.DB, c.req.param('id'))
    return c.json({ ok: true, product })
  } catch (error) {
    if (error instanceof ValidationError) return c.json({ error: error.errors.join(' ') }, 400)
    if (error instanceof NotFoundError) return c.json({ error: error.message }, 404)
    console.error('stock set failed', error)
    return c.json({ error: 'Could not set stock.' }, 500)
  }
})

app.post('/api/admin/products/:id/stock/adjust', async (c) => {
  const body = await c.req.json<{ finish?: unknown; delta?: unknown }>().catch(() => null)
  const finish = body?.finish
  const delta = Number(body?.delta)
  try {
    const next = await adjustStock(c.env.DB, c.req.param('id'), finish as any, delta)
    return c.json({ ok: true, quantity: next })
  } catch (error) {
    if (error instanceof ValidationError) return c.json({ error: error.errors.join(' ') }, 400)
    if (error instanceof NotFoundError) return c.json({ error: error.message }, 404)
    console.error('stock adjust failed', error)
    return c.json({ error: 'Could not adjust stock.' }, 500)
  }
})

// Orders.
app.get('/api/admin/orders', async (c) => {
  try {
    const orders = await listOrders(c.env.DB)
    return c.json({ ok: true, orders })
  } catch (error) {
    console.error('orders list failed', error)
    return c.json({ error: 'Could not load orders.' }, 500)
  }
})

app.post('/api/admin/orders', async (c) => {
  const body = await c.req.json<{ productId?: unknown; finish?: unknown; quantity?: unknown; note?: unknown }>().catch(() => null)
  try {
    const order = await recordOrder(c.env.DB, {
      productId: String(body?.productId ?? ''),
      finish: body?.finish as any,
      quantity: Number(body?.quantity),
      note: typeof body?.note === 'string' ? body.note : null,
    })
    return c.json({ ok: true, order }, 201)
  } catch (error) {
    if (error instanceof ValidationError) return c.json({ error: error.errors.join(' ') }, 400)
    if (error instanceof NotFoundError) return c.json({ error: error.message }, 404)
    console.error('order record failed', error)
    return c.json({ error: 'Could not record order.' }, 500)
  }
})

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
