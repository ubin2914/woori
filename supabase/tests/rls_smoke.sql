\set ON_ERROR_STOP 0
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','a@x'),('00000000-0000-0000-0000-00000000000b','b@x'),('00000000-0000-0000-0000-00000000000c','c@x');
-- link script with placeholder emails replaced
with c as (insert into public.couples (started_on) values ('2025-06-01') returning id)
insert into public.members (user_id, couple_id, role, color, name)
select u.id, c.id, x.role, x.color, x.name
from c, (values ('A', 'pink', 'a@x', ''), ('B', 'blue', 'b@x', '')) as x(role, color, email, name)
join auth.users u on u.email = x.email;
select count(*) as members from members;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into events (couple_id, author_id, title, visibility, start_date, end_date) values (my_couple(), auth.uid(), 'A private', 'private', '2027-01-02', '2027-01-02'), (my_couple(), auth.uid(), 'A shared', 'shared', '2027-01-03', '2027-01-03');
select request_date('2027-01-10') is not null as a_requested;
select request_date('2027-01-10');  -- dup → already_requested
select request_date('2020-01-01');  -- past
insert into unavailable_days (user_id, couple_id, date) values (auth.uid(), my_couple(), '2027-01-11');
select request_date('2027-01-11');  -- unavailable
select set_my_color('blue'); select role, color from members order by role;
insert into wishes (couple_id, month, author_id, text) values (my_couple(), '2027-01', auth.uid(), 'w1');
select carry_over_wishes('2027-01') as carried; select month from wishes;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select title from events order by title;   -- expect only A shared
update events set title='hack' where title='A private'; select count(*) as hacked from events where title='hack';
delete from events where title='A shared'; -- not author: 0 rows
select count(*) as still_there from events;
delete from unavailable_days where date='2027-01-11'; -- other's: 0
select (respond_date(id, true)).status from date_requests where date='2027-01-10';
select cancel_date(id) is not null as b_cancel_confirmed from date_requests where date='2027-01-10';
select request_date('2027-01-10') is not null as rerequest_ok;
insert into date_requests (couple_id,date,requester_id,status) values (my_couple(),'2027-02-01',auth.uid(),'confirmed'); -- direct insert blocked

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as c_events from events; select count(*) as c_members from members; select count(*) as c_req from date_requests;
reset role;
set role anon; select count(*) from events; reset role;
