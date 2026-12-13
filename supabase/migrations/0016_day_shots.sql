-- 오늘의 한장 (사용자 2026-12-14, 처음 요구서의 "사진첩 금지"를 사용자가 풀었음)
-- 확정된 데이트 날마다 각자 사진 1장 + 한마디(20자). 둘 다 올리면 완성. 내 것만 바꾸고 지울 수 있음.
-- 사진은 비공개 저장소 shots/{couple_id}/{date}/{user_id}-{n}.jpg, 커플 두 사람만 읽음.

create table if not exists public.day_shots (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  date date not null,
  author_id uuid not null references auth.users(id) on delete cascade,
  path text not null check (char_length(path) <= 300),
  text text not null default '' check (char_length(text) <= 20),
  created_at timestamptz not null default now(),
  unique (couple_id, date, author_id)
);
create index if not exists day_shots_couple_date on public.day_shots (couple_id, date desc);
alter table public.day_shots enable row level security;

-- a confirmed date that has already started (today or earlier, Seoul time)
create or replace function public.is_shot_day(p_couple uuid, p_date date) returns boolean
language sql stable security definer set search_path = public as $$
  select p_date <= public.seoul_today() and exists (
    select 1 from date_requests where couple_id = p_couple and date = p_date and status = 'confirmed')
$$;
revoke all on function public.is_shot_day(uuid, date) from public, anon;
grant execute on function public.is_shot_day(uuid, date) to authenticated;

drop policy if exists shots_read on public.day_shots;
create policy shots_read on public.day_shots for select to authenticated using (couple_id = public.my_couple());
drop policy if exists shots_insert on public.day_shots;
create policy shots_insert on public.day_shots for insert to authenticated
  with check (couple_id = public.my_couple() and author_id = (select auth.uid()) and public.is_shot_day(couple_id, date)
              and split_part(path, '/', 1) = couple_id::text and split_part(path, '/', 3) like (select auth.uid())::text || '-%');
drop policy if exists shots_update on public.day_shots;
create policy shots_update on public.day_shots for update to authenticated
  using (couple_id = public.my_couple() and author_id = (select auth.uid()))
  with check (couple_id = public.my_couple() and author_id = (select auth.uid())
              and split_part(path, '/', 1) = couple_id::text and split_part(path, '/', 3) like (select auth.uid())::text || '-%');
drop policy if exists shots_delete on public.day_shots;
create policy shots_delete on public.day_shots for delete to authenticated using (couple_id = public.my_couple() and author_id = (select auth.uid()));

revoke all on public.day_shots from anon, authenticated;
grant select, insert, delete on public.day_shots to authenticated;
grant update (path, text) on public.day_shots to authenticated;
grant select, insert, update, delete on public.day_shots to service_role;
alter table public.day_shots replica identity full;
alter publication supabase_realtime add table public.day_shots;

-- private bucket, jpeg only, 5 MB max (the app shrinks photos to 1600px before upload)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shots', 'shots', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists shots_obj_read on storage.objects;
create policy shots_obj_read on storage.objects for select to authenticated
  using (bucket_id = 'shots' and (storage.foldername(name))[1] = public.my_couple()::text);
drop policy if exists shots_obj_write on storage.objects;
create policy shots_obj_write on storage.objects for insert to authenticated
  with check (bucket_id = 'shots' and (storage.foldername(name))[1] = public.my_couple()::text and storage.filename(name) like auth.uid()::text || '-%');
drop policy if exists shots_obj_delete on storage.objects;
create policy shots_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'shots' and (storage.foldername(name))[1] = public.my_couple()::text and storage.filename(name) like auth.uid()::text || '-%');

-- 한 사람이 올리면 상대에게 알림
drop trigger if exists push_shot_ins on public.day_shots;
create trigger push_shot_ins after insert on public.day_shots for each row execute function public.push_notify();

-- 매일 21:00 서울(12:00 UTC): 오늘 데이트 → "오늘의 한장을 남겨 주세요", 어제 데이트 못 채운 사람 → "지난 데이트 앨범을 채워 주세요!"
select cron.unschedule('woori-shot-evening') where exists (select 1 from cron.job where jobname = 'woori-shot-evening');
select cron.schedule('woori-shot-evening', '0 12 * * *', $job$
  select net.http_post(
    url := 'https://swegyhiwleengwgaawwz.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret')),
    body := '{"type":"evening"}'::jsonb
  );
$job$);
-- 월간 리포트 알림은 매일 09:00 잡(woori-anniv-push)이 매월 1일에 같이 보냄
