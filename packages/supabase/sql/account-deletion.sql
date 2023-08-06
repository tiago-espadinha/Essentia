-- Essentia: a signed-in person deletes their own account. Run once in the
-- Supabase SQL editor of the suite's project, after every app's migration.sql.
--
-- delete_own_account removes the caller's row in auth.users and nothing else.
-- Every app table references auth.users with "on delete cascade", so notes,
-- folders, tasks, receipts, habits, check-ins, transactions, budgets and
-- recurring items go in the same statement, and shared note links stop working
-- with their notes. Nothing is kept or soft-deleted; only the platform's own
-- backups (if the plan has them) still hold the data until they expire.
--
-- The function takes no account id: it acts on auth.uid(), the account of the
-- JWT that called it. It asks for proof first:
--   * an account with a password sends it, and it is checked here against
--     auth.users.encrypted_password; five wrong passwords in 15 minutes lock
--     the function for that account until the oldest one is 15 minutes old;
--   * an account without one signs in again with an emailed code (verifyOtp)
--     and calls with no password: the JWT must then carry an "otp" or
--     "magiclink" sign-in from the last 5 minutes.
-- It answers with a status instead of raising, so a counted wrong password is
-- committed: 'deleted', 'wrong_password', 'too_many_attempts' or
-- 'reauthenticate' (no usable proof: sign in again with a code).
--
-- The emailed code comes from the Magic Link template, which must include
-- {{ .Token }} (Authentication > Email Templates).
--
-- Before running it, check in the dashboard that Authentication keeps "Secure
-- password change" and "Require current password" on: otherwise a stolen
-- session could set a new password and then pass the password check. The API's
-- db-tx-end must stay "commit" (the default), so a caller can't roll back a
-- counted wrong password.

begin;

create table if not exists public.account_deletion_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index if not exists account_deletion_attempts_user_idx
  on public.account_deletion_attempts (user_id, attempted_at);

-- Only the functions below read or write it.
alter table public.account_deletion_attempts enable row level security;
revoke all on table public.account_deletion_attempts from public, anon, authenticated;

-- Which proof the dialog asks for: 'password' or 'code'.
create or replace function public.account_confirmation()
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  hash text;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select encrypted_password into hash from auth.users where id = caller;
  if not found then
    raise exception 'no such account' using errcode = 'P0002';
  end if;
  return case when coalesce(hash, '') = '' then 'code' else 'password' end;
end;
$$;

create or replace function public.delete_own_account(p_password text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  hash text;
  failures int;
  fresh boolean;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- Attempts by one account are counted one at a time.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('account-deletion:' || caller::text, 0));

  select encrypted_password into hash from auth.users where id = caller;
  if not found then
    -- An earlier request already deleted it, so a retry finishes instead of failing.
    return 'deleted';
  end if;

  if coalesce(hash, '') <> '' then
    delete from public.account_deletion_attempts
      where user_id = caller and attempted_at < now() - interval '15 minutes';
    select count(*) into failures from public.account_deletion_attempts where user_id = caller;
    if failures >= 5 then
      return 'too_many_attempts';
    end if;
    if coalesce(p_password, '') = '' then
      return 'wrong_password';
    end if;
    if extensions.crypt(p_password, hash) is distinct from hash then
      insert into public.account_deletion_attempts (user_id) values (caller);
      return 'wrong_password';
    end if;
  else
    select exists (
      select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as entry
      where entry ->> 'method' in ('otp', 'magiclink')
        and case when jsonb_typeof(entry -> 'timestamp') = 'number'
          then to_timestamp((entry ->> 'timestamp')::double precision) > now() - interval '5 minutes'
          else false end
    ) into fresh;
    if not fresh then
      return 'reauthenticate';
    end if;
  end if;

  delete from auth.users where id = caller;
  return 'deleted';
end;
$$;

revoke all on function public.account_confirmation() from public, anon, authenticated;
grant execute on function public.account_confirmation() to authenticated;
revoke all on function public.delete_own_account(text) from public, anon, authenticated;
grant execute on function public.delete_own_account(text) to authenticated;

commit;
