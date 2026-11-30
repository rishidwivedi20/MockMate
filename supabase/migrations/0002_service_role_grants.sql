-- Newer Supabase projects don't grant table access to the Data API roles automatically.
-- MockMate talks to the database only from the server with the service-role key, so
-- grant that role (and only that role) access. anon/authenticated stay locked out.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
