import { SEED_PRODUCTS } from './seed'

export type Finish = 'polished' | 'brushed' | 'aged'
export const FINISHES: Finish[] = ['polished', 'brushed', 'aged']
export type ProductFamily = 'flask' | 'pocket' | 'carafe'
export type CapType = 'threaded' | 'cork'

export type StoredProduct = {
  id: string
  slug: string
  name: string
  family: ProductFamily
  capacityMl: number
  price: number
  note: string
  summary: string
  story: string
  /** Uploaded photo path (`/api/images/...`), or empty for none. */
  imageUrl: string
  highlights: string[]
  specs: { label: string; value: string }[]
  silhouette: [number, number][]
  neckRadius: number
  cap: CapType
  finishes: Finish[]
  sortOrder: number
  createdAt: string
  updatedAt: string
  stock: Record<string, number>
}

export type Order = {
  id: number
  productId: string
  finish: Finish
  quantity: number
  unitPrice: number
  note: string | null
  createdAt: string
}

export type ProductInput = {
  id?: string
  slug?: string
  name?: string
  family?: string
  capacityMl?: number
  price?: number
  note?: string
  summary?: string
  story?: string
  imageUrl?: string
  highlights?: unknown
  specs?: unknown
  silhouette?: unknown
  neckRadius?: number
  cap?: string
  finishes?: unknown
  sortOrder?: number
}

export class ValidationError extends Error {
  constructor(public errors: string[]) {
    super(errors.join('; '))
  }
}
export class ConflictError extends Error {}
export class NotFoundError extends Error {}

const schema = [
  "create table if not exists products (id text primary key, slug text not null unique, name text not null, family text not null check (family in ('flask', 'pocket', 'carafe')), capacity_ml integer not null, price real not null, note text not null default '', summary text not null default '', story text not null default '', image_url text not null default '', highlights text not null default '[]', specs text not null default '[]', silhouette text not null, neck_radius real not null, cap text not null check (cap in ('threaded', 'cork')), finishes text not null default '[]', sort_order integer not null default 0, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))",
  'create index if not exists products_sort_order_idx on products (sort_order, name)',
  'create table if not exists product_stock (product_id text not null, finish text not null, quantity integer not null default 0, primary key (product_id, finish), foreign key (product_id) references products (id) on delete cascade)',
  'create table if not exists orders (id integer primary key autoincrement, product_id text not null, finish text not null, quantity integer not null, unit_price real not null, note text, created_at text not null default (strftime(\'%Y-%m-%dT%H:%M:%fZ\', \'now\')))',
  'create index if not exists orders_created_at_idx on orders (created_at desc)',
  'create table if not exists admin_sessions (token text primary key, created_at text not null default (strftime(\'%Y-%m-%dT%H:%M:%fZ\', \'now\')), expires_at text not null)',
]

let ready: Promise<void> | null = null

export function ensureSchema(db: D1Database): Promise<void> {
  if (!ready) {
    ready = db
      .batch(schema.map((statement) => db.prepare(statement)))
      // Tables made before image uploads lack the column; add it once.
      .then(() => db.prepare("alter table products add column image_url text not null default ''").run().catch(() => undefined))
      .then(() => seedIfEmpty(db))
      .then(() => undefined)
      .catch((error: unknown) => {
        ready = null
        throw error
      })
  }
  return ready
}

