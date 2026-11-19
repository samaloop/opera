create table if not exists public.programs (
 id text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 payload jsonb not null,
 updated_at timestamptz not null default now(),
 primary key (user_id, id)
);
alter table public.programs enable row level security;
drop policy if exists "Users own their programs" on public.programs;
create policy "Users own their programs" on public.programs for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
