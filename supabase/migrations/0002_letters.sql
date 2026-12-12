-- 데이트 요청 = 편지. 메시지와 읽음 시각을 요청 행에 둔다.
alter table public.date_requests
  add column if not exists message text not null default '' check (char_length(message) <= 500),
  add column if not exists read_at timestamptz;

drop function if exists public.request_date(date);
create or replace function public.request_date(p_date date, p_message text default '') returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); r public.date_requests;
begin
  if c is null then raise exception 'not_member'; end if;
  if p_date < public.seoul_today() then raise exception 'past_date'; end if;
  if exists (select 1 from unavailable_days where couple_id = c and date = p_date) then raise exception 'unavailable'; end if;
  insert into date_requests (couple_id, date, requester_id, status, message)
  values (c, p_date, auth.uid(), 'pending', left(coalesce(trim(p_message), ''), 500)) returning * into r;
  return r;
exception when unique_violation then raise exception 'already_requested';
end $$;

-- 받는 사람이 편지를 열었을 때만 읽음 표시 (상태는 그대로 pending)
create or replace function public.read_letter(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update date_requests set read_at = now()
   where id = p_id and couple_id = public.my_couple() and requester_id <> auth.uid() and read_at is null;
$$;

revoke execute on function public.request_date(date, text), public.read_letter(uuid) from anon, public;
grant execute on function public.request_date(date, text), public.read_letter(uuid) to authenticated;
