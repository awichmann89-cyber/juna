-- juna · Sonstiges (Kanban-Board) und Inventar

-- Reihenfolge innerhalb einer Board-Spalte (nur für kind = 'thema', im UI „Sonstiges“)
alter table public.actions add column board_position integer not null default 0;
grant update (board_position) on public.actions to juna_app;

-- ---------------------------------------------------------------------------
-- Inventar der Leiterrunde
-- ---------------------------------------------------------------------------
create table public.inventory_items (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 160),
  category    text check (category is null or char_length(btrim(category)) between 1 and 60),
  quantity    integer not null default 1 check (quantity between 0 and 100000),
  location    text check (location is null or char_length(location) <= 200),
  condition   text not null default 'gut' check (condition in ('gut', 'reparatur', 'defekt')),
  lent_to     text check (lent_to is null or char_length(btrim(lent_to)) between 1 and 160),
  note        text check (note is null or char_length(note) <= 2000),
  created_by  text references auth."user" (id) on delete set null default app.current_user_id(),
  updated_by  text references auth."user" (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index inventory_items_org_idx on public.inventory_items (org_id, category, name);
create trigger inventory_items_touch before update on public.inventory_items
  for each row execute function app.touch_updated_by();

-- RLS: Alle Mitglieder lesen und schreiben, löschen dürfen nur Admins
alter table public.inventory_items enable row level security;
revoke all on public.inventory_items from public;
grant select, insert, delete on public.inventory_items to juna_app;
grant update (name, category, quantity, location, condition, lent_to, note, updated_by, updated_at)
  on public.inventory_items to juna_app;

create policy inventory_items_select on public.inventory_items for select to juna_app
  using (org_id = app.current_org_id());
create policy inventory_items_insert on public.inventory_items for insert to juna_app
  with check (org_id = app.current_org_id());
create policy inventory_items_update on public.inventory_items for update to juna_app
  using (org_id = app.current_org_id()) with check (org_id = app.current_org_id());
create policy inventory_items_delete on public.inventory_items for delete to juna_app
  using (org_id = app.current_org_id() and app.is_org_admin());
