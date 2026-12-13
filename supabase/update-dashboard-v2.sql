-- ============================================================================
-- Dashboard v2 — à exécuter UNE FOIS dans Supabase → SQL Editor → Run.
-- Sans danger à relancer (tout est en « if not exists »).
--
-- Ajoute :
--   1. le suivi des demandes (statut, notes) sur les messages de contact ;
--   2. la table des statistiques de visites (page_views) — sans cookie,
--      sans adresse IP, sans donnée personnelle ;
--   3. la table des abonnés à la newsletter.
-- ============================================================================

-- 1. Messages de contact → mini-CRM -----------------------------------------
alter table contact_messages add column if not exists status text not null default 'new';
alter table contact_messages add column if not exists notes text;
alter table contact_messages add column if not exists updated_at timestamptz not null default now();

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_status_check') then
    alter table contact_messages add constraint contact_messages_status_check
      check (status in ('new', 'in_progress', 'quoted', 'won', 'lost', 'archived'));
  end if;
end $$;

drop trigger if exists contact_messages_set_updated_at on contact_messages;
create trigger contact_messages_set_updated_at before update on contact_messages
  for each row execute function set_updated_at();

-- 2. Statistiques de visites -------------------------------------------------
create table if not exists page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null,
  referrer text,
  country text,
  device text,
  lang text,
  session_id text
);
create index if not exists page_views_created_at_idx on page_views (created_at desc);

alter table page_views enable row level security;

drop policy if exists "public insert page views" on page_views;
create policy "public insert page views" on page_views for insert
  with check (
    char_length(path) <= 300
    and (referrer is null or char_length(referrer) <= 200)
    and (country is null or char_length(country) <= 2)
    and (device is null or device in ('mobile', 'tablet', 'desktop'))
    and (lang is null or char_length(lang) <= 5)
    and (session_id is null or char_length(session_id) <= 40)
  );

drop policy if exists "admin read page views" on page_views;
create policy "admin read page views" on page_views for select using (auth.role() = 'authenticated');

drop policy if exists "admin delete page views" on page_views;
create policy "admin delete page views" on page_views for delete using (auth.role() = 'authenticated');

-- 3. Abonnés newsletter ------------------------------------------------------
create table if not exists newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  source text default 'site',
  created_at timestamptz not null default now()
);

alter table newsletter_subscribers enable row level security;

drop policy if exists "public subscribe newsletter" on newsletter_subscribers;
create policy "public subscribe newsletter" on newsletter_subscribers for insert
  with check (char_length(email) between 5 and 200 and (name is null or char_length(name) <= 120));

drop policy if exists "admin full access newsletter" on newsletter_subscribers;
create policy "admin full access newsletter" on newsletter_subscribers for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
