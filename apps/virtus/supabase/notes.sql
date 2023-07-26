-- Virtus: a day's check-in can carry a short note, and a habit can ask for one
-- when it is checked in. Run once in the Supabase SQL editor of the suite's
-- project, after migration.sql in this folder (schedules.sql and tags.sql may
-- come before or after it).
--
-- note holds the day's note as the app keeps it: one line, trimmed, up to 280
-- characters (NOTE_LIMIT in src/domain/habits.ts), null for none. A day with a
-- note and no check-in is a row with value 0, like a cleared check-in. The
-- check below is the table's backstop: it refuses empty and oversized notes,
-- spaces at either end and control characters such as line breaks; the app also
-- folds runs of spaces into one.
--
-- ask_note is the habit's 'Ask for a note when I check in' setting.
--
-- Existing rows get no note and do not ask. Run this before deploying a version
-- of Virtus that syncs notes: until then its reads and uploads name columns the
-- tables lack and are refused. To revert, first deploy a version that does not
-- sync notes, then drop the constraint and both columns.

begin;

alter table public.check_ins add column note text;

alter table public.check_ins add constraint check_ins_note_check check (
  note is null
  or (
    char_length(note) between 1 and 280
    and note = btrim(note)
    and note !~ '[[:cntrl:]]'
  )
);

alter table public.habits add column ask_note boolean not null default false;

commit;
