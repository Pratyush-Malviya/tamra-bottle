import { useEffect, useState } from 'react'

import { Container } from '../components/Container'
import { ProductScene } from '../components/ProductScene'
import type { Finish } from '../content'
import { finishes } from '../content'
import { cx } from '../lib/cx'

const ADMIN_TOKEN_KEY = 'tamra_admin_token'

type StoredProduct = {
  id: string
  slug: string
  name: string
  family: 'flask' | 'pocket' | 'carafe'
  capacityMl: number
  price: number
  note: string
  summary: string
  story: string
  imageUrl: string
  highlights: string[]
  specs: { label: string; value: string }[]
  silhouette: [number, number][]
  neckRadius: number
  cap: 'threaded' | 'cork'
  finishes: Finish[]
  sortOrder: number
  stock?: Record<string, number>
}

type Order = {
  id: number
  productId: string
  finish: Finish
  quantity: number
  unitPrice: number
  note: string | null
  createdAt: string
}

function authHeaders(token: string | null): HeadersInit {
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }
}

async function api(path: string, init: RequestInit = {}, token: string | null = null) {
  const res = await fetch(path, {
    ...init,
    headers: { ...authHeaders(token), ...(init.headers || {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as any)?.error || `Request failed (${res.status})`)
  return data
}

function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const data = (await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })) as { token: string }
      onLogin(data.token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="bg-bg pb-24 pt-32">
      <Container>
        <div className="max-w-sm">
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">Admin</p>
          <h1 className="mt-4 font-display text-[clamp(2rem,4vw,2.8rem)] leading-none text-primary">Sign in</h1>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <label className="block">
              <span className="text-[12px] uppercase tracking-[0.18em] text-muted">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 h-11 w-full rounded-control border border-line bg-surface px-3 text-[14px] text-primary"
                autoFocus
              />
            </label>
            {error ? <p className="text-[13px] text-red-600">{error}</p> : null}
            <button
              type="submit"
              disabled={busy}
              className="h-11 rounded-control bg-accent px-5 text-[14px] font-medium text-bg disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </Container>
    </section>
  )
}

function emptyProduct(): StoredProduct {
  return {
    id: '',
    slug: '',
    name: '',
    family: 'flask',
    capacityMl: 750,
    price: 68,
    note: '',
    summary: '',
    story: '',
    imageUrl: '',
    highlights: [],
    specs: [],
    silhouette: [[0.002, 0], [0.4, 0.5], [0.2, 1.0]],
    neckRadius: 0.18,
    cap: 'threaded',
    finishes: ['polished', 'brushed', 'aged'],
    sortOrder: 0,
    stock: {},
  }
}

