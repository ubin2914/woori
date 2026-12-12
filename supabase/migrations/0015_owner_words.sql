-- 데이트 기록은 기록한 사람(title_by)만 수정·삭제, 상대는 보기 + 한마디 (사용자 2026-12-13)
-- title_by = 기록한 사람. 직접 기록하면 바로 그 사람, 수락으로 확정된 날은 처음 제목·메모를 저장한 사람.

-- existing records: the person who recorded it (requester = responder) owns it
update public.date_requests set title_by = requester_id
 where status = 'confirmed' and title_by is null and requester_id = responded_by;
-- accepted dates that already have a note: the requester owns it
update public.date_requests set title_by = requester_id
 where status = 'confirmed' and title_by is null and (coalesce(title, '') <> '' or coalesce(memo, '') <> '');

create or replace function public.record_date(p_date date, p_message text default '', p_title text default '') returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); r public.date_requests; t text := left(coalesce(trim(p_title), ''), 6); m text := left(coalesce(trim(p_message), ''), 500);
begin
  if c is null then raise exception 'not_member'; end if;
  if p_date >= public.seoul_today() then raise exception 'not_past'; end if;
  if exists (select 1 from unavailable_days where couple_id = c and date = p_date) then raise exception 'unavailable'; end if;
  update date_requests set status = 'confirmed', requester_id = auth.uid(), responded_by = auth.uid(), title = t, memo = m, title_by = auth.uid()
   where couple_id = c and date = p_date and status = 'pending' returning * into r;
  if r.id is not null then return r; end if;
  insert into date_requests (couple_id, date, requester_id, status, responded_by, memo, title, title_by)
  values (c, p_date, auth.uid(), 'confirmed', auth.uid(), m, t, auth.uid()) returning * into r;
  return r;
exception when unique_violation then raise exception 'already_requested';
end $$;

create or replace function public.record_dates(p_dates date[], p_message text default '', p_title text default '') returns int
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); b uuid := gen_random_uuid(); n int := 0; d date; r public.date_requests;
        t text := left(coalesce(trim(p_title), ''), 6); m text := left(coalesce(trim(p_message), ''), 500);
begin
  if c is null then raise exception 'not_member'; end if;
  foreach d in array p_dates loop
    continue when d >= public.seoul_today();
    continue when exists (select 1 from unavailable_days where couple_id = c and date = d);
    continue when exists (select 1 from date_requests where couple_id = c and date = d and status = 'confirmed');
    update date_requests set status = 'confirmed', requester_id = auth.uid(), responded_by = auth.uid(), title = t, memo = m, batch = b, title_by = auth.uid()
     where couple_id = c and date = d and status = 'pending' returning * into r;
    if r.id is null then
      insert into date_requests (couple_id, date, requester_id, status, responded_by, memo, title, title_by, batch)
      values (c, d, auth.uid(), 'confirmed', auth.uid(), m, t, auth.uid(), b);
    end if;
    r := null; n := n + 1;
  end loop;
  return n;
end $$;

-- 제목·메모: 기록한 사람만. 아직 주인이 없으면(수락만 된 날) 처음 저장한 사람이 주인
create or replace function public.update_date_note(p_id uuid, p_title text, p_memo text) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests; t text := left(coalesce(trim(p_title), ''), 6); x public.date_requests; o uuid;
begin
  select * into x from date_requests where id = p_id and couple_id = public.my_couple() and status = 'confirmed';
  if x.id is null then raise exception 'stale'; end if;
  select title_by into o from date_requests
   where couple_id = x.couple_id and status = 'confirmed' and title_by is not null and (id = p_id or (x.batch is not null and batch = x.batch)) limit 1;
  if o is not null and o <> auth.uid() then raise exception 'not_owner'; end if;
  with u as (
    update date_requests set title = t, memo = left(coalesce(trim(p_memo), ''), 500), title_by = auth.uid()
     where couple_id = x.couple_id and status = 'confirmed' and (id = p_id or (x.batch is not null and batch = x.batch))
     returning *)
  select * into r from u order by date limit 1;
  return r;
end $$;

-- 확정된 날 삭제(취소)도 기록한 사람만. 주인 없는 확정 날은 둘 다 가능(전과 같음)
create or replace function public.cancel_date(p_id uuid) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests; t public.date_requests;
begin
  select * into t from date_requests where id = p_id and couple_id = public.my_couple();
  if t.id is null then raise exception 'stale'; end if;
  if t.status = 'confirmed' and exists (select 1 from date_requests where couple_id = t.couple_id and status = 'confirmed'
       and (id = p_id or (t.batch is not null and batch = t.batch)) and title_by is not null and title_by <> auth.uid()) then
    raise exception 'not_owner';
  end if;
  with u as (
    update date_requests set status = 'cancelled'
     where couple_id = public.my_couple() and status = t.status
       and (id = p_id or (t.batch is not null and batch = t.batch))
       and (status = 'confirmed' or (status = 'pending' and requester_id = auth.uid()))
     returning *)
  select * into r from u order by date limit 1;
  if r.id is null then raise exception 'stale'; end if;
  return r;
end $$;

-- 한마디: 확정된 데이트(묶음이면 묶음 하나)에 남기는 짧은 글. 둘 다 쓸 수 있고, 지우기는 쓴 사람만
create table if not exists public.date_words (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  ref uuid not null,              -- batch id, or the request id for a single day
  date date not null,             -- first day, for the notification link
  author_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists date_words_ref on public.date_words (couple_id, ref, created_at);
alter table public.date_words enable row level security;
drop policy if exists words_read on public.date_words;
create policy words_read on public.date_words for select to authenticated using (couple_id = public.my_couple());
drop policy if exists words_delete on public.date_words;
create policy words_delete on public.date_words for delete to authenticated using (couple_id = public.my_couple() and author_id = (select auth.uid()));
revoke all on public.date_words from anon, authenticated;
grant select, delete on public.date_words to authenticated;
grant select, insert, update, delete on public.date_words to service_role;
alter publication supabase_realtime add table public.date_words;

create or replace function public.add_word(p_id uuid, p_text text) returns public.date_words
language plpgsql security definer set search_path = public as $$
declare x public.date_requests; w public.date_words; d date; s text := left(trim(coalesce(p_text, '')), 200);
begin
  if s = '' then raise exception 'empty'; end if;
  select * into x from date_requests where id = p_id and couple_id = public.my_couple() and status = 'confirmed';
  if x.id is null then raise exception 'stale'; end if;
  select min(date) into d from date_requests where couple_id = x.couple_id and status = 'confirmed' and (id = p_id or (x.batch is not null and batch = x.batch));
  insert into date_words (couple_id, ref, date, author_id, text) values (x.couple_id, coalesce(x.batch, x.id), d, auth.uid(), s) returning * into w;
  return w;
end $$;
revoke execute on function public.add_word(uuid, text) from anon, public;
grant execute on function public.add_word(uuid, text) to authenticated;

-- 한마디는 상대에게 알림
drop trigger if exists push_word_ins on public.date_words;
create trigger push_word_ins after insert on public.date_words for each row execute function public.push_notify();
