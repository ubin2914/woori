-- In-app notification list: one row per notification the server sends (or would send) to a member.
-- Written only by the notify edge function (service role). Each member reads and marks only their own rows.
create table if not exists public.inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  title text not null check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 300),
  url text not null default '',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists inbox_user_time on public.inbox (user_id, created_at desc);
alter table public.inbox enable row level security;
drop policy if exists inbox_select on public.inbox;
create policy inbox_select on public.inbox for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists inbox_read on public.inbox;
create policy inbox_read on public.inbox for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.inbox from anon, authenticated;
grant select on public.inbox to authenticated;
grant update (read_at) on public.inbox to authenticated;
grant select, insert, update, delete on public.inbox to service_role;
alter table public.inbox replica identity full;
alter publication supabase_realtime add table public.inbox;
