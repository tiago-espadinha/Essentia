-- Virtus: habits can carry tags next to their category. Run once in the
-- Supabase SQL editor of the suite's project, after migration.sql in this
-- folder (schedules.sql may come before or after it).
--
-- tags holds the habit's tags in the order typed, as the app keeps them:
-- lowercase, no '#', at most 10 of up to 30 characters each, no repeats. The
-- bounds match TAG_LIMITS in src/domain/habits.ts. The check below is the
-- table's backstop: it refuses nulls, uppercase ASCII, spaces, commas, ASCII
-- punctuation other than '-' and '_', and the lengths and count above; the app
-- applies the full rules (letters in any script, digits, '-' and '_') and
-- drops repeats, which a check cannot see without a function.
--
-- Existing rows get no tags. Run this before deploying a version of Virtus
-- that syncs tags: until then its reads and uploads name a column the table
-- lacks and are refused. To revert, first deploy a version that does not sync
-- tags, then drop the constraint and the column.

begin;

alter table public.habits add column tags text[] not null default '{}';

-- Tags are joined with ',' so one pattern checks every tag's characters and
-- length and the count; splitting the join again must give back as many tags,
-- which refuses a ',' inside a tag.
alter table public.habits add constraint habits_tags_check check (
  cardinality(tags) = 0
  or (
    array_position(tags, null) is null
    and cardinality(string_to_array(array_to_string(tags, ','), ',')) = cardinality(tags)
    and array_to_string(tags, ',') = lower(array_to_string(tags, ','))
    and array_to_string(tags, ',')
      ~ '^[^[:space:][:cntrl:]!-,./:-@[-^`{-~]{1,30}(,[^[:space:][:cntrl:]!-,./:-@[-^`{-~]{1,30}){0,9}$'
  )
);

commit;
