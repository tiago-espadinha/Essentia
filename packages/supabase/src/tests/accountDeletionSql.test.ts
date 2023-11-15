// @vitest-environment node
// Runs sql/account-deletion.sql in a real Postgres (PGlite, in memory) after every app's
// migrations, so each answer of account_confirmation and delete_own_account, and the cascade
// through every app's tables, is checked on each `pnpm test`. Supabase's auth schema is stood
// in for by the few parts the functions use, written as Supabase defines them: auth.users,
// auth.uid() and auth.jwt() reading the request's JWT claims, and the anon and authenticated roles.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import deletionSql from '../../sql/account-deletion.sql?raw'

const appSql = import.meta.glob<string>('../../../../apps/*/supabase/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// The order each file's header asks for in the Supabase SQL editor.
const APP_SQL_ORDER = [
  'dictum/supabase/migration.sql',
  'folio/supabase/migration.sql',
  'folio/supabase/shared-format.sql',
  'acta/supabase/migration.sql',
  'acta/supabase/priority.sql',
  'acta/supabase/steps.sql',
  'acta/supabase/time.sql',
  'acta/supabase/tone.sql',
  'acta/supabase/completed.sql',
  'virtus/supabase/migration.sql',
  'virtus/supabase/schedules.sql',
  'virtus/supabase/tags.sql',
  'virtus/supabase/notes.sql',
  'virtus/supabase/timer.sql',
  'virtus/supabase/reminders.sql',
  'aurum/supabase/migration.sql',
]

// Every table that holds a person's rows, with how to seed one.
const APP_TABLES = [
  'documents',
  'note_folders',
  'acta_tasks',
  'acta_operation_receipts',
  'habits',
  'check_ins',
  'budgets',
  'recurring_transactions',
  'transactions',
  'account_deletion_attempts',
]

const AUTH_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public to anon, authenticated;

  create schema extensions;
  create extension pgcrypto schema extensions;

  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (
    id uuid primary key,
    email text,
    encrypted_password varchar(255)
  );
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
  $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb
  $$;
`

const PASSWORD = 'correct horse battery staple'

let db: PGlite

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(AUTH_STUB)
  for (const file of APP_SQL_ORDER) await db.exec(appSql[`../../../../apps/${file}`])
  await db.exec(deletionSql)
}, 60_000)

afterAll(async () => {
  await db.close()
})

type Claims = { sub?: string; amr?: unknown[] }

/** Calls as PostgREST does for a signed-in request: the given role, with the JWT's claims. */
async function call<T>(sql: string, params: unknown[], claims: Claims | null, role = 'authenticated') {
  try {
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims ? JSON.stringify(claims) : ''])
    await db.exec(`set role ${role}`)
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claims', '', false)`)
  }
}

async function confirmation(claims: Claims | null, role?: string) {
  const rows = await call<{ answer: string }>('select public.account_confirmation() as answer', [], claims, role)
  return rows[0].answer
}

async function deleteOwn(claims: Claims | null, password?: string | null, role?: string) {
  const rows = await call<{ answer: string }>(
    'select public.delete_own_account($1) as answer',
    [password ?? null],
    claims,
    role,
  )
  return rows[0].answer
}

async function createUser({ password = PASSWORD as string | null } = {}) {
  const id = crypto.randomUUID()
  await db.query(
    `insert into auth.users (id, email, encrypted_password)
     values ($1::uuid, $1::text || '@example.test', case when $2::text is null then null
       else extensions.crypt($2, extensions.gen_salt('bf')) end)`,
    [id, password],
  )
  return id
}

async function seedAppRows(userId: string) {
  await db.exec(`
    insert into public.documents (user_id) values ('${userId}');
    insert into public.note_folders (user_id, name) values ('${userId}', 'Work');
    insert into public.acta_tasks (user_id, id, version) values ('${userId}', gen_random_uuid(), 1);
    insert into public.acta_operation_receipts (user_id, operation_id, task_id, expected_version, result)
      values ('${userId}', gen_random_uuid(), gen_random_uuid(), 1, '{}');
    with habit as (
      insert into public.habits (user_id, name, category) values ('${userId}', 'Read', 'mind') returning id
    )
    insert into public.check_ins (user_id, habit_id, day, value) select '${userId}', id, '2023-08-01', 1 from habit;
    insert into public.budgets (user_id, category, amount) values ('${userId}', 'food', 200);
    with plan as (
      insert into public.recurring_transactions (user_id, description, amount, type, frequency, start_on)
      values ('${userId}', 'Rent', 800, 'expense', 'monthly', '2023-08-01') returning id
    )
    insert into public.transactions (user_id, description, amount, type, recurring_id)
      select '${userId}', 'Rent', 800, 'expense', id from plan;
    insert into public.account_deletion_attempts (user_id) values ('${userId}');
  `)
}

