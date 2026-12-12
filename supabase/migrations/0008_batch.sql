-- 여러 날 한 번에 보낸 데이트 요청 = 편지 한 통. 같은 batch로 묶는다.
alter table public.date_requests add column if not exists batch uuid;
create index if not exists date_requests_batch on public.date_requests (batch) where batch is not null;

-- 여러 날 요청: 지난 날, 못 만나는 날, 이미 잡힌 날은 건너뛰고 보낸 날 수를 돌려준다
create or replace function public.request_dates(p_dates date[], p_message text default '') returns int
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple(); b uuid := gen_random_uuid(); n int;
begin
  if c is null then raise exception 'not_member'; end if;
  insert into date_requests (couple_id, date, requester_id, status, message, batch)
  select c, d, auth.uid(), 'pending', left(coalesce(trim(p_message), ''), 500), b
    from (select distinct unnest(p_dates) d) x
   where d >= public.seoul_today()
     and not exists (select 1 from unavailable_days u where u.couple_id = c and u.date = x.d)
     and not exists (select 1 from date_requests r where r.couple_id = c and r.date = x.d and r.status in ('pending','confirmed'))
  on conflict (couple_id, date) where status in ('pending','confirmed') do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.request_dates(date[], text) from anon, public;
grant execute on function public.request_dates(date[], text) to authenticated;

-- 한 통 읽으면 묶음 전체 읽음
create or replace function public.read_letter(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update date_requests set read_at = now()
   where couple_id = public.my_couple() and requester_id <> auth.uid() and read_at is null
     and (id = p_id or batch = (select batch from date_requests where id = p_id));
$$;

-- 답장은 묶음 전체에 (아직 대기 중인 날만)
create or replace function public.respond_date(p_id uuid, p_accept boolean) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests;
begin
  with u as (
    update date_requests set status = case when p_accept then 'confirmed' else 'declined' end, responded_by = auth.uid()
     where couple_id = public.my_couple() and status = 'pending' and requester_id <> auth.uid()
       and (id = p_id or batch = (select batch from date_requests where id = p_id))
     returning *)
  select * into r from u order by date limit 1;
  if r.id is null then raise exception 'stale'; end if;
  return r;
end $$;

-- 푸시도 묶음당 한 번: 같은 묶음·같은 상태의 더 이른 날이 있으면 건너뛴다.
-- 필드는 jsonb로 읽는다: new.visibility를 바로 쓰면 다른 테이블에서 오류가 나 푸시가 조용히 빠졌었다.
create or replace function public.push_notify() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare s text; j jsonb := to_jsonb(new);
begin
  if tg_table_name = 'events' and coalesce(j->>'visibility', '') <> 'shared' then return new; end if;
  if tg_table_name = 'date_requests' and (j->>'batch') is not null and exists (
    select 1 from date_requests r where r.batch = (j->>'batch')::uuid and r.status = (j->>'status') and r.date < (j->>'date')::date) then return new; end if;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'push_secret';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://swegyhiwleengwgaawwz.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', s),
    body := jsonb_build_object('table', tg_table_name, 'op', tg_op, 'record', j, 'old_record', case when tg_op = 'UPDATE' then to_jsonb(old) end)
  );
  return new;
exception when others then
  raise warning 'push_notify failed: %', sqlerrm;
  return new; -- a push failure must never block saving
end $$;
revoke all on function public.push_notify() from public, anon, authenticated;

-- 묶음 중 하루를 취소하면 묶음 전체 취소 (사용자 2026-12-12 확정)
create or replace function public.cancel_date(p_id uuid) returns public.date_requests
language plpgsql security definer set search_path = public as $$
declare r public.date_requests; t public.date_requests;
begin
  select * into t from date_requests where id = p_id and couple_id = public.my_couple();
  if t.id is null then raise exception 'stale'; end if;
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
