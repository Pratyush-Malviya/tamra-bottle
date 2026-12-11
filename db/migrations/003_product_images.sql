-- Product photos live in the R2 bucket (`IMAGES`) under `products/<uuid>.<ext>`.
-- The Worker adds this column on first use, so no migration step is needed.

alter table products add column image_url text not null default '';
