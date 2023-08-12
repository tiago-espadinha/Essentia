# @essentia/supabase

Sign-in for the apps that sync (Virtus, Dictum, Aurum): one Supabase project
and one session for the whole suite, since every app is served from one origin.

```tsx
import { AccountMenu, getSupabase, useAuth } from '@essentia/supabase'

const client = getSupabase() // null without VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
const auth = useAuth(client) // 'disabled' | 'loading' | 'signed-out' | 'signed-in'

// In the header: sign in, sync status with a retry, and sign out (synced first).
<AccountMenu auth={auth} client={client} syncState={syncState} onSync={sync} text={TEXT} />
```

`text` words the menu for the app's data: the sign-in intro, one line per
sync state, and what signing out does to the device's copy. `AuthForm`,
`signIn`, `signUp` and `signOut` are exported for anything the menu does not cover.

Each app reads the two variables above from its own `.env.local`, which git
ignores. Without them the app hides sign-in and keeps data on the device. Only the publishable (anon) key belongs in client code; row level
security in each app's `supabase/migration.sql` is what protects the data.

The shared account menu includes password changes. It verifies the user with
`getUser`, requires a confirmed email identity and submits the current password
to Supabase Auth. An email identity alone does not prove a password exists:
the current password is verified separately with a password grant for the
server-verified email. Its temporary session is revoked with local scope before
the update; neither request replaces the shared SDK session. Wrong passwords and
passwordless accounts cannot proceed through an ordinary change. Supabase’s
conditional current-password setting remains an additional server control.
Server-required reauthentication requests an email code and submits the nonce.
These Auth requests use the captured, server-verified session token, so a later
account switch cannot redirect a mutation to the replacement account. They do not
replace the shared SDK session or rotate its refresh token.

The hub mounts `PasswordRecovery` alongside its account controls. Recovery email
requests always redirect to the same-origin hub root, which must be allowed in
Supabase Auth. Only the SDK `PASSWORD_RECOVERY` event opens the reset form;
URL flags alone open at most the email-request form. Passwords and codes remain
in transient form/request memory; app storage and logs do not receive them.
Closing recovery keeps its session signed in. Password changes do not promise
sign-out on other devices; server settings govern session behaviour.
Recovery explains that it can establish a password for an email account that
previously used sign-in links. A lost password-verification response can leave an
unknown temporary server session; the app never retries automatically or writes
its credentials to storage.

The account sheet ends with Delete account…, which opens `DeleteAccountDialog`.
It calls the `account_confirmation` and `delete_own_account` database functions
from `sql/account-deletion.sql` with the captured session token, so a later
account switch in another tab cannot redirect the deletion. The function deletes
only the caller, after checking the password in SQL or, for an account without
one, a fresh sign-in with an emailed code (the Magic Link template must include
`{{ .Token }}`). Deletion is immediate: every app's data goes by cascade.
Afterwards the device signs out and the hub renders `AccountDeleted` when its
address carries `?deleted` (read with `deletedNotice`).

`src/tests/accountDeletionSql.test.ts` runs both functions in an in-memory
Postgres ([PGlite](https://pglite.dev)) after every app's `supabase/*.sql`, and
checks each answer and the cascade through every app's tables. It runs with the
rest of the package's tests (`pnpm --filter @essentia/supabase test`, or
`pnpm test` at the root) and needs no Docker or Supabase project. The auth
schema there is a stand-in for the parts the functions use, so the Supabase
dashboard settings described in the SQL file still need checking by hand.