async function seedIfEmpty(db: D1Database): Promise<void> {
  const row = await db.prepare('select count(*) as c from products').first<{ c: number }>()
  if ((row?.c ?? 0) > 0) return
  for (const p of SEED_PRODUCTS) {
    await db
      .prepare(
        `insert into products (id, slug, name, family, capacity_ml, price, note, summary, story, image_url, highlights, specs, silhouette, neck_radius, cap, finishes, sort_order)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        p.id,
        p.slug,
        p.name,
        p.family,
        p.capacityMl,
        p.price,
        p.note,
        p.summary,
        p.story,
        '',
        JSON.stringify(p.highlights),
        JSON.stringify(p.specs),
        JSON.stringify(p.silhouette),
        p.neckRadius,
        p.cap,
        JSON.stringify(p.finishes),
        p.sortOrder,
      )
      .run()
    for (const f of p.finishes) {
      await db
        .prepare('insert into product_stock (product_id, finish, quantity) values (?, ?, ?) on conflict (product_id, finish) do nothing')
        .bind(p.id, f, 12)
        .run()
    }
  }
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

function rowToProduct(row: any, stockRows: { finish: string; quantity: number }[]): StoredProduct {
  const stock: Record<string, number> = {}
  for (const s of stockRows) stock[s.finish] = s.quantity
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    family: row.family,
    capacityMl: row.capacity_ml,
    price: row.price,
    note: row.note,
    summary: row.summary,
    story: row.story,
    imageUrl: row.image_url ?? '',
    highlights: parseJson<string[]>(row.highlights, []),
    specs: parseJson<{ label: string; value: string }[]>(row.specs, []),
    silhouette: parseJson<[number, number][]>(row.silhouette, []),
    neckRadius: row.neck_radius,
    cap: row.cap,
    finishes: parseJson<Finish[]>(row.finishes, []),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    stock,
  }
}

export function validateProduct(input: ProductInput): { ok: true; product: Omit<StoredProduct, 'createdAt' | 'updatedAt' | 'stock'> } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const slug = typeof input.slug === 'string' ? input.slug.trim() : typeof input.id === 'string' ? input.id.trim() : ''
  if (!slug) errors.push('slug is required')
  else if (!/^[a-z0-9-]+$/.test(slug)) errors.push('slug must be lowercase letters, numbers and hyphens')

  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name) errors.push('name is required')

  const family = input.family
  if (!['flask', 'pocket', 'carafe'].includes(String(family))) errors.push('family must be flask, pocket or carafe')

  const capacityMl = Number(input.capacityMl)
  if (!Number.isFinite(capacityMl) || capacityMl <= 0 || !Number.isInteger(capacityMl)) errors.push('capacityMl must be a positive integer')

  const price = Number(input.price)
  if (!Number.isFinite(price) || price < 0) errors.push('price must be a non-negative number')

  const neckRadius = Number(input.neckRadius)
  if (!Number.isFinite(neckRadius) || neckRadius <= 0) errors.push('neckRadius must be a positive number')

  const cap = input.cap
  if (!['threaded', 'cork'].includes(String(cap))) errors.push('cap must be threaded or cork')

  let highlights: string[] = []
  if (input.highlights !== undefined) {
    if (!Array.isArray(input.highlights) || !input.highlights.every((h) => typeof h === 'string')) {
      errors.push('highlights must be an array of strings')
    } else {
      highlights = input.highlights.map((h) => String(h).trim()).filter(Boolean)
    }
  }

  let specs: { label: string; value: string }[] = []
  if (input.specs !== undefined) {
    if (!Array.isArray(input.specs)) errors.push('specs must be an array')
    else {
      const ok = input.specs.every((s) => s && typeof s === 'object' && typeof (s as any).label === 'string' && typeof (s as any).value === 'string')
      if (!ok) errors.push('specs must be objects with label and value strings')
      else specs = input.specs.map((s: any) => ({ label: s.label.trim(), value: s.value.trim() }))
    }
  }

  let silhouette: [number, number][] = []
  if (!Array.isArray(input.silhouette)) {
    errors.push('silhouette must be an array of [radius, height] pairs')
  } else {
    const bad = input.silhouette.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every((n) => typeof n === 'number' && Number.isFinite(n)))
    if (bad) errors.push('silhouette entries must be [number, number]')
    else silhouette = input.silhouette as [number, number][]
    if (silhouette.length < 2) errors.push('silhouette needs at least 2 points')
  }

  let finishes: Finish[] = []
  if (!Array.isArray(input.finishes)) {
    errors.push('finishes must be an array')
  } else {
    const bad = input.finishes.some((f) => !FINISHES.includes(f as Finish))
    if (bad) errors.push('finishes contains an unknown finish')
    else finishes = input.finishes as Finish[]
    if (finishes.length === 0) errors.push('at least one finish is required')
  }

  const id = typeof input.id === 'string' && input.id.trim() ? input.id.trim() : slug
  if (id && !/^[a-z0-9-]+$/.test(id)) errors.push('id must be lowercase letters, numbers and hyphens')

  const sortOrder = input.sortOrder === undefined ? 0 : Number(input.sortOrder)
  if (!Number.isFinite(sortOrder)) errors.push('sortOrder must be a number')

  const imageUrl = typeof input.imageUrl === 'string' ? input.imageUrl.trim() : ''
  if (imageUrl) {
    if (imageUrl.length > 500) errors.push('imageUrl must be 500 characters or fewer')
    else if (!imageUrl.startsWith('/api/images/') && !/^https:\/\//.test(imageUrl)) {
      errors.push('imageUrl must be an uploaded image path or an https URL')
    }
  }

  if (errors.length) return { ok: false, errors }

  return {
    ok: true,
    product: {
      id,
      slug,
      name,
      family: family as ProductFamily,
      capacityMl,
      price,
      note: typeof input.note === 'string' ? input.note.trim() : '',
      summary: typeof input.summary === 'string' ? input.summary.trim() : '',
      story: typeof input.story === 'string' ? input.story.trim() : '',
      imageUrl,
      highlights,
      specs,
      silhouette,
      neckRadius,
      cap: cap as CapType,
      finishes,
      sortOrder,
    },
  }
}

export async function listProducts(db: D1Database): Promise<StoredProduct[]> {
  await ensureSchema(db)
  const { results } = await db.prepare('select * from products order by sort_order asc, name asc').all<any>()
  const rows = results ?? []
  const out: StoredProduct[] = []
  for (const row of rows) {
    const { results: stockResults } = await db.prepare('select finish, quantity from product_stock where product_id = ?').bind(row.id).all<{ finish: string; quantity: number }>()
    out.push(rowToProduct(row, stockResults ?? []))
  }
  return out
}

export async function getProduct(db: D1Database, slug: string): Promise<StoredProduct | null> {
  await ensureSchema(db)
  const row = await db.prepare('select * from products where slug = ? or id = ?').bind(slug, slug).first<any>()
  if (!row) return null
  const { results: stockResults } = await db.prepare('select finish, quantity from product_stock where product_id = ?').bind(row.id).all<{ finish: string; quantity: number }>()
  return rowToProduct(row, stockResults ?? [])
}

export async function createProduct(db: D1Database, input: ProductInput): Promise<StoredProduct> {
  await ensureSchema(db)
  const v = validateProduct(input)
  if (!v.ok) throw new ValidationError(v.errors)
  const p = v.product
  const exists = await db.prepare('select 1 from products where id = ? or slug = ?').bind(p.id, p.slug).first()
  if (exists) throw new ConflictError('A product with this id or slug already exists')
  await db
    .prepare(
      `insert into products (id, slug, name, family, capacity_ml, price, note, summary, story, image_url, highlights, specs, silhouette, neck_radius, cap, finishes, sort_order)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      p.id,
      p.slug,
      p.name,
      p.family,
      p.capacityMl,
      p.price,
      p.note,
      p.summary,
      p.story,
      p.imageUrl,
      JSON.stringify(p.highlights),
      JSON.stringify(p.specs),
      JSON.stringify(p.silhouette),
      p.neckRadius,
      p.cap,
      JSON.stringify(p.finishes),
      p.sortOrder,
    )
    .run()
  for (const f of p.finishes) {
    await db
              .prepare('insert into product_stock (product_id, finish, quantity) values (?, ?, 0) on conflict (product_id, finish) do nothing')
      .bind(p.id, f)
      .run()
  }
  const created = await getProduct(db, p.slug)
  if (!created) throw new Error('product not found after insert')
  return created
}

export async function updateProduct(db: D1Database, id: string, input: ProductInput): Promise<StoredProduct> {
  await ensureSchema(db)
  const existing = await db.prepare('select * from products where id = ? or slug = ?').bind(id, id).first<any>()
  if (!existing) throw new NotFoundError('Product not found')
  const merged: ProductInput = {
    id: existing.id,
    slug: existing.slug,
    name: existing.name,
    family: existing.family,
    capacityMl: existing.capacity_ml,
    price: existing.price,
    note: existing.note,
    summary: existing.summary,
    story: existing.story,
    imageUrl: existing.image_url ?? '',
    highlights: parseJson(existing.highlights, []),
    specs: parseJson(existing.specs, []),
    silhouette: parseJson(existing.silhouette, []),
    neckRadius: existing.neck_radius,
    cap: existing.cap,
    finishes: parseJson(existing.finishes, []),
    sortOrder: existing.sort_order,
    ...input,
  }
  const v = validateProduct(merged)
  if (!v.ok) throw new ValidationError(v.errors)
  const p = v.product
  // if slug/id changed, check conflict
  if (p.id !== existing.id) {
    const clash = await db.prepare('select 1 from products where id = ? or slug = ?').bind(p.id, p.slug).first()
    if (clash) throw new ConflictError('A product with this id or slug already exists')
  }
  await db
    .prepare(
      `update products set id=?, slug=?, name=?, family=?, capacity_ml=?, price=?, note=?, summary=?, story=?, image_url=?, highlights=?, specs=?, silhouette=?, neck_radius=?, cap=?, finishes=?, sort_order=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') where id=?`,
    )
    .bind(
      p.id,
      p.slug,
      p.name,
      p.family,
      p.capacityMl,
      p.price,
      p.note,
      p.summary,
      p.story,
      p.imageUrl,
      JSON.stringify(p.highlights),
      JSON.stringify(p.specs),
      JSON.stringify(p.silhouette),
      p.neckRadius,
      p.cap,
      JSON.stringify(p.finishes),
      p.sortOrder,
      existing.id,
    )
    .run()
  // ensure stock rows
  for (const f of p.finishes) {
    await db
              .prepare('insert into product_stock (product_id, finish, quantity) values (?, ?, 0) on conflict (product_id, finish) do nothing')
      .bind(p.id, f)
      .run()
  }
  // if id changed, move stock rows
  if (p.id !== existing.id) {
    await db.prepare('update product_stock set product_id = ? where product_id = ?').bind(p.id, existing.id).run()
  }
  const updated = await getProduct(db, p.slug)
  if (!updated) throw new NotFoundError('Product not found after update')
  return updated
}

export async function deleteProduct(db: D1Database, id: string): Promise<boolean> {
  await ensureSchema(db)
  const existing = await db.prepare('select id from products where id = ? or slug = ?').bind(id, id).first<{ id: string }>()
  if (!existing) return false
  await db.prepare('delete from product_stock where product_id = ?').bind(existing.id).run()
  await db.prepare('delete from products where id = ?').bind(existing.id).run()
  return true
}

export async function getStock(db: D1Database, productId: string): Promise<{ finish: Finish; quantity: number }[]> {
  await ensureSchema(db)
  const { results } = await db.prepare('select finish, quantity from product_stock where product_id = ?').bind(productId).all<{ finish: string; quantity: number }>()
  return (results ?? []).map((r) => ({ finish: r.finish as Finish, quantity: r.quantity }))
}

export async function setStock(db: D1Database, productId: string, finish: Finish, quantity: number): Promise<void> {
  await ensureSchema(db)
  if (!FINISHES.includes(finish)) throw new ValidationError(['unknown finish'])
  if (!Number.isInteger(quantity) || quantity < 0) throw new ValidationError(['quantity must be a non-negative integer'])
  const exists = await db.prepare('select 1 from products where id = ?').bind(productId).first()
  if (!exists) throw new NotFoundError('Product not found')
  await db
    .prepare('insert into product_stock (product_id, finish, quantity) values (?, ?, ?) on conflict (product_id, finish) do update set quantity = excluded.quantity')
    .bind(productId, finish, quantity)
    .run()
}

export async function adjustStock(db: D1Database, productId: string, finish: Finish, delta: number): Promise<number> {
  await ensureSchema(db)
  if (!FINISHES.includes(finish)) throw new ValidationError(['unknown finish'])
  if (!Number.isInteger(delta)) throw new ValidationError(['delta must be an integer'])
  const exists = await db.prepare('select 1 from products where id = ?').bind(productId).first()
  if (!exists) throw new NotFoundError('Product not found')
  const row = await db.prepare('select quantity from product_stock where product_id = ? and finish = ?').bind(productId, finish).first<{ quantity: number }>()
  const current = row?.quantity ?? 0
  const next = current + delta
  if (next < 0) throw new ValidationError(['stock cannot go below zero'])
  await db
    .prepare('insert into product_stock (product_id, finish, quantity) values (?, ?, ?) on conflict (product_id, finish) do update set quantity = excluded.quantity')
    .bind(productId, finish, next)
    .run()
  return next
}

export async function recordOrder(
  db: D1Database,
  input: { productId: string; finish: Finish; quantity: number; note?: string | null },
): Promise<Order> {
  await ensureSchema(db)
  if (!FINISHES.includes(input.finish)) throw new ValidationError(['unknown finish'])
  const q = Number(input.quantity)
  if (!Number.isInteger(q) || q <= 0) throw new ValidationError(['quantity must be a positive integer'])
  const product = await db.prepare('select id, price from products where id = ? or slug = ?').bind(input.productId, input.productId).first<{ id: string; price: number }>()
  if (!product) throw new NotFoundError('Product not found')
  // ensure stock row exists
  const stockRow = await db.prepare('select quantity from product_stock where product_id = ? and finish = ?').bind(product.id, input.finish).first<{ quantity: number }>()
  const current = stockRow?.quantity ?? 0
  if (current < q) throw new ValidationError(['not enough stock'])
  const next = current - q
  await db
    .prepare('insert into product_stock (product_id, finish, quantity) values (?, ?, ?) on conflict (product_id, finish) do update set quantity = excluded.quantity')
    .bind(product.id, input.finish, next)
    .run()
  const result = await db
    .prepare('insert into orders (product_id, finish, quantity, unit_price, note) values (?, ?, ?, ?, ?)')
    .bind(product.id, input.finish, q, product.price, input.note ?? null)
    .run()
  const id = result.meta?.last_row_id
  const row = await db.prepare('select * from orders where id = ?').bind(id).first<any>()
  return {
    id: row.id,
    productId: row.product_id,
    finish: row.finish,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    note: row.note,
    createdAt: row.created_at,
  }
}

export async function listOrders(db: D1Database, limit = 50): Promise<Order[]> {
  await ensureSchema(db)
  const { results } = await db.prepare('select * from orders order by created_at desc, id desc limit ?').bind(limit).all<any>()
  return (results ?? []).map((r) => ({
    id: r.id,
    productId: r.product_id,
    finish: r.finish,
    quantity: r.quantity,
    unitPrice: r.unit_price,
    note: r.note,
    createdAt: r.created_at,
  }))
}

export async function lowStock(db: D1Database, threshold = 5): Promise<{ productId: string; finish: Finish; quantity: number }[]> {
  await ensureSchema(db)
  const { results } = await db
    .prepare('select product_id, finish, quantity from product_stock where quantity <= ? order by quantity asc')
    .bind(threshold)
    .all<{ product_id: string; finish: string; quantity: number }>()
  return (results ?? []).map((r) => ({ productId: r.product_id, finish: r.finish as Finish, quantity: r.quantity }))
}

// Sessions
export async function createSession(db: D1Database, token: string, expiresAt: string): Promise<void> {
  await ensureSchema(db)
  await db.prepare('insert into admin_sessions (token, expires_at) values (?, ?)').bind(token, expiresAt).run()
}

export async function verifySession(db: D1Database, token: string): Promise<boolean> {
  await ensureSchema(db)
  const row = await db.prepare('select expires_at from admin_sessions where token = ?').bind(token).first<{ expires_at: string }>()
  if (!row) return false
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await db.prepare('delete from admin_sessions where token = ?').bind(token).run()
    return false
  }
  return true
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  await ensureSchema(db)
  await db.prepare('delete from admin_sessions where token = ?').bind(token).run()
}

export function makeToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
