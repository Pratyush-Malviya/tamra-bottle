# Admin Panel Plan — Tamra storefront

Goal: let the workshop manage products and stock from a browser, without
editing code. Single shared admin password. Products and stock only (copy
stays in code).

## Current state

- Products are hard-coded in `src/content.ts` (`products` array). The shop
  and product pages import them directly.
- Stock does not exist anywhere.
- Data lives in Cloudflare D1 (binding `DB`), reached only from the Worker
  in `src/worker/index.ts`. The only existing table is `subscribers`.
- The frontend is a React SPA with a tiny history router (`src/lib/router.tsx`).
  Routes: `/`, `/shop`, `/shop/<slug>`.

## Decisions from scoping

- Auth: single shared password in env var `ADMIN_PASSWORD`. Login returns a
  session token stored in D1 (`admin_sessions`) with a 7-day expiry. Token
  sent as `Authorization: Bearer <token>`.
- Inventory: stock count per product + finish, manual adjust, and a "record
  sale" action that decrements stock and writes an `orders` row.
- Scope: products and stock only. Marketing copy stays in `content.ts`.

## Data model (D1)

New tables (created on first use, like subscribers):

1. `products`
   - `id` text primary key (slug, e.g. `flask-750`)
   - `slug` text not null unique
   - `name` text not null
   - `family` text not null check in ('flask','pocket','carafe')
   - `capacity_ml` integer not null
   - `price` real not null
   - `note` text not null default ''
   - `summary` text not null default ''
   - `story` text not null default ''
   - `highlights` text not null default '[]' (JSON array of strings)
   - `specs` text not null default '[]' (JSON array of {label,value})
   - `silhouette` text not null (JSON array of [r,h] pairs)
   - `neck_radius` real not null
   - `cap` text not null check in ('threaded','cork')
   - `finishes` text not null default '[]' (JSON array of finish ids)
   - `created_at`, `updated_at` text
   - `sort_order` integer not null default 0

2. `product_stock`
   - `product_id` text not null references products(id)
   - `finish` text not null
   - `quantity` integer not null default 0
   - primary key (product_id, finish)

3. `orders`
   - `id` integer primary key autoincrement
   - `product_id` text not null
   - `finish` text not null
   - `quantity` integer not null
   - `unit_price` real not null
   - `created_at` text not null default now
   - `note` text (optional, e.g. "walk-in sale")

4. `admin_sessions`
   - `token` text primary key
   - `created_at` text not null
   - `expires_at` text not null

Migration file: `db/migrations/002_admin.sql` with the same statements.

## API (Worker)

Public:
- `GET /api/products` -> list of products (with stock per finish).
- `GET /api/products/:slug` -> one product.

Admin (requires `Authorization: Bearer <token>`):
- `POST /api/admin/login` body `{password}` -> `{token, expiresAt}`.
- `POST /api/admin/logout` -> clears session.
- `GET /api/admin/products` -> list (admin view, includes stock).
- `POST /api/admin/products` body product -> create.
- `PUT /api/admin/products/:id` body product -> update.
- `DELETE /api/admin/products/:id` -> delete (and its stock/orders? keep orders, delete stock).
- `PATCH /api/admin/products/:id/stock` body `{finish, quantity}` -> set stock.
- `POST /api/admin/products/:id/stock/adjust` body `{finish, delta}` -> add/remove units.
- `POST /api/admin/orders` body `{productId, finish, quantity, note}` -> record sale, decrement stock, return order.
- `GET /api/admin/orders` -> recent orders.
- `GET /api/admin/stock` -> low-stock summary (quantity <= 5).

Validation: reuse the `Product` shape; validate silhouette is an array of
[number, number] pairs; validate finishes subset of ['polished','brushed','aged'];
validate price >= 0, capacity > 0. Reject malformed input with 400 JSON.

Auth middleware: a Hono middleware on `/api/admin/*` (except login) that reads
the bearer token, checks `admin_sessions`, and returns 401 if missing/expired.

## Frontend changes

