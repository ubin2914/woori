-- 여러 날 한 번에 한 건은 한 번에 취소 (사용자 2026-12-12): 기록·못 만나도 묶음(batch)
alter table public.unavailable_days add column if not exists batch uuid;

-- 여러 날 기록 = 한 묶음, 제목·메모 같이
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
    update date_requests set status = 'confirmed', requester_id = auth.uid(), responded_by = auth.uid(), title = t, memo = m, batch = b,
           title_by = case when t <> '' then auth.uid() end
     where couple_id = c and date = d and status = 'pending' returning * into r;
    if r.id is null then
      insert into date_requests (couple_id, date, requester_id, status, responded_by, memo, title, title_by, batch)
      values (c, d, auth.uid(), 'confirmed', auth.uid(), m, t, case when t <> '' then auth.uid() end, b);
    end if;
    r := null; n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.record_dates(date[], text, text) from anon, public;
grant execute on function public.record_dates(date[], text, text) to authenticated;

-- 제목·메모는 묶음 전체에
create or replace function public.update_date_note(p_id uuid, p_title text, p_memo text) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests; t text := left(coalesce(trim(p_title), ''), 6); x public.date_requests;
begin
  select * into x from date_requests where id = p_id and couple_id = public.my_couple() and status = 'confirmed';
  if x.id is null then raise exception 'stale'; end if;
  with u as (
    update date_requests
       set memo = left(coalesce(trim(p_memo), ''), 500),
           title = case when title_by is null or title_by = auth.uid() then t else title end,
           title_by = case when title_by is null or title_by = auth.uid() then (case when t <> '' then auth.uid() end) else title_by end
     where couple_id = x.couple_id and status = 'confirmed' and (id = p_id or (x.batch is not null and batch = x.batch))
     returning *)
  select * into r from u order by date limit 1;
  return r;
end $$;
