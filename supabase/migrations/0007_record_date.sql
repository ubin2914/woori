-- 지난 날의 데이트는 요청 없이 바로 기록(확정)한다. 알림 트리거는 pending insert에만 걸려 있어 알림은 안 간다.
create or replace function public.record_date(p_date date, p_message text default '') returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); r public.date_requests;
begin
  if c is null then raise exception 'not_member'; end if;
  if p_date >= public.seoul_today() then raise exception 'not_past'; end if;
  if exists (select 1 from unavailable_days where couple_id = c and date = p_date) then raise exception 'unavailable'; end if;
  -- an old unanswered request for that day becomes the record
  update date_requests set status = 'confirmed', responded_by = auth.uid(),
         message = case when coalesce(trim(p_message), '') = '' then message else left(trim(p_message), 500) end
   where couple_id = c and date = p_date and status = 'pending' returning * into r;
  if r.id is not null then return r; end if;
  insert into date_requests (couple_id, date, requester_id, status, responded_by, message)
  values (c, p_date, auth.uid(), 'confirmed', auth.uid(), left(coalesce(trim(p_message), ''), 500)) returning * into r;
  return r;
exception when unique_violation then raise exception 'already_requested';
end $$;
revoke execute on function public.record_date(date, text) from anon, public;
grant execute on function public.record_date(date, text) to authenticated;

-- recording a past day never pings anyone
drop trigger if exists push_req_upd on public.date_requests;
create trigger push_req_upd after update of status on public.date_requests for each row
  when (old.status = 'pending' and new.status in ('confirmed', 'declined') and new.date >= public.seoul_today()) execute function public.push_notify();
