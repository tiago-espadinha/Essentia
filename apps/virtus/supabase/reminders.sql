-- Virtus: a habit can remind at a time of day while a Virtus tab is open. Run once
-- in the Supabase SQL editor of the suite's project, after migration.sql in this
-- folder (schedules.sql, tags.sql, notes.sql and timer.sql may come before or after it).
--
-- remind_at is the habit's 'Remind me' time, 24-hour 'HH:MM' in the device's own
-- time zone, or null without a reminder. Each device decides on its own when to
-- notify and which reminders it has shown; none of that is stored here.
--
-- Existing habits get no reminder. Run this before deploying a version of Virtus
-- that syncs the setting: until then its reads and uploads name a column the table
-- lacks and are refused. To revert, first deploy a version that does not sync it,
-- then drop the column.

begin;

alter table public.habits add column remind_at text
  check (remind_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

commit;
