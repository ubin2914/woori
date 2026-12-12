-- 우리: schema, row level security, RPCs.
-- Dates are `date` (no time zone); times are `time`. All "today" logic uses Asia/Seoul.

-- gen_random_uuid() is built in (PG13+)

-- ── tables ──────────────────────────────────────────────────────────────
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  started_on date not null,
  anniv_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  role text not null check (role in ('A','B')),
  name text not null default '' check (char_length(name) <= 12),
  nickname text not null default '' check (char_length(nickname) <= 12),
  birthday date,
  color text not null check (color in ('pink','blue')),
  avatar_path text,
  updated_at timestamptz not null default now(),
  unique (couple_id, role),
  constraint members_color_unique unique (couple_id, color) deferrable initially immediate
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  memo text not null default '' check (char_length(memo) <= 500),
  visibility text not null check (visibility in ('private','shared')),
  all_day boolean not null default true,
  start_date date not null,
  end_date date not null,
  start_time time,
  end_time time,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index on public.events (couple_id, start_date);

create table public.date_requests (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  date date not null,
  requester_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','confirmed','declined','cancelled')),
  responded_by uuid references auth.users(id),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- one live request per day
create unique index date_requests_one_live on public.date_requests (couple_id, date) where status in ('pending','confirmed');

create table public.unavailable_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  month char(7) not null check (month ~ '^\d{4}-\d{2}$'),
  author_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 80),
  done boolean not null default false,
  done_at timestamptz,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.wishes (couple_id, month);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create table public.notification_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  all_on boolean not null default true,
  date_on boolean not null default true,
  shared_on boolean not null default true,
  wish_on boolean not null default true,
  anniversary_on boolean not null default true,
  anniversary_offsets int[] not null default '{0,1}'
);

create table public.notification_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  ref_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref_key)
);

-- ── helpers ─────────────────────────────────────────────────────────────
create or replace function public.my_couple() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from public.members where user_id = auth.uid()
$$;

create or replace function public.seoul_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Seoul')::date $$;

create or replace function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and to_jsonb(new) ? 'version' then new.version := old.version + 1; end if;
  return new;
end $$;
create trigger t_events before update on public.events for each row execute function public.touch();
create trigger t_requests before update on public.date_requests for each row execute function public.touch();
create trigger t_wishes before update on public.wishes for each row execute function public.touch();
create trigger t_members before update on public.members for each row execute function public.touch();

-- ── row level security ─────────────────────────────────────────────────
alter table public.couples enable row level security;
alter table public.members enable row level security;
alter table public.events enable row level security;
alter table public.date_requests enable row level security;
alter table public.unavailable_days enable row level security;
alter table public.wishes enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.notification_log enable row level security;  -- no policies: server only

revoke all on all tables in schema public from anon;

create policy couples_read on public.couples for select to authenticated using (id = public.my_couple());
create policy couples_update on public.couples for update to authenticated using (id = public.my_couple()) with check (id = public.my_couple());

create policy members_read on public.members for select to authenticated using (couple_id = public.my_couple());
create policy members_update_self on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = public.my_couple());

-- private events are invisible to the partner at the database level
create policy events_read on public.events for select to authenticated
  using (couple_id = public.my_couple() and (visibility = 'shared' or author_id = auth.uid()));
create policy events_insert on public.events for insert to authenticated
  with check (couple_id = public.my_couple() and author_id = auth.uid());
create policy events_update on public.events for update to authenticated
  using (couple_id = public.my_couple() and (visibility = 'shared' or author_id = auth.uid()))
  with check (couple_id = public.my_couple() and (visibility = 'shared' or author_id = auth.uid()));
create policy events_delete on public.events for delete to authenticated
  using (couple_id = public.my_couple() and author_id = auth.uid());

-- requests: read only; changes go through the RPCs below
create policy requests_read on public.date_requests for select to authenticated using (couple_id = public.my_couple());

create policy unavailable_read on public.unavailable_days for select to authenticated using (couple_id = public.my_couple());
create policy unavailable_insert on public.unavailable_days for insert to authenticated
  with check (couple_id = public.my_couple() and user_id = auth.uid());
create policy unavailable_delete on public.unavailable_days for delete to authenticated using (user_id = auth.uid());

create policy wishes_read on public.wishes for select to authenticated using (couple_id = public.my_couple());
create policy wishes_insert on public.wishes for insert to authenticated with check (couple_id = public.my_couple() and author_id = auth.uid());
create policy wishes_update on public.wishes for update to authenticated using (couple_id = public.my_couple()) with check (couple_id = public.my_couple());
create policy wishes_delete on public.wishes for delete to authenticated using (couple_id = public.my_couple());

create policy push_own on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy prefs_own on public.notification_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── date request RPCs ──────────────────────────────────────────────────
create or replace function public.request_date(p_date date) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); r public.date_requests;
begin
  if c is null then raise exception 'not_member'; end if;
  if p_date < public.seoul_today() then raise exception 'past_date'; end if;
  if exists (select 1 from unavailable_days where couple_id = c and date = p_date) then raise exception 'unavailable'; end if;
  insert into date_requests (couple_id, date, requester_id, status) values (c, p_date, auth.uid(), 'pending') returning * into r;
  return r;
exception when unique_violation then raise exception 'already_requested';
end $$;

create or replace function public.respond_date(p_id uuid, p_accept boolean) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests;
begin
  update date_requests set status = case when p_accept then 'confirmed' else 'declined' end, responded_by = auth.uid()
   where id = p_id and couple_id = public.my_couple() and status = 'pending' and requester_id <> auth.uid()
   returning * into r;
  if r.id is null then raise exception 'stale'; end if;
  return r;
end $$;

-- requester cancels a pending request; either person cancels a confirmed date
create or replace function public.cancel_date(p_id uuid) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests;
begin
  update date_requests set status = 'cancelled'
   where id = p_id and couple_id = public.my_couple()
     and (status = 'confirmed' or (status = 'pending' and requester_id = auth.uid()))
   returning * into r;
  if r.id is null then raise exception 'stale'; end if;
  return r;
end $$;

-- swap the two people's colours in one statement
create or replace function public.set_my_color(p_color text) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple();
begin
  if p_color not in ('pink','blue') then raise exception 'bad_color'; end if;
  set constraints members_color_unique deferred;
  update members set color = case when user_id = auth.uid() then p_color else (case when p_color = 'pink' then 'blue' else 'pink' end) end
   where couple_id = c;
end $$;

-- move unfinished wishes to the next month
create or replace function public.carry_over_wishes(p_month char(7)) returns int
language sql security definer set search_path = public as $$
  with m as (
    update wishes set month = to_char(to_date(p_month || '-01', 'YYYY-MM-DD') + interval '1 month', 'YYYY-MM')
     where couple_id = public.my_couple() and month = p_month and not done returning 1)
  select count(*)::int from m
$$;

revoke execute on all functions in schema public from anon, public;
grant execute on function public.my_couple, public.seoul_today, public.request_date, public.respond_date,
  public.cancel_date, public.set_my_color, public.carry_over_wishes to authenticated;

-- ── realtime ───────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.events, public.date_requests, public.unavailable_days,
  public.wishes, public.members, public.couples;

-- ── storage: private avatars at {couple_id}/{user_id}.jpg ──────────────
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false) on conflict (id) do nothing;
create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.my_couple()::text);
create policy avatars_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.my_couple()::text and storage.filename(name) like auth.uid()::text || '.%');
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.my_couple()::text and storage.filename(name) like auth.uid()::text || '.%');
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.my_couple()::text and storage.filename(name) like auth.uid()::text || '.%');
