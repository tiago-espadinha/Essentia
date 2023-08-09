import type { SupabaseClient } from '@supabase/supabase-js'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeleteAccountDialog } from '../components/DeleteAccountDialog'
import { deletedUrl } from '../data/deleteAccount'
import { SuiteAccountPanel } from '../components/SuiteAccountPanel'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// jsdom does not implement native modal behavior; browser checks cover focus trapping.
HTMLDialogElement.prototype.showModal = function () { this.open = true }

const SESSION_KEY = 'sb-dialog-test-auth-token'

/** The server answers each function in turn; a pending promise holds a request open, a function runs when called. */
function fakeClient(answers: Record<string, unknown[]>) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user: { id: 'ana' } }))
  vi.stubEnv('VITE_SUPABASE_URL', 'https://dialog-test.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const name = String(input).split('/rpc/')[1]!
    const answer = answers[name]!.shift()
    if (typeof answer === 'function') return (answer as () => Promise<Response>)()
    return answer instanceof Promise ? answer : new Response(JSON.stringify(answer), { status: 200 })
  })
  vi.stubGlobal('fetch', fetch)
  const auth = {
    getSession: vi.fn(async () => ({ data: { session: { access_token: 'token-ana', user: { id: 'ana' } } }, error: null })),
    getUser: vi.fn(async () => ({ data: { user: { id: 'ana' } }, error: null })),
    signOut: vi.fn(async () => { localStorage.removeItem(SESSION_KEY); return { error: null } }),
    signInWithOtp: vi.fn(async () => ({ error: null })),
    verifyOtp: vi.fn(async () => ({ data: { user: { id: 'ana' }, session: { access_token: 'token-code' } }, error: null })),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
  }
  return { client: { auth } as unknown as SupabaseClient, auth, fetch }
}

let root: Root
let container: HTMLElement
const assign = vi.fn()

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  vi.stubGlobal('location', { ...window.location, origin: 'https://essentia.test', assign })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  localStorage.clear()
  assign.mockReset()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const button = (name: string) => {
  const found = [...container.querySelectorAll('button')].find(element => element.textContent?.trim() === name)
  if (!found) throw new Error(`Missing button: ${name}`)
  return found
}
const field = () => container.querySelector<HTMLInputElement>('#delete-account-proof')!
const alert = () => container.querySelector('[role="alert"]')?.textContent

async function open(client: SupabaseClient, onClose = vi.fn()) {
  await act(async () => root.render(<DeleteAccountDialog client={client} userId="ana" email="ana@example.com" returnFocusId="account-delete" onClose={onClose} />))
}

