// Server-only data access for the launch list in the footer. Rows live in the
// site's D1 database (the `DB` binding), which is the only SQL store a Worker
// deployed on Sites can reach — a Postgres pool cannot open a socket there.
// Every value goes in as a bound parameter; nothing is concatenated into SQL.

export const finishes = ['polished', 'brushed', 'aged'] as const
export type Finish = (typeof finishes)[number]

export type SubscriberRow = {
  id: number
  finish: Finish
  createdAt: string
}

export type SubscriberSummary = {
  total: number
  recent: { finish: Finish; createdAt: string }[]
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Trimmed, lowercased address, or null when it is not a plausible email. */
export function readEmail(value: unknown): string | null {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return emailPattern.test(email) ? email : null
}

export function readFinish(value: unknown): Finish {
  return finishes.includes(value as Finish) ? (value as Finish) : 'brushed'
}

// D1 has no runtime migration runner, so the table is created on first use.
// The statements are idempotent and kept in step with db/migrations. They go
// through batch() rather than exec(): exec() splits on newlines, so a wrapped
// statement would be cut in half. Each string below stays on one line.
const schema = [
  "create table if not exists subscribers (id integer primary key autoincrement, email text not null unique, finish text not null default 'brushed' check (finish in ('polished', 'brushed', 'aged')), created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))",
  'create index if not exists subscribers_created_at_idx on subscribers (created_at desc)',
]

// One setup per isolate. A failure resets it so the next request can retry.
let ready: Promise<void> | null = null

export function ensureSchema(db: D1Database): Promise<void> {
  if (!ready) {
    ready = db
      .batch(schema.map((statement) => db.prepare(statement)))
      .then(() => undefined)
      .catch((error: unknown) => {
        ready = null
        throw error
      })
  }
  return ready
}

/** True when the address was new; false when it was already on the list. */
export async function addSubscriber(db: D1Database, email: string, finish: Finish): Promise<boolean> {
  await ensureSchema(db)
  const result = await db
    .prepare('insert into subscribers (email, finish) values (?, ?) on conflict (email) do nothing')
    .bind(email, finish)
    .run()
  return (result.meta?.changes ?? 0) > 0
}

export async function listSubscribers(db: D1Database, limit: number): Promise<SubscriberRow[]> {
  await ensureSchema(db)
  const { results } = await db
    .prepare(
      `select id, finish, created_at as "createdAt"
       from subscribers
       order by created_at desc, id desc
       limit ?`,
    )
    .bind(limit)
    .all<SubscriberRow>()
  return results ?? []
}

export async function countSubscribers(db: D1Database): Promise<number> {
  await ensureSchema(db)
  const row = await db.prepare('select count(*) as total from subscribers').first<{ total: number }>()
  return row?.total ?? 0
}

/** Count plus the freshest rows, with addresses left out. */
export async function readLaunchList(db: D1Database, limit = 3): Promise<SubscriberSummary> {
  const [total, recent] = await Promise.all([countSubscribers(db), listSubscribers(db, limit)])
  return {
    total,
    recent: recent.map((row) => ({ finish: row.finish, createdAt: new Date(row.createdAt).toISOString() })),
  }
}