function ProductForm({ initial, token, onSave, onCancel }: { initial: StoredProduct; token: string; onSave: (p: StoredProduct) => Promise<void>; onCancel: () => void }) {
  const [p, setP] = useState<StoredProduct>(initial)
  const [highlightsText, setHighlightsText] = useState(initial.highlights.join('\n'))
  const [specsText, setSpecsText] = useState(initial.specs.map((s) => `${s.label}|${s.value}`).join('\n'))
  const [silhouetteText, setSilhouetteText] = useState(JSON.stringify(initial.silhouette))
  const [finishesSet, setFinishesSet] = useState<Set<Finish>>(new Set(initial.finishes))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

  const uploadImage = async (file: File) => {
    setError(null)
    setUploading(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const res = await fetch('/api/admin/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      })
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!res.ok || !data.url) throw new Error(data.error || `Upload failed (${res.status})`)
      setP((prev) => ({ ...prev, imageUrl: data.url as string }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const toggleFinish = (f: Finish) => {
    setFinishesSet((prev) => {
      const next = new Set(prev)
      if (next.has(f)) next.delete(f)
      else next.add(f)
      return next
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    let silhouette: [number, number][]
    try {
      silhouette = JSON.parse(silhouetteText)
    } catch {
      setError('Silhouette must be valid JSON.')
      return
    }
    const highlights = highlightsText.split('\n').map((s) => s.trim()).filter(Boolean)
    const specs = specsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, ...rest] = line.split('|')
        return { label: (label || '').trim(), value: rest.join('|').trim() }
      })
    const finishes = Array.from(finishesSet) as Finish[]
    const payload = {
      ...p,
      highlights,
      specs,
      silhouette,
      finishes,
    }
    setBusy(true)
    try {
      await onSave(payload)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Slug / id">
            <input value={p.slug} onChange={(e) => setP({ ...p, slug: e.target.value, id: p.id || e.target.value })} className={inputCls} />
          </Field>
          <Field label="Name">
            <input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Family">
            <select value={p.family} onChange={(e) => setP({ ...p, family: e.target.value as any })} className={inputCls}>
              <option value="flask">flask</option>
              <option value="pocket">pocket</option>
              <option value="carafe">carafe</option>
            </select>
          </Field>
          <Field label="Cap">
            <select value={p.cap} onChange={(e) => setP({ ...p, cap: e.target.value as any })} className={inputCls}>
              <option value="threaded">threaded</option>
              <option value="cork">cork</option>
            </select>
          </Field>
          <Field label="Capacity (ml)">
            <input type="number" value={p.capacityMl} onChange={(e) => setP({ ...p, capacityMl: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Price">
            <input type="number" step="0.01" value={p.price} onChange={(e) => setP({ ...p, price: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Neck radius">
            <input type="number" step="0.001" value={p.neckRadius} onChange={(e) => setP({ ...p, neckRadius: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Sort order">
            <input type="number" value={p.sortOrder} onChange={(e) => setP({ ...p, sortOrder: Number(e.target.value) })} className={inputCls} />
          </Field>
        </div>
        <Field label="Note">
          <input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Summary">
          <textarea value={p.summary} onChange={(e) => setP({ ...p, summary: e.target.value })} className={textareaCls} rows={2} />
        </Field>
        <Field label="Story">
          <textarea value={p.story} onChange={(e) => setP({ ...p, story: e.target.value })} className={textareaCls} rows={4} />
        </Field>
        <div>
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted">Product image</span>
          <div className="mt-1 flex items-start gap-4">
            {p.imageUrl ? (
              <img src={p.imageUrl} alt="" className="h-24 w-24 rounded-control object-cover" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-control border border-line text-[11px] text-muted">
                No image
              </div>
            )}
            <div className="space-y-2">
              <label
                className={cx(
                  'inline-flex h-9 cursor-pointer items-center rounded-control border border-line px-3 text-[13px] text-primary',
                  uploading && 'opacity-60',
                )}
              >
                {uploading ? 'Uploading…' : p.imageUrl ? 'Replace image' : 'Upload image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) uploadImage(file)
                    e.target.value = ''
                  }}
                />
              </label>
              {p.imageUrl ? (
                <button
                  type="button"
                  onClick={() => setP({ ...p, imageUrl: '' })}
                  className="block text-[12px] text-muted hover:text-primary"
                >
                  Remove image
                </button>
              ) : null}
              <p className="text-[11px] text-muted">PNG, JPEG, WebP or AVIF, up to 5 MB.</p>
            </div>
          </div>
        </div>
        <div>
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted">Finishes</span>
          <div className="mt-1 flex gap-3">
            {finishes.map((f) => (
              <label key={f.id} className="flex items-center gap-2 text-[13px] text-primary">
                <input type="checkbox" checked={finishesSet.has(f.id)} onChange={() => toggleFinish(f.id)} />
                {f.label}
              </label>
            ))}
          </div>
        </div>
        <Field label="Highlights (one per line)">
          <textarea value={highlightsText} onChange={(e) => setHighlightsText(e.target.value)} className={textareaCls} rows={4} />
        </Field>
        <Field label="Specs (label|value, one per line)">
          <textarea value={specsText} onChange={(e) => setSpecsText(e.target.value)} className={textareaCls} rows={4} />
        </Field>
        <Field label="Silhouette (JSON array of [r,h])">
          <textarea value={silhouetteText} onChange={(e) => setSilhouetteText(e.target.value)} className={textareaCls} rows={6} />
        </Field>
        {error ? <p className="text-[13px] text-red-600">{error}</p> : null}
        <div className="flex gap-3">
          <button type="submit" disabled={busy} className="h-11 rounded-control bg-accent px-5 text-[14px] font-medium text-bg disabled:opacity-60">
            {busy ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={onCancel} className="h-11 rounded-control border border-line px-5 text-[14px] text-primary">
            Cancel
          </button>
        </div>
      </div>
      <div className="rounded-card bg-surface p-4">
        <p className="mb-2 text-[11px] uppercase tracking-[0.18em] text-muted">Preview</p>
        <div className="h-[320px]">
          <ProductScene product={p as any} finish={p.finishes[0] || 'polished'} className="h-full w-full" />
        </div>
      </div>
    </form>
  )
}

const inputCls = 'mt-1 h-10 w-full rounded-control border border-line bg-bg px-3 text-[14px] text-primary'
const textareaCls = 'mt-1 w-full rounded-control border border-line bg-bg px-3 py-2 font-mono text-[12px] text-primary'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-[0.18em] text-muted">{label}</span>
      {children}
    </label>
  )
}

function ProductsTab({ token, onChanged }: { token: string; onChanged: () => void }) {
  const [products, setProducts] = useState<StoredProduct[]>([])
  const [editing, setEditing] = useState<StoredProduct | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    try {
      const data = (await api('/api/admin/products', {}, token)) as { products: StoredProduct[] }
      setProducts(data.products)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed')
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const save = async (p: StoredProduct) => {
    if (creating) {
      await api('/api/admin/products', { method: 'POST', body: JSON.stringify(p) }, token)
    } else if (editing) {
      await api(`/api/admin/products/${encodeURIComponent(editing.id)}`, { method: 'PUT', body: JSON.stringify(p) }, token)
    }
    setCreating(false)
    setEditing(null)
    await load()
    onChanged()
  }

  const remove = async (id: string) => {
    if (!confirm('Delete this product?')) return
    try {
      await api(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' }, token)
      await load()
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  if (creating) {
    return <ProductForm initial={emptyProduct()} token={token} onSave={save} onCancel={() => setCreating(false)} />
  }
  if (editing) {
    return <ProductForm initial={editing} token={token} onSave={save} onCancel={() => setEditing(null)} />
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[20px] text-primary">Products</h2>
        <button onClick={() => setCreating(true)} className="h-9 rounded-control bg-accent px-4 text-[13px] font-medium text-bg">
          New product
        </button>
      </div>
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2"></th>
              <th className="py-2">Name</th>
              <th className="py-2">Slug</th>
              <th className="py-2">Family</th>
              <th className="py-2">Price</th>
              <th className="py-2">Stock</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-t border-line">
                <td className="py-2">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt="" className="h-10 w-10 rounded-[6px] object-cover" />
                  ) : (
                    <div className="h-10 w-10 rounded-[6px] bg-surface" />
                  )}
                </td>
                <td className="py-2 text-primary">{p.name}</td>
                <td className="py-2 text-muted">{p.slug}</td>
                <td className="py-2 text-muted">{p.family}</td>
                <td className="py-2 text-muted">${p.price}</td>
                <td className="py-2 text-muted">{Object.entries(p.stock || {}).map(([f, q]) => `${f}:${q}`).join(' ')}</td>
                <td className="py-2 text-right">
                  <button onClick={() => setEditing(p)} className="mr-3 text-primary hover:underline">Edit</button>
                  <button onClick={() => remove(p.id)} className="text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StockTab({ token }: { token: string }) {
  const [products, setProducts] = useState<StoredProduct[]>([])
  const [low, setLow] = useState<{ productId: string; finish: Finish; quantity: number }[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    try {
      const data = (await api('/api/admin/products', {}, token)) as { products: StoredProduct[] }
      setProducts(data.products)
      const l = (await api('/api/admin/stock/low', {}, token)) as { items: { productId: string; finish: Finish; quantity: number }[] }
      setLow(l.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed')
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const adjust = async (productId: string, finish: Finish, delta: number) => {
    try {
      await api(`/api/admin/products/${encodeURIComponent(productId)}/stock/adjust`, { method: 'POST', body: JSON.stringify({ finish, delta }) }, token)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adjust failed')
    }
  }

  const setQty = async (productId: string, finish: Finish, quantity: number) => {
    try {
      await api(`/api/admin/products/${encodeURIComponent(productId)}/stock`, { method: 'PATCH', body: JSON.stringify({ finish, quantity }) }, token)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Set failed')
    }
  }

  return (
    <div>
      <h2 className="font-display text-[20px] text-primary">Stock</h2>
      {low.length ? (
        <p className="mt-2 text-[12.5px] text-amber-700">
          Low stock: {low.map((i) => `${i.productId}/${i.finish} (${i.quantity})`).join(', ')}
        </p>
      ) : null}
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
      <div className="mt-4 space-y-4">
        {products.map((p) => (
          <div key={p.id} className="rounded-card bg-surface p-4">
            <p className="text-[14px] font-medium text-primary">{p.name}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {p.finishes.map((f) => {
                const q = p.stock?.[f] ?? 0
                return (
                  <div key={f} className="flex items-center gap-2">
                    <span className="w-20 text-[12px] uppercase tracking-[0.16em] text-muted">{f}</span>
                    <button onClick={() => adjust(p.id, f, -1)} className="h-8 w-8 rounded-control border border-line text-primary">-</button>
                    <input
                      type="number"
                      value={q}
                      onChange={(e) => setQty(p.id, f, Number(e.target.value))}
                      className="h-8 w-16 rounded-control border border-line bg-bg px-2 text-center text-[13px] text-primary"
                    />
                    <button onClick={() => adjust(p.id, f, 1)} className="h-8 w-8 rounded-control border border-line text-primary">+</button>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function OrdersTab({ token }: { token: string }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<StoredProduct[]>([])
  const [form, setForm] = useState({ productId: '', finish: 'polished' as Finish, quantity: 1, note: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const o = (await api('/api/admin/orders', {}, token)) as { orders: Order[] }
      setOrders(o.orders)
      const p = (await api('/api/admin/products', {}, token)) as { products: StoredProduct[] }
      setProducts(p.products)
      if (!form.productId && p.products.length) setForm((f) => ({ ...f, productId: p.products[0].id }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed')
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/api/admin/orders', { method: 'POST', body: JSON.stringify(form) }, token)
      setForm((f) => ({ ...f, quantity: 1, note: '' }))
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Record failed')
    } finally {
      setBusy(false)
    }
  }

  const product = products.find((p) => p.id === form.productId)

  return (
    <div>
      <h2 className="font-display text-[20px] text-primary">Orders</h2>
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3 rounded-card bg-surface p-4">
        <label className="block">
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted">Product</span>
          <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="mt-1 h-10 rounded-control border border-line bg-bg px-3 text-[13px] text-primary">
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted">Finish</span>
          <select value={form.finish} onChange={(e) => setForm({ ...form, finish: e.target.value as Finish })} className="mt-1 h-10 rounded-control border border-line bg-bg px-3 text-[13px] text-primary">
            {(product?.finishes || finishes.map((f) => f.id)).map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted">Qty</span>
          <input type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="mt-1 h-10 w-20 rounded-control border border-line bg-bg px-3 text-[13px] text-primary" />
        </label>
        <label className="block flex-1">
          <span className="text-[11px] uppercase tracking-[0.18em] text-muted">Note</span>
          <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="mt-1 h-10 w-full rounded-control border border-line bg-bg px-3 text-[13px] text-primary" />
        </label>
        <button type="submit" disabled={busy} className="h-10 rounded-control bg-accent px-4 text-[13px] font-medium text-bg disabled:opacity-60">
          {busy ? 'Recording…' : 'Record sale'}
        </button>
      </form>
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2">Date</th>
              <th className="py-2">Product</th>
              <th className="py-2">Finish</th>
              <th className="py-2">Qty</th>
              <th className="py-2">Unit</th>
              <th className="py-2">Note</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-line">
                <td className="py-2 text-muted">{new Date(o.createdAt).toLocaleString()}</td>
                <td className="py-2 text-primary">{o.productId}</td>
                <td className="py-2 text-muted">{o.finish}</td>
                <td className="py-2 text-muted">{o.quantity}</td>
                <td className="py-2 text-muted">${o.unitPrice}</td>
                <td className="py-2 text-muted">{o.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function Admin() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(ADMIN_TOKEN_KEY))
  const [tab, setTab] = useState<'products' | 'stock' | 'orders'>('products')
  const [reloadKey, setReloadKey] = useState(0)

  const onLogin = (t: string) => {
    localStorage.setItem(ADMIN_TOKEN_KEY, t)
    setToken(t)
  }
  const onLogout = async () => {
    try {
      if (token) await api('/api/admin/logout', { method: 'POST' }, token)
    } catch {}
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    setToken(null)
  }

  if (!token) {
    return <Login onLogin={onLogin} />
  }

  return (
    <section className="bg-bg pb-24 pt-24">
      <Container>
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted">Admin</p>
          <button onClick={onLogout} className="text-[12px] uppercase tracking-[0.18em] text-muted hover:text-primary">
            Sign out
          </button>
        </div>
        <div className="mt-4 flex gap-2 border-b border-line">
          {(['products', 'stock', 'orders'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cx(
                'px-4 py-2 text-[13px] capitalize',
                tab === t ? 'border-b-2 border-primary text-primary' : 'text-muted',
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="mt-6" key={reloadKey}>
          {tab === 'products' ? (
            <ProductsTab token={token} onChanged={() => setReloadKey((k) => k + 1)} />
          ) : tab === 'stock' ? (
            <StockTab token={token} />
          ) : (
            <OrdersTab token={token} />
          )}
        </div>
      </Container>
    </section>
  )
}