async function count(sql: string, userId: string) {
  return (await db.query<{ n: number }>(sql, [userId])).rows[0].n
}

async function rowCounts(userId: string) {
  const counts: Record<string, number> = {}
  for (const table of APP_TABLES) {
    counts[table] = await count(`select count(*)::int as n from public.${table} where user_id = $1`, userId)
  }
  counts['auth.users'] = await count('select count(*)::int as n from auth.users where id = $1', userId)
  return counts
}

function attempts(userId: string) {
  return count('select count(*)::int as n from public.account_deletion_attempts where user_id = $1', userId)
}

async function exists(userId: string) {
  return (await count('select count(*)::int as n from auth.users where id = $1', userId)) === 1
}

const secondsAgo = (seconds: number) => Date.now() / 1000 - seconds

describe('account deletion SQL setup', () => {
  it('loads every app SQL file, in the order the files ask for', () => {
    const found = Object.keys(appSql).map((path) => path.replace('../../../../apps/', '')).sort()
    expect(found).toEqual([...APP_SQL_ORDER].sort())
  })

  it('seeds every public table that holds a person’s rows', async () => {
    const rows = await db.query<{ table_name: string }>(
      `select c.relname as table_name from pg_constraint k
       join pg_class c on c.oid = k.conrelid
       where k.contype = 'f' and k.confrelid = 'auth.users'::regclass
         and c.relnamespace = 'public'::regnamespace`,
    )
    expect(rows.rows.map((row) => row.table_name).sort()).toEqual([...APP_TABLES].sort())
  })
})

describe('account_confirmation', () => {
  it('refuses a caller who is not signed in', async () => {
    await expect(confirmation(null)).rejects.toMatchObject({ code: '42501', message: 'not signed in' })
  })

  it('raises when the account no longer exists', async () => {
    await expect(confirmation({ sub: crypto.randomUUID() })).rejects.toMatchObject({
      code: 'P0002',
      message: 'no such account',
    })
  })

  it('asks for the password when the account has one', async () => {
    const id = await createUser()
    expect(await confirmation({ sub: id })).toBe('password')
  })

  it('asks for an emailed code when the account has no password', async () => {
    const withoutHash = await createUser({ password: null })
    expect(await confirmation({ sub: withoutHash })).toBe('code')
    const emptyHash = await createUser({ password: null })
    await db.query(`update auth.users set encrypted_password = '' where id = $1`, [emptyHash])
    expect(await confirmation({ sub: emptyHash })).toBe('code')
  })

  it('is not callable without signing in', async () => {
    const id = await createUser()
    await expect(confirmation({ sub: id }, 'anon')).rejects.toMatchObject({ code: '42501', message: expect.stringMatching(/^permission denied/) })
  })
})

