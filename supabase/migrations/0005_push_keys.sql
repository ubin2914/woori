-- Push keys are made inside Supabase so no secret ever leaves it:
-- push_secret is random from the database; the VAPID pair is generated once by the notify function.
create extension if not exists pgcrypto with schema extensions;
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_secret')
 where not exists (select 1 from vault.secrets where name = 'push_secret');

create or replace function public.push_store_vapid(p_public text, p_private text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from vault.secrets where name = 'vapid_private') then return; end if;
  perform vault.create_secret(p_public, 'vapid_public');
  perform vault.create_secret(p_private, 'vapid_private');
end $$;
revoke all on function public.push_store_vapid(text, text) from public, anon, authenticated;
grant execute on function public.push_store_vapid(text, text) to service_role;

-- the browser needs the public half to subscribe
create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public'
$$;
revoke all on function public.push_public_key() from public, anon;
grant execute on function public.push_public_key() to authenticated;
