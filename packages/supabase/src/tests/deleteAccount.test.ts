// These tests prove how the client reads the server's answers. The checks that protect the account
// (only the caller, the password, the code's age, the attempt limit) live in sql/account-deletion.sql
// and are verified against the live project, not here.
import { AuthApiError, AuthRetryableFetchError, type SupabaseClient, type User } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { confirmationFor, deleteAccount, sendDeletionCode, UNCERTAIN, WRONG_PASSWORD } from '../data/deleteAccount'

const URL_BASE = 'https://delete-test.supabase.co'
const SESSION_KEY = 'sb-delete-test-auth-token'

function fakeClient({ answer = 'deleted' as unknown, status = 200, sessionUser = 'ana' } = {}) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user: { id: 'ana' } }))
  const auth = {
    getSession: vi.fn(async () => ({ data: { session: { access_token: 'token-ana', user: { id: sessionUser } } }, error: null })),
    getUser: vi.fn(async (): Promise<{ data: { user: Partial<User> | null }; error: unknown }> => ({ data: { user: { id: 'ana' } }, error: null })),
    signOut: vi.fn(async () => { localStorage.removeItem(SESSION_KEY); return { error: null } }),
    signInWithOtp: vi.fn(async (): Promise<{ error: unknown }> => ({ error: null })),
    verifyOtp: vi.fn(async (): Promise<{ data: { user: Partial<User> | null; session?: { access_token: string } | null }; error: unknown }> =>
      ({ data: { user: { id: 'ana' }, session: { access_token: 'token-code' } }, error: null })),
  }
  vi.stubEnv('VITE_SUPABASE_URL', URL_BASE)
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void input; void init
    return new Response(JSON.stringify(answer), { status })
  })
  vi.stubGlobal('fetch', fetch)
  return { client: { auth } as unknown as SupabaseClient, auth, fetch }
}

const sent = (fetch: ReturnType<typeof fakeClient>['fetch'], call = 0) => {
  const [input, init] = fetch.mock.calls[call]!
  return { url: String(input), body: JSON.parse(String(init?.body)) as unknown, auth: new Headers(init?.headers).get('Authorization') }
}