describe('delete_own_account', () => {
  it('refuses a caller who is not signed in', async () => {
    await expect(deleteOwn(null, PASSWORD)).rejects.toMatchObject({ code: '42501', message: 'not signed in' })
  })

  it('is not callable without signing in', async () => {
    const id = await createUser()
    await expect(deleteOwn({ sub: id }, PASSWORD, 'anon')).rejects.toMatchObject({ code: '42501', message: expect.stringMatching(/^permission denied/) })
    expect(await exists(id)).toBe(true)
  })

  it('answers deleted when the account is already gone, so a retry finishes', async () => {
    expect(await deleteOwn({ sub: crypto.randomUUID() }, PASSWORD)).toBe('deleted')
  })

  it('keeps the account and counts the attempt on a wrong password', async () => {
    const id = await createUser()
    expect(await deleteOwn({ sub: id }, 'not the password')).toBe('wrong_password')
    expect(await exists(id)).toBe(true)
    expect(await attempts(id)).toBe(1)
  })

  it('keeps the account without counting an attempt when the password is empty', async () => {
    const id = await createUser()
    expect(await deleteOwn({ sub: id }, '')).toBe('wrong_password')
    expect(await deleteOwn({ sub: id }, null)).toBe('wrong_password')
    expect(await exists(id)).toBe(true)
    expect(await attempts(id)).toBe(0)
  })

  it('locks after five wrong passwords, even for the right one', async () => {
    const id = await createUser()
    for (let i = 0; i < 5; i += 1) expect(await deleteOwn({ sub: id }, `wrong ${i}`)).toBe('wrong_password')
    expect(await deleteOwn({ sub: id }, PASSWORD)).toBe('too_many_attempts')
    expect(await exists(id)).toBe(true)
    expect(await attempts(id)).toBe(5)
  })

  it('forgets wrong passwords older than 15 minutes', async () => {
    const id = await createUser()
    await db.query(
      `insert into public.account_deletion_attempts (user_id, attempted_at)
       select $1, now() - interval '16 minutes' from generate_series(1, 5)`,
      [id],
    )
    expect(await deleteOwn({ sub: id }, PASSWORD)).toBe('deleted')
    expect(await exists(id)).toBe(false)
  })

  it('keeps another account’s wrong passwords out of the count', async () => {
    const other = await createUser()
    for (let i = 0; i < 5; i += 1) expect(await deleteOwn({ sub: other }, `wrong ${i}`)).toBe('wrong_password')
    expect(await deleteOwn({ sub: other }, PASSWORD)).toBe('too_many_attempts')
    const id = await createUser()
    expect(await deleteOwn({ sub: id }, PASSWORD)).toBe('deleted')
  })

  it('asks a passwordless account to sign in again without a fresh code sign-in', async () => {
    const id = await createUser({ password: null })
    expect(await deleteOwn({ sub: id })).toBe('reauthenticate')
    expect(await deleteOwn({ sub: id, amr: [{ method: 'password', timestamp: secondsAgo(10) }] })).toBe(
      'reauthenticate',
    )
    expect(await deleteOwn({ sub: id, amr: [{ method: 'otp', timestamp: secondsAgo(6 * 60) }] })).toBe(
      'reauthenticate',
    )
    expect(await deleteOwn({ sub: id, amr: [{ method: 'otp', timestamp: 'recent' }] })).toBe('reauthenticate')
    expect(await exists(id)).toBe(true)
  })

  it('ignores a password sent for a passwordless account', async () => {
    const id = await createUser({ password: null })
    expect(await deleteOwn({ sub: id }, PASSWORD)).toBe('reauthenticate')
    expect(await exists(id)).toBe(true)
  })

  it('deletes a passwordless account after a code sign-in in the last 5 minutes', async () => {
    const byOtp = await createUser({ password: null })
    expect(await deleteOwn({ sub: byOtp, amr: [{ method: 'otp', timestamp: secondsAgo(4 * 60) }] })).toBe('deleted')
    expect(await exists(byOtp)).toBe(false)

    const byLink = await createUser({ password: null })
    const amr = [
      { method: 'password', timestamp: secondsAgo(3600) },
      { method: 'magiclink', timestamp: secondsAgo(30) },
    ]
    expect(await deleteOwn({ sub: byLink, amr })).toBe('deleted')
    expect(await exists(byLink)).toBe(false)
  })

  it('deletes the caller and every row of theirs in every app, and nothing of anyone else', async () => {
    const id = await createUser()
    const other = await createUser()
    await seedAppRows(id)
    await seedAppRows(other)
    const seeded = Object.fromEntries([...APP_TABLES, 'auth.users'].map((table) => [table, 1]))
    expect(await rowCounts(id)).toEqual(seeded)

    expect(await deleteOwn({ sub: id }, PASSWORD)).toBe('deleted')

    expect(await rowCounts(id)).toEqual(Object.fromEntries(Object.keys(seeded).map((table) => [table, 0])))
    expect(await rowCounts(other)).toEqual(seeded)
  })

  it('keeps the attempts table away from signed-in callers', async () => {
    const id = await createUser()
    await expect(
      call('select * from public.account_deletion_attempts', [], { sub: id }),
    ).rejects.toMatchObject({ code: '42501', message: expect.stringMatching(/^permission denied/) })
  })
})
