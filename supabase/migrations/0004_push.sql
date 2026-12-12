-- Web Push: row triggers and a daily job call the `notify` edge function through pg_net.
-- Vault holds 'push_secret', 'vapid_public', 'vapid_private' (created separately, never committed).
create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function public.push_notify() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  -- private events are never sent anywhere
  if tg_table_name = 'events' and new.visibility <> 'shared' then return new; end if;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'push_secret';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://swegyhiwleengwgaawwz.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', s),
    body := jsonb_build_object('table', tg_table_name, 'op', tg_op, 'record', to_jsonb(new), 'old_record', case when tg_op = 'UPDATE' then to_jsonb(old) end)
  );
  return new;
exception when others then
  return new; -- a push failure must never block saving
end $$;
revoke all on function public.push_notify() from public, anon, authenticated;

drop trigger if exists push_req_ins on public.date_requests;
create trigger push_req_ins after insert on public.date_requests for each row when (new.status = 'pending') execute function public.push_notify();
drop trigger if exists push_req_upd on public.date_requests;
create trigger push_req_upd after update of status on public.date_requests for each row
  when (old.status = 'pending' and new.status in ('confirmed', 'declined')) execute function public.push_notify();
drop trigger if exists push_ev_ins on public.events;
create trigger push_ev_ins after insert on public.events for each row when (new.visibility = 'shared') execute function public.push_notify();
drop trigger if exists push_wish_ins on public.wishes;
create trigger push_wish_ins after insert on public.wishes for each row execute function public.push_notify();

-- 00:00 UTC = 09:00 Asia/Seoul
select cron.unschedule('woori-anniv-push') where exists (select 1 from cron.job where jobname = 'woori-anniv-push');
select cron.schedule('woori-anniv-push', '0 0 * * *', $job$
  select net.http_post(
    url := 'https://swegyhiwleengwgaawwz.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret')),
    body := '{"type":"daily"}'::jsonb
  );
$job$);

-- the edge function reads its keys through this; only the service role may call it
create or replace function public.push_config() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_object_agg(name, decrypted_secret) from vault.decrypted_secrets where name in ('push_secret', 'vapid_public', 'vapid_private')
$$;
revoke all on function public.push_config() from public, anon, authenticated;
grant execute on function public.push_config() to service_role;
