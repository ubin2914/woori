-- 확정된 데이트 전부(요청→수락, 지난날 기록)에 제목+메모 (사용자 2026-12-12)
-- message = 편지 내용(그대로 보존), memo = 둘이 같이 고치는 메모, title = 처음 쓴 사람(title_by)만 수정
alter table public.date_requests
  add column if not exists memo text not null default '' check (char_length(memo) <= 500),
  add column if not exists title_by uuid references auth.users(id) on delete set null;

-- 지금까지의 기록은 message가 메모였다 → memo로 옮김
update public.date_requests set memo = message, message = '', title_by = case when title <> '' then requester_id end
 where status = 'confirmed' and responded_by = requester_id and memo = '';

create or replace function public.record_date(p_date date, p_message text default '', p_title text default '') returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); r public.date_requests; t text := left(coalesce(trim(p_title), ''), 6); m text := left(coalesce(trim(p_message), ''), 500);
begin
  if c is null then raise exception 'not_member'; end if;
  if p_date >= public.seoul_today() then raise exception 'not_past'; end if;
  if exists (select 1 from unavailable_days where couple_id = c and date = p_date) then raise exception 'unavailable'; end if;
  update date_requests set status = 'confirmed', requester_id = auth.uid(), responded_by = auth.uid(), title = t, memo = m,
         title_by = case when t <> '' then auth.uid() end
   where couple_id = c and date = p_date and status = 'pending' returning * into r;
  if r.id is not null then return r; end if;
  insert into date_requests (couple_id, date, requester_id, status, responded_by, memo, title, title_by)
  values (c, p_date, auth.uid(), 'confirmed', auth.uid(), m, t, case when t <> '' then auth.uid() end) returning * into r;
  return r;
exception when unique_violation then raise exception 'already_requested';
end $$;

-- 확정된 날 제목·메모 고치기: 메모는 둘 다, 제목은 처음 쓴 사람만 (아직 없으면 누구나 처음 쓸 수 있음)
drop function if exists public.update_record(uuid, text, text);
create or replace function public.update_date_note(p_id uuid, p_title text, p_memo text) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests; t text := left(coalesce(trim(p_title), ''), 6);
begin
  update date_requests
     set memo = left(coalesce(trim(p_memo), ''), 500),
         title = case when title_by is null or title_by = auth.uid() then t else title end,
         title_by = case when title_by is null or title_by = auth.uid() then (case when t <> '' then auth.uid() end) else title_by end
   where id = p_id and couple_id = public.my_couple() and status = 'confirmed'
   returning * into r;
  if r.id is null then raise exception 'stale'; end if;
  return r;
end $$;
revoke execute on function public.update_date_note(uuid, text, text) from anon, public;
grant execute on function public.update_date_note(uuid, text, text) to authenticated;
