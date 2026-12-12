-- New Supabase projects don't auto-grant table privileges. Grant only what the RLS policies allow.
grant usage on schema public to authenticated;
grant select, update on public.couples to authenticated;
grant select, update on public.members to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select on public.date_requests to authenticated;
grant select, insert, delete on public.unavailable_days to authenticated;
grant select, insert, update, delete on public.wishes to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.notification_prefs to authenticated;
-- notification_log: server only, no grant
revoke truncate, references, trigger on all tables in schema public from authenticated, anon;
