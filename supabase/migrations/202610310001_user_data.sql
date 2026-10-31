-- Données de l'app (profil, dressing, favoris, historique…) : une ligne par clé enregistrée sur le téléphone.
-- Les photos vont dans le bucket privé wardrobe-backups, sous <user_id>/photos/.
create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  value text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

create policy "Users manage their own data"
on public.user_data for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
