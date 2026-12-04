-- Migration 09 : liaison sécurisée MJ <-> joueur (fil de messages privé par agent, jets de dés compris)
-- À coller dans SQL Editor puis Run ; sans danger si relancé.
create table if not exists public.messages_prives (
  id       uuid primary key default gen_random_uuid(),
  agent    uuid not null references public.agents(id) on delete cascade,
  auteur   uuid not null default auth.uid() references public.profils(id) on delete cascade,
  de_mj    boolean not null default false,
  texte    text not null default '',
  jet      jsonb,
  cree_le  timestamptz not null default now()
);
create index if not exists messages_prives_agent on public.messages_prives (agent, cree_le);
alter table public.messages_prives enable row level security;
grant select, insert, delete on public.messages_prives to authenticated;
revoke all on public.messages_prives from anon;
-- lisible par le MJ et par le seul joueur de l'agent
drop policy if exists messages_lire on public.messages_prives;
create policy messages_lire on public.messages_prives for select to authenticated
  using (public.est_mj() or exists (select 1 from public.agents a where a.id = agent and a.joueur = auth.uid()));
-- le MJ écrit en tant que MJ ; le joueur écrit en son nom, sur son propre agent uniquement
drop policy if exists messages_ecrire on public.messages_prives;
create policy messages_ecrire on public.messages_prives for insert to authenticated
  with check (auteur = auth.uid() and (
    (de_mj and public.est_mj())
    or (not de_mj and exists (select 1 from public.agents a where a.id = agent and a.joueur = auth.uid()))));
drop policy if exists messages_suppr on public.messages_prives;
create policy messages_suppr on public.messages_prives for delete to authenticated using (public.est_mj());
