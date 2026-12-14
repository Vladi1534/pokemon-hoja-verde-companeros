-- Only personal Kanto saves. No Auth sessions, room sessions or passwords.
create table public.kanto_saves (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  revision uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  save jsonb not null check (
    octet_length(save::text) <= 1048576 and
    jsonb_typeof(save) = 'object' and
    save ?& array['key','portable'] and
    save - 'key' - 'portable' = '{}'::jsonb and
    coalesce((save ->> 'key') ~ '^[0-9a-f]{36}$',false) and
    coalesce(save #>> '{portable,format}' = 'kanto-personal',false) and
    coalesce(save #>> '{portable,version}' = '1',false) and
    coalesce(jsonb_typeof(save #> '{portable,trainer}') = 'object',false)
  ),
  primary key (owner_id, slot)
);
alter table public.kanto_saves enable row level security;
revoke all on public.kanto_saves from public, anon, authenticated;
grant select, insert(owner_id,slot,save), update(save) on public.kanto_saves to authenticated;
create policy "Read own slots" on public.kanto_saves for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Create own slots" on public.kanto_saves for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Write own slots" on public.kanto_saves for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- The client supplies the revision it saw as a filter, never as a value.
create function public.kanto_next_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.kanto_next_revision() from public, anon, authenticated;
create trigger kanto_revision before update on public.kanto_saves
  for each row execute function public.kanto_next_revision();
