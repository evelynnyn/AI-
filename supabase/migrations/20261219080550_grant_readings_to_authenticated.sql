-- Newer Supabase projects no longer grant table access to the API roles by default.
-- Signed-in users reach `readings` only through these grants AND the RLS policies in
-- 20261102022628_create_readings.sql, which still limit every row to its owner.
-- Guests (anon) get nothing: their readings stay in the browser (US-13 AC10).
grant select, insert, update, delete on table public.readings to authenticated;
revoke all on table public.readings from anon;