1. Data layer: new `src/lib/products.ts` with `fetchProducts()` and
   `fetchProduct(slug)` hitting `/api/products`. Cache in module-level
   promise; revalidate on admin save. Keep `content.ts` products as a
   fallback for offline/dev so the site never breaks if the API is down.

2. `Shop.tsx` and `ProductPage.tsx`: read products from the hook
   `useProducts()` instead of the static array. Show a loading state and an
   empty state.

3. Router: add `/admin` and `/admin/login`. `App.tsx` renders `<Admin />`
   for those paths. Nav hides on admin pages.

4. Admin UI (`src/pages/Admin.tsx` + components):
   - Login screen (password field).
   - Dashboard with tabs: Products, Stock, Orders.
   - Products tab: table of products, "New product" button, edit form.
     Edit form fields: id/slug, name, family, capacity, price, note, summary,
     story, highlights (one per line), specs (label/value rows), silhouette
     (textarea with JSON, plus a small preview), neck radius, cap, finishes
     (checkboxes), sort order. Live 3D preview using `ProductScene`.
   - Stock tab: per product/finish quantity, inline edit, adjust +/-, low-stock
     highlight.
   - Orders tab: recent orders list, "Record sale" form (product, finish,
     quantity, note) that decrements stock.
   - Logout button.

5. Admin styling: reuse existing design tokens (bg, surface, primary, etc.)
   and Tailwind classes. Keep it simple: tables + forms. No new design system.

## File plan (new / changed)

New:
- `db/migrations/002_admin.sql`
- `src/server/products.ts` (D1 access: list/get/create/update/delete, stock,
  orders, sessions)
- `src/lib/products.ts` (client fetch + cache)
- `src/pages/Admin.tsx`
- `src/components/admin/*` (LoginForm, ProductForm, StockTable, OrdersTable)
- `tests/admin.test.ts` (auth + CRUD + stock adjust)

Changed:
- `src/worker/index.ts` (new routes + auth middleware)
- `src/content.ts` (keep products as seed/fallback; add `admin` copy)
- `src/App.tsx` (admin routes)
- `src/sections/Nav.tsx` (hide on admin)
- `src/pages/Shop.tsx`, `src/pages/ProductPage.tsx` (use fetched products)
- `wrangler.jsonc` (no change needed; D1 binding exists)

Seed: on first run of `/api/products` with an empty products table, insert the
three current products from a seed module so the live site keeps working.
Seed lives in `src/server/seed.ts`.

## Phases

Phase 1 — Backend (D1 + API + auth + tests)
- Add migration file and server module.
- Add routes and middleware to worker.
- Seed products on empty table.
- Tests for login, CRUD, stock, orders.

Phase 2 — Frontend data layer
- `useProducts` hook, fetch with fallback.
- Update Shop and ProductPage.

Phase 3 — Admin UI
- Login + dashboard + forms + preview.
- Stock and orders tabs.

Phase 4 — Polish and deploy
- Loading/empty/error states.
- Typecheck + build + tests.
- Push + deploy + smoke test on desktop and mobile.

## Risks / open items

- Silhouette editing by hand is error-prone; the form shows a live 3D preview
  to catch mistakes. Consider adding a simple point editor later (out of scope).
- Image upload: the site has no product photos (3D only), so none needed. If
  marketing images are wanted later, use Cloudflare R2 (not available in this
  Sites setup) or store base64 in D1 (not recommended).
- Admin password must be set as a secret env var in the Sites dashboard before
  deploy; otherwise login is disabled.
- D1 is the only store reachable from a Sites Worker; no external DB.
- Stock is per finish; a product with one finish has one stock row.

## Out of scope (not built)

- Customer checkout / payments (needs Stripe/Razorpay account).
- Multi-user admin roles, audit log, email notifications.
- Editing marketing copy from the panel.
- Image uploads.

## Success check

- `/admin` shows a login; wrong password rejected.
- After login: create a product, edit it, delete it; stock adjusts; record a
  sale decrements stock and shows in orders.
- Public `/shop` and `/shop/<slug>` reflect admin changes after refresh.
- Typecheck and tests pass; build succeeds.
