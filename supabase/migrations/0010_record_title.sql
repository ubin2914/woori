-- 데이트 기록: 제목(6자, 달력에 보임, 쓴 사람만 수정) + 메모(둘 다 수정) (사용자 2026-12-12)
alter table public.date_requests add column if not exists title text not null default '' check (char_length(title) <= 6);

drop function if exists public.record_date(date, text);
create or replace function public.record_date(p_date date, p_message text default '', p_title text default '') returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); r public.date_requests; t text := left(coalesce(trim(p_title), ''), 6); m text := left(coalesce(trim(p_message), ''), 500);
begin
  if c is null then raise exception 'not_member'; end if;
  if p_date >= public.seoul_today() then raise exception 'not_past'; end if;
  if exists (select 1 from unavailable_days where couple_id = c and date = p_date) then raise exception 'unavailable'; end if;
  -- an old unanswered request for that day becomes the record (its writer becomes me, so I own the title)
  update date_requests set status = 'confirmed', requester_id = auth.uid(), responded_by = auth.uid(), title = t,
         message = case when m = '' then message else m end
   where couple_id = c and date = p_date and status = 'pending' returning * into r;
  if r.id is not null then return r; end if;
  insert into date_requests (couple_id, date, requester_id, status, responded_by, message, title)
  values (c, p_date, auth.uid(), 'confirmed', auth.uid(), m, t) returning * into r;
  return r;
exception when unique_violation then raise exception 'already_requested';
end $$;
revoke execute on function public.record_date(date, text, text) from anon, public;
grant execute on function public.record_date(date, text, text) to authenticated;

-- 기록 고치기: 메모는 둘 다, 제목은 쓴 사람만 (남이 보낸 제목 값은 무시)
create or replace function public.update_record(p_id uuid, p_title text, p_memo text) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests;
begin
  update date_requests
     set message = left(coalesce(trim(p_memo), ''), 500),
         title = case when requester_id = auth.uid() then left(coalesce(trim(p_title), ''), 6) else title end
   where id = p_id and couple_id = public.my_couple() and status = 'confirmed' and responded_by = requester_id
   returning * into r;
  if r.id is null then raise exception 'stale'; end if;
  return r;
end $$;
revoke execute on function public.update_record(uuid, text, text) from anon, public;
grant execute on function public.update_record(uuid, text, text) to authenticated;
