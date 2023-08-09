import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { fetchWithTimeout, storedUserId } from './client'

/** How the account proves it is its owner: its password, or a code sent to its email. */
export type Confirmation = 'password' | 'code'

export type DeleteResult =
  | { status: 'deleted'; /** False when this browser kept the session or the apps' data. */ cleared: boolean }
  /** The account needs a fresh code before it can be deleted. */
  | { status: 'code'; message: string }
  /** `uncertain`: the request may have deleted the account, so the next try checks first. */
  | { status: 'error'; message: string; uncertain?: boolean }

export const WRONG_PASSWORD = 'That password isn’t right. Nothing was deleted.'
export const UNCERTAIN = 'Couldn’t confirm the deletion.'
const TOO_MANY = 'Too many wrong passwords. Wait 15 minutes and try again. Nothing was deleted.'
const NEW_CODE = 'Send a new code to your email to confirm. Nothing was deleted.'
const WRONG_CODE = 'That code isn’t right or has expired. Nothing was deleted.'
const SESSION = 'Your session has expired or changed. Sign in again. Nothing was deleted.'
const NETWORK = 'Couldn’t reach the server. Check your connection and try again. Nothing was deleted.'
const FAILED = 'Something went wrong. Try again. Nothing was deleted.'
const RATE = 'Too many emails sent. Wait a few minutes and try again.'

function codeOf(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : ''
}

function endpoint(path: string): URL | null {
  const url = import.meta.env.VITE_SUPABASE_URL
  return url ? new URL(path, `${url.replace(/\/$/, '')}/`) : null
}

/** A database function called with the given token, never the SDK's shared session, which another tab may switch. */
async function rpc(name: string, token: string, body: Record<string, string> = {}): Promise<Response> {
  const url = endpoint(`rest/v1/rpc/${name}`)
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase is not configured')
  return fetchWithTimeout(url, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** The signed-in session's token, only while it still belongs to `userId`. */
async function tokenFor(client: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await client.auth.getSession()
  const session = data.session
  return !error && session?.access_token && session.user.id === userId ? session.access_token : null
}

/** Which proof the account needs, asked of the server; 'expired' when the session no longer belongs to `userId`. */
export async function confirmationFor(client: SupabaseClient, userId: string): Promise<Confirmation | 'expired' | 'failed'> {
  try {
    const token = await tokenFor(client, userId)
    if (!token) return 'expired'
    const response = await rpc('account_confirmation', token)
    if (response.status === 401) return 'expired'
    if (!response.ok) return 'failed'
    const answer: unknown = await response.json()
    return answer === 'password' || answer === 'code' ? answer : 'failed'
  } catch {
    return 'failed'
  }
}

/** Emails a sign-in code to the account's own address; it never creates an account. */
export async function sendDeletionCode(client: SupabaseClient, userId: string, email: string): Promise<string | null> {
  try {
    if (!(await tokenFor(client, userId))) return SESSION
    const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    if (!error) return null
    if (codeOf(error) === 'over_email_send_rate_limit' || codeOf(error) === 'over_request_rate_limit') return RATE
    return isAuthRetryableFetchError(error) ? NETWORK : FAILED
  } catch {
    return NETWORK
  }
}

/**
 * Whether an earlier request already deleted the account. The server answers
 * `user_not_found` for a valid token whose account is gone.
 */
async function alreadyDeleted(client: SupabaseClient, userId: string): Promise<boolean | DeleteResult> {
  const unknown: DeleteResult = { status: 'error', message: UNCERTAIN, uncertain: true }
  const token = await tokenFor(client, userId)
  if (!token) return unknown
  const { data, error } = await client.auth.getUser(token)
  if (codeOf(error) === 'user_not_found') return true
  if (error) return unknown
  return data.user?.id === userId ? false : unknown
}

/** Where the hub says the account is gone; `kept` when this browser held on to the session. */
export function deletedUrl(cleared: boolean): string {
  return new URL(cleared ? '/?deleted' : '/?deleted&kept', location.origin).href
}

/** What the hub's address says about a deletion: null when it isn't the page after one. */
export function deletedNotice(search: string): { kept: boolean } | null {
  const params = new URLSearchParams(search)
  return params.has('deleted') ? { kept: params.has('kept') } : null
}

/** Signs this device out. The account is gone, so the server's answer doesn't matter, only whether the session left. */
async function finish(client: SupabaseClient): Promise<DeleteResult> {
  try {
    await client.auth.signOut({ scope: 'local' })
  } catch {
    // Reported below by the session still being stored.
  }
  return { status: 'deleted', cleared: storedUserId() === null }
}

/**
 * Deletes the signed-in account and everything synced to it, after the server
 * has checked the password, or the code (which signs the account in afresh).
 * `recheck` follows an uncertain failure: the account may already be gone.
 */
export async function deleteAccount(
  client: SupabaseClient,
  userId: string,
  proof: { password: string } | { code: string; email: string },
  recheck = false,
): Promise<DeleteResult> {
  try {
    if (recheck) {
      const gone = await alreadyDeleted(client, userId)
      if (gone === true) return await finish(client)
      if (gone !== false) return gone
    }
    // A code signs the account in afresh: delete with that sign-in's own token.
    let token: string | null | undefined
    if ('code' in proof) {
      const { data, error } = await client.auth.verifyOtp({ email: proof.email, token: proof.code.trim(), type: 'email' })
      if (error) return isAuthRetryableFetchError(error) ? { status: 'error', message: NETWORK } : { status: 'error', message: WRONG_CODE }
      if (data.user?.id !== userId) return { status: 'error', message: SESSION }
      token = data.session?.access_token
    } else {
      token = await tokenFor(client, userId)
    }
    if (!token) return { status: 'error', message: SESSION }

    let response: Response
    try {
      response = await rpc('delete_own_account', token, 'password' in proof ? { p_password: proof.password } : {})
    } catch {
      return { status: 'error', message: UNCERTAIN, uncertain: true }
    }
    if (response.status === 401) return { status: 'error', message: SESSION }
    if (response.status >= 500) return { status: 'error', message: UNCERTAIN, uncertain: true }
    if (!response.ok) return { status: 'error', message: FAILED }
    const answer: unknown = await response.json().catch(() => null)
    if (answer === 'deleted') return await finish(client)
    if (answer === 'wrong_password') return { status: 'error', message: WRONG_PASSWORD }
    if (answer === 'too_many_attempts') return { status: 'error', message: TOO_MANY }
    if (answer === 'reauthenticate') return { status: 'code', message: NEW_CODE }
    return { status: 'error', message: UNCERTAIN, uncertain: true }
  } catch {
    return { status: 'error', message: UNCERTAIN, uncertain: true }
  }
}
