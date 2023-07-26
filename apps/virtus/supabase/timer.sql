-- Virtus: a minute or hour habit can show a timer on Today. Run once in the
-- Supabase SQL editor of the suite's project, after migration.sql in this folder
-- (schedules.sql, tags.sql and notes.sql may come before or after it).
--
-- show_timer is the habit's 'Show a timer' setting. The app keeps it only while
-- the unit is minutes or hours (timerUnitOf in src/domain/habits.ts) and reads it
-- as off otherwise. A running timer stays on the device that started it and is
-- never stored here; stopping it logs the time as an ordinary check-in.
--
-- Existing habits get it off. Run this before deploying a version of Virtus that
-- syncs the setting: until then its reads and uploads name a column the table
-- lacks and are refused. To revert, first deploy a version that does not sync
-- it, then drop the column.

begin;

alter table public.habits add column show_timer boolean not null default false;

commit;
