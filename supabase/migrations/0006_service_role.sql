
-- the notify edge function uses the service role; this project does not grant it table access by default
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
