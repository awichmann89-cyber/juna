-- juna · Themen (organisatorische Punkte ohne Termin) und Wiki

-- ---------------------------------------------------------------------------
-- Themen sind Aktionen ohne Termin und Reihe. So funktionieren Aufgaben, Verantwortliche,
-- Dateien, Notizen und die Agenda der Leiterrunde unverändert auch für sie.
-- Status: geplant = offen, in_planung = in Arbeit, idee = zurückgestellt, abgeschlossen = erledigt
-- ---------------------------------------------------------------------------
alter table public.actions add column kind text not null default 'aktion'
  constraint actions_kind_valid check (kind in ('aktion', 'thema'));

alter table public.actions drop constraint actions_date_required;
alter table public.actions add constraint actions_date_required
  check (date is not null or status = 'idee' or kind = 'thema');
alter table public.actions add constraint actions_topic_shape
  check (kind <> 'thema' or (date is null and end_date is null and start_time is null and end_time is null
                             and series_id is null and status <> 'durchgefuehrt'));
create index actions_org_topics_idx on public.actions (org_id, status) where kind = 'thema';
-- Bewusst kein Update-Recht auf „kind“: Die Art steht beim Anlegen fest.

-- ---------------------------------------------------------------------------
-- Wiki: dauerhaftes Wissen der Leiterrunde
-- ---------------------------------------------------------------------------
create table public.wiki_pages (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.organizations (id) on delete cascade,
  title             text not null check (char_length(btrim(title)) between 2 and 160),
  category          text check (category is null or char_length(btrim(category)) between 1 and 60),
  -- Inhalt: BlockNote-Dokument + Klartext (wie bei Aktionen)
  notes             jsonb,
  notes_text        text not null default '',
  notes_version     integer not null default 0,
  notes_updated_at  timestamptz,
  notes_updated_by  text references auth."user" (id) on delete set null,
  created_by        text references auth."user" (id) on delete set null default app.current_user_id(),
  updated_by        text references auth."user" (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint wiki_pages_notes_size check (notes is null or pg_column_size(notes) <= 1000000)
);
create index wiki_pages_org_idx on public.wiki_pages (org_id, category, title);
create trigger wiki_pages_touch before update on public.wiki_pages
  for each row execute function app.touch_updated_by();

-- RLS: Alle Mitglieder lesen und schreiben, löschen dürfen nur Admins
alter table public.wiki_pages enable row level security;
revoke all on public.wiki_pages from public;
grant select, insert, delete on public.wiki_pages to juna_app;
grant update (title, category, notes, notes_text, notes_version, notes_updated_at, notes_updated_by,
              updated_by, updated_at) on public.wiki_pages to juna_app;

create policy wiki_pages_select on public.wiki_pages for select to juna_app
  using (org_id = app.current_org_id());
create policy wiki_pages_insert on public.wiki_pages for insert to juna_app
  with check (org_id = app.current_org_id());
create policy wiki_pages_update on public.wiki_pages for update to juna_app
  using (org_id = app.current_org_id()) with check (org_id = app.current_org_id());
create policy wiki_pages_delete on public.wiki_pages for delete to juna_app
  using (org_id = app.current_org_id() and app.is_org_admin());
