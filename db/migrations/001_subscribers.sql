-- Launch list captured by the footer form on the product page.
-- SQLite dialect: this runs against the site's D1 database. The Worker applies
-- the same idempotent statements on first use (src/server/subscribers.ts), so
-- no migration step is needed on deploy.
create table if not exists subscribers (
  id integer primary key autoincrement,
  email text not null unique,
  finish text not null default 'brushed'
    check (finish in ('polished', 'brushed', 'aged')),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index if not exists subscribers_created_at_idx on subscribers (created_at desc);
