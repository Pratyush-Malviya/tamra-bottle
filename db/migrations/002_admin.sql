-- Admin panel tables for the Tamra storefront.
-- SQLite dialect, runs against the site's D1 database. The Worker applies
-- the same idempotent statements on first use, so no migration step is needed.

create table if not exists products (
  id text primary key,
  slug text not null unique,
  name text not null,
  family text not null check (family in ('flask', 'pocket', 'carafe')),
  capacity_ml integer not null,
  price real not null,
  note text not null default '',
  summary text not null default '',
  story text not null default '',
  highlights text not null default '[]',
  specs text not null default '[]',
  silhouette text not null,
  neck_radius real not null,
  cap text not null check (cap in ('threaded', 'cork')),
  finishes text not null default '[]',
  sort_order integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index if not exists products_sort_order_idx on products (sort_order, name);

create table if not exists product_stock (
  product_id text not null,
  finish text not null,
  quantity integer not null default 0,
  primary key (product_id, finish),
  foreign key (product_id) references products (id) on delete cascade
);

create table if not exists orders (
  id integer primary key autoincrement,
  product_id text not null,
  finish text not null,
  quantity integer not null,
  unit_price real not null,
  note text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index if not exists orders_created_at_idx on orders (created_at desc);

create table if not exists admin_sessions (
  token text primary key,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at text not null
);
