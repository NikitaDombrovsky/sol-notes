begin;
create table if not exists public.sol_vaults (
  owner uuid primary key references auth.users(id) on delete cascade,
  notes jsonb not null check (jsonb_typeof(notes) = 'array'),
  positions jsonb not null default '{}' check (jsonb_typeof(positions) = 'object'),
  version bigint not null check (version > 0)
);
alter table public.sol_vaults enable row level security;
revoke all on public.sol_vaults from public, anon, authenticated;
grant select,insert,update on public.sol_vaults to authenticated;
drop policy if exists sol_read on public.sol_vaults;
create policy sol_read on public.sol_vaults for select to authenticated using (owner=(select auth.uid()));
drop policy if exists sol_create on public.sol_vaults;
create policy sol_create on public.sol_vaults for insert to authenticated with check (owner=(select auth.uid()));
drop policy if exists sol_write on public.sol_vaults;
create policy sol_write on public.sol_vaults for update to authenticated using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
commit;