afterEach(() => { localStorage.clear(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('deleting with a password', () => {
  it('sends only the password, with the session’s own token, then signs this device out', async () => {
    const { client, auth, fetch } = fakeClient()
    expect(await deleteAccount(client, 'ana', { password: 'secret' })).toEqual({ status: 'deleted', cleared: true })
    expect(sent(fetch)).toEqual({ url: `${URL_BASE}/rest/v1/rpc/delete_own_account`, body: { p_password: 'secret' }, auth: 'Bearer token-ana' })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it.each([
    ['wrong_password', { status: 'error', message: WRONG_PASSWORD }],
    ['too_many_attempts', { status: 'error', message: 'Too many wrong passwords. Wait 15 minutes and try again. Nothing was deleted.' }],
    ['reauthenticate', { status: 'code', message: 'Send a new code to your email to confirm. Nothing was deleted.' }],
  ])('keeps the account and the session when the server answers %s', async (answer, result) => {
    const { client, auth } = fakeClient({ answer })
    expect(await deleteAccount(client, 'ana', { password: 'secret' })).toEqual(result)
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it.each([
    ['an unknown answer', { answer: 'ok' }, true],
    ['a server failure', { answer: { message: 'internal detail' }, status: 500 }, true],
  ])('never claims success or shows server text after %s', async (_name, options, uncertain) => {
    const { client, auth } = fakeClient(options)
    const result = await deleteAccount(client, 'ana', { password: 'secret' })
    expect(result).toEqual({ status: 'error', message: UNCERTAIN, uncertain })
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('says nothing was deleted when the server refuses the request', async () => {
    const { client, auth } = fakeClient({ answer: { message: 'permission denied for function' }, status: 403 })
    expect(await deleteAccount(client, 'ana', { password: 'secret' })).toEqual({ status: 'error', message: 'Something went wrong. Try again. Nothing was deleted.' })
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('is uncertain when the request is lost on the way', async () => {
    const { client, fetch } = fakeClient()
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await deleteAccount(client, 'ana', { password: 'secret' })).toEqual({ status: 'error', message: UNCERTAIN, uncertain: true })
  })

  it('refuses when the stored session belongs to another account', async () => {
    const { client, fetch } = fakeClient({ sessionUser: 'bea' })
    expect(await deleteAccount(client, 'ana', { password: 'secret' })).toMatchObject({ status: 'error', message: expect.stringContaining('session') })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('reports deleted but not cleared when the session stays in this browser', async () => {
    const { client, auth } = fakeClient()
    auth.signOut.mockRejectedValueOnce(new Error('storage blocked'))
    expect(await deleteAccount(client, 'ana', { password: 'secret' })).toEqual({ status: 'deleted', cleared: false })
  })
})

describe('trying again after an uncertain answer', () => {
  it('finishes without a second request when the account is already gone', async () => {
    const { client, auth, fetch } = fakeClient()
    auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: new AuthApiError('User not found', 403, 'user_not_found') })
    expect(await deleteAccount(client, 'ana', { password: 'secret' }, true)).toEqual({ status: 'deleted', cleared: true })
    expect(auth.getUser).toHaveBeenCalledWith('token-ana')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('asks again when the account is still there', async () => {
    const { client, fetch } = fakeClient()
    expect(await deleteAccount(client, 'ana', { password: 'secret' }, true)).toEqual({ status: 'deleted', cleared: true })
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('stays uncertain while the server can’t be reached', async () => {
    const { client, auth, fetch } = fakeClient()
    auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: new AuthRetryableFetchError('offline', 0) })
    expect(await deleteAccount(client, 'ana', { password: 'secret' }, true)).toEqual({ status: 'error', message: UNCERTAIN, uncertain: true })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('neither calls an expired session deleted nor claims nothing was deleted', async () => {
    const { client, auth, fetch } = fakeClient()
    auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: new AuthApiError('JWT expired', 401, 'bad_jwt') })
    expect(await deleteAccount(client, 'ana', { password: 'secret' }, true)).toEqual({ status: 'error', message: UNCERTAIN, uncertain: true })
    expect(auth.signOut).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('deleting with an emailed code', () => {
  it('asks the server which proof the account needs', async () => {
    expect(await confirmationFor(fakeClient({ answer: 'code' }).client, 'ana')).toBe('code')
    expect(await confirmationFor(fakeClient({ answer: 'password' }).client, 'ana')).toBe('password')
    expect(await confirmationFor(fakeClient({ answer: 'other' }).client, 'ana')).toBe('failed')
    expect(await confirmationFor(fakeClient({ answer: null, status: 500 }).client, 'ana')).toBe('failed')
    expect(await confirmationFor(fakeClient({ sessionUser: 'bea' }).client, 'ana')).toBe('expired')
  })

  it('emails a code without ever creating an account', async () => {
    const { client, auth } = fakeClient()
    expect(await sendDeletionCode(client, 'ana', 'ana@example.com')).toBeNull()
    expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'ana@example.com', options: { shouldCreateUser: false } })
    auth.signInWithOtp.mockResolvedValueOnce({ error: new AuthApiError('rate', 429, 'over_email_send_rate_limit') })
    expect(await sendDeletionCode(client, 'ana', 'ana@example.com')).toBe('Too many emails sent. Wait a few minutes and try again.')
  })

  it('confirms the code, then deletes without a password', async () => {
    const { client, auth, fetch } = fakeClient()
    expect(await deleteAccount(client, 'ana', { code: ' 123456 ', email: 'ana@example.com' })).toEqual({ status: 'deleted', cleared: true })
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'ana@example.com', token: '123456', type: 'email' })
    expect(sent(fetch)).toMatchObject({ body: {}, auth: 'Bearer token-code' })
  })

  it('deletes nothing when the code is wrong', async () => {
    const { client, auth, fetch } = fakeClient()
    auth.verifyOtp.mockResolvedValueOnce({ data: { user: null }, error: new AuthApiError('expired', 403, 'otp_expired') })
    expect(await deleteAccount(client, 'ana', { code: '000000', email: 'ana@example.com' })).toEqual({ status: 'error', message: 'That code isn’t right or has expired. Nothing was deleted.' })
    expect(fetch).not.toHaveBeenCalled()
  })
})