async function type(value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(field(), value)
    field().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Delete account?', () => {
  it('asks for the password and keeps Delete disabled until the field has text', async () => {
    const { client } = fakeClient({ account_confirmation: ['password'] })
    await open(client)
    expect(container.textContent).toContain('This permanently deletes your account and everything synced to it in Folio, Acta, Virtus and Merces.')
    expect(container.textContent).toContain('Copies on your other devices and files you exported aren’t affected.')
    expect(field().type).toBe('password')
    expect(field().autocomplete).toBe('current-password')
    expect(container.querySelector(`label[for="delete-account-proof"]`)?.textContent).toBe('Enter your password to confirm')
    expect(button('Delete').disabled).toBe(true)
    await type('secret')
    expect(button('Delete').disabled).toBe(false)
  })

  it('reads Deleting… and ignores closing while the request is out, then goes to the hub', async () => {
    let answer!: (response: Response) => void
    const { client, fetch } = fakeClient({ account_confirmation: ['password'], delete_own_account: [new Promise<Response>(resolve => { answer = resolve })] })
    const onClose = vi.fn()
    await open(client, onClose)
    await type('secret')
    await act(async () => button('Delete').click())
    expect(button('Deleting…').disabled).toBe(true)
    expect(button('Cancel').disabled).toBe(true)
    expect(container.querySelector('button[aria-label="Close"], button[title="Close"]')).toBeNull()
    await act(async () => button('Deleting…').click())
    await act(async () => answer(new Response(JSON.stringify('deleted'))))
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(assign).toHaveBeenCalledWith('https://essentia.test/?deleted')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps a wrong password inside the dialog', async () => {
    const { client } = fakeClient({ account_confirmation: ['password'], delete_own_account: ['wrong_password'] })
    await open(client)
    await type('nope')
    await act(async () => button('Delete').click())
    expect(alert()).toBe('That password isn’t right. Nothing was deleted.')
    expect(field().value).toBe('')
    expect(assign).not.toHaveBeenCalled()
  })

  it('offers Try again after an uncertain answer, and finishes if the account is already gone', async () => {
    const { client, auth, fetch } = fakeClient({ account_confirmation: ['password'], delete_own_account: [() => Promise.reject(new TypeError('offline'))] })
    await open(client)
    await type('secret')
    await act(async () => button('Delete').click())
    expect(alert()).toBe('Couldn’t confirm the deletion.')
    auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: Object.assign(new Error('gone'), { code: 'user_not_found' }) } as never)
    await type('secret')
    await act(async () => button('Try again').click())
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(assign).toHaveBeenCalledWith('https://essentia.test/?deleted')
  })

  it('emails a code to an account without a password, then deletes with it', async () => {
    const { client, auth } = fakeClient({ account_confirmation: ['code'], delete_own_account: ['deleted'] })
    auth.signOut.mockImplementationOnce(async () => ({ error: null }))
    await open(client)
    expect(field()).toBeNull()
    expect(button('Delete').disabled).toBe(true)
    await act(async () => button('Send code').click())
    expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'ana@example.com', options: { shouldCreateUser: false } })
    expect(field().autocomplete).toBe('one-time-code')
    await type('123456')
    await act(async () => button('Delete').click())
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'ana@example.com', token: '123456', type: 'email' })
    // The session stayed in this browser, so the hub says some data may remain.
    expect(assign).toHaveBeenCalledWith(deletedUrl(false))
    expect(deletedUrl(false)).toBe('https://essentia.test/?deleted&kept')
  })

  it('keeps Delete as Delete while a new code is sent, and asks for a new code once one is used up', async () => {
    const { client, auth } = fakeClient({ account_confirmation: ['code'], delete_own_account: [() => Promise.reject(new TypeError('offline'))] })
    await open(client)
    await act(async () => button('Send code').click())
    await type('123456')
    let release = () => {}
    auth.signInWithOtp.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ error: null }) }))
    await act(async () => button('Send a new code').click())
    expect(button('Delete').disabled).toBe(true)
    expect(container.textContent).not.toContain('Deleting…')
    await act(async () => release())
    await type('123456')
    await act(async () => button('Delete').click())
    expect(alert()).toBe('Couldn’t confirm the deletion.')
    // The code was spent on the uncertain try, so the field waits for a new one.
    expect(field()).toBeNull()
    expect(button('Send code').disabled).toBe(false)
  })

  it('says so when the account can’t be checked, without guessing a proof', async () => {
    const { client } = fakeClient({ account_confirmation: [Promise.resolve(new Response('{}', { status: 500 }))] })
    await open(client)
    expect(alert()).toBe('Couldn’t check your account. Close this dialog and try again.')
    expect(field()).toBeNull()
  })
})

describe('the account sheet', () => {
  it('offers Delete account… last, only when signed in', async () => {
    const { client } = fakeClient({ account_confirmation: ['password'] })
    await act(async () => root.render(<SuiteAccountPanel auth={{ status: 'signed-in', userId: 'ana', email: 'ana@example.com' }} client={client} intro="" />))
    await act(async () => container.querySelector<HTMLButtonElement>('#account-button')!.click())
    const sections = container.querySelectorAll('.account__section')
    expect(sections[sections.length - 1]!.textContent).toContain('Delete account…')
    await act(async () => button('Delete account…').click())
    expect(container.textContent).toContain('Delete account?')

    await act(async () => root.render(<SuiteAccountPanel auth={{ status: 'signed-out' }} client={client} intro="" />))
    await act(async () => container.querySelector<HTMLButtonElement>('#account-button')!.click())
    expect(container.textContent).not.toContain('Delete account')
  })
})
