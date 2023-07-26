-- Virtus: habits can repeat on a schedule other than set weekdays. Run once in
-- the Supabase SQL editor of the suite's project, after migration.sql in this
-- folder.
--
-- schedule names how a habit repeats; the other new columns hold that kind's
-- settings and stay null otherwise:
--   'days'         every day, or the weekdays in days (as before this file)
--   'times_week'   times days a Monday-first week
--   'every'        every every_days days from start_day
--   'amount_week'  a week's total of the unit, target being the goal
--   'times_month'  times days a calendar month
--   'month_day'    day month_day of each month (the last day in a shorter one)
-- The bounds match SCHEDULE_LIMITS in src/domain/habits.ts.
--
-- Existing rows become 'days' with no other change. Run this before deploying
-- a version of Virtus that syncs schedules: until then its uploads name columns
-- the table lacks and are refused. To revert, first deploy a version that does
-- not sync schedules, then drop the constraint and the five columns.

begin;

alter table public.habits
  add column schedule text not null default 'days',
  add column times smallint,
  add column every_days smallint,
  add column start_day date,
  add column month_day smallint;

-- coalesce: a missing setting makes the case null, which a check would let pass.
alter table public.habits add constraint habits_schedule_check check (coalesce(
  case schedule
    when 'days' then times is null and every_days is null and start_day is null and month_day is null
    when 'times_week' then times between 1 and 6 and every_days is null and start_day is null and month_day is null
    when 'every' then every_days between 2 and 365 and start_day >= '2000-01-01' and times is null and month_day is null
    when 'amount_week' then unit <> '' and target is not null and times is null and every_days is null and start_day is null and month_day is null
    when 'times_month' then times between 1 and 31 and every_days is null and start_day is null and month_day is null
    when 'month_day' then month_day between 1 and 31 and times is null and every_days is null and start_day is null
    else false
  end,
  false
));

commit;
