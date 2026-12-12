-- Run once, after both accounts exist (Authentication → Users).
-- Replace the two emails and the start date, then run in the SQL editor.
with c as (insert into public.couples (started_on) values ('2025-06-01') returning id)
insert into public.members (user_id, couple_id, role, color, name)
select u.id, c.id, x.role, x.color, x.name
from c, (values ('A', 'pink', 'her@example.com', ''), ('B', 'blue', 'him@example.com', '')) as x(role, color, email, name)
join auth.users u on u.email = x.email;

insert into public.notification_prefs (user_id) select user_id from public.members on conflict do nothing;
