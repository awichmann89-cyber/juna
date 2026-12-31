-- juna · Finanzen: Einnahmen und Ausgaben, optional einer Aktion oder einem Punkt unter „Sonstiges“ zugeordnet

create table public.finance_entries (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations (id) on delete cascade,
  action_id     uuid,
  kind          text not null check (kind in ('einnahme', 'ausgabe')),
  title         text not null check (char_length(btrim(title)) between 2 and 160),
  -- Beträge immer in Cent und positiv, das Vorzeichen ergibt sich aus kind
  amount_cents  integer not null check (amount_cents between 1 and 99999999),
  date          date not null,
  -- Wer die Ausgabe privat ausgelegt hat (null = direkt aus der Kasse)
  paid_by       text,
  reimbursed    boolean not null default false,
  note          text check (note is null or char_length(note) <= 2000),
  created_by    text references auth."user" (id) on delete set null default app.current_user_id(),
  updated_by    text references auth."user" (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint finance_entries_advance check (kind = 'ausgabe' or (paid_by is null and not reimbursed)),
  -- Buchungen bleiben erhalten, wenn die Aktion oder das Mitglied gelöscht wird
  constraint finance_entries_action_fk foreign key (action_id, org_id)
    references public.actions (id, org_id) on delete set null (action_id),
  constraint finance_entries_paid_by_fk foreign key (paid_by, org_id)
    references public.profiles (id, org_id) on delete set null (paid_by)
);
create index finance_entries_org_date_idx on public.finance_entries (org_id, date desc);
create index finance_entries_action_idx on public.finance_entries (action_id);
create trigger finance_entries_touch before update on public.finance_entries
  for each row execute function app.touch_updated_by();

-- RLS: Alle Mitglieder lesen und erfassen; ändern und löschen, wer erfasst hat, oder Admins
alter table public.finance_entries enable row level security;
revoke all on public.finance_entries from public;
grant select, insert, delete on public.finance_entries to juna_app;
grant update (action_id, kind, title, amount_cents, date, paid_by, reimbursed, note, updated_by, updated_at)
  on public.finance_entries to juna_app;

create policy finance_entries_select on public.finance_entries for select to juna_app
  using (org_id = app.current_org_id());
create policy finance_entries_insert on public.finance_entries for insert to juna_app
  with check (org_id = app.current_org_id() and created_by = app.current_user_id());
create policy finance_entries_update on public.finance_entries for update to juna_app
  using (org_id = app.current_org_id() and (created_by = app.current_user_id() or app.is_org_admin()))
  with check (org_id = app.current_org_id());
create policy finance_entries_delete on public.finance_entries for delete to juna_app
  using (org_id = app.current_org_id() and (created_by = app.current_user_id() or app.is_org_admin()));
