import type { SupabaseClient } from '@supabase/supabase-js'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { setLocale } from '@essentia/ui'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppSync, SyncState } from '../components/account'
import { SuiteAccountPanel } from '../components/SuiteAccountPanel'
import type { Auth } from '../hooks/useAuth'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// jsdom does not implement native modal behavior; browser checks cover focus trapping.
HTMLDialogElement.prototype.showModal = function () { this.open = true }

const signOut = vi.fn(async (): Promise<{ error: Error | null }> => ({ error: null }))
const client = { auth: {
  signOut,
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
} } as unknown as SupabaseClient
const ANA: Auth = { status: 'signed-in', userId: 'ana', email: 'ana@example.com' }

const TEXT: Record<SyncState, string> = {
  off: 'Not synced yet.',
  syncing: 'Syncing…',
  synced: 'Your habits are up to date in your account.',
  failed: 'Couldn’t sync with your account.',
}

let container: HTMLElement
let root: Root

function render(auth: Auth, { state = 'synced' as SyncState, onSync = vi.fn(async () => true), withClient = true } = {}) {
  const sync: AppSync = { app: 'Virtus', state, onSync, text: TEXT, signOut: 'Saved note versions aren’t synced and are removed too.' }
  act(() => root.render(<SuiteAccountPanel auth={auth} client={withClient ? client : null} intro="Keep your habits on every device." signedOut="Virtus keeps your habits on this device only." sync={sync} />))
  return onSync
}

const button = (name: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!
const click = async (name: string) => act(async () => button(name).click())
const labels = () => [...container.querySelectorAll('dialog label')].map((label) => label.textContent)
const accentButtons = () => [...container.querySelectorAll('dialog button[aria-pressed]')].map((button) => button.textContent)
const alert = () => container.querySelector('[role="alert"]')?.textContent

beforeEach(() => {
  signOut.mockReset()
  signOut.mockImplementation(async () => ({ error: null }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

describe('SuiteAccountPanel with an app sync', () => {
  it.each([
    ['loading', { status: 'loading' } as Auth, true, 'Loading account…'],
    ['without accounts', { status: 'disabled' } as Auth, false, 'Account unavailable in this build.'],
    ['signed out', { status: 'signed-out' } as Auth, true, 'Not signed in.'],
  ])('offers the account button and Language and Accent while %s', async (_, auth, withClient, says) => {
    render(auth, { withClient })
    await click('Account')
    expect(container.textContent).toContain(says)
    expect(labels()).toEqual(['Light', 'Dark', 'Match system', 'Language'])
    expect(accentButtons()).toEqual(['Cobalt', 'Terracotta', 'Violet'])
    expect(container.querySelector('.account__sync [role="status"], [role="status"].account__sync')).toBeNull()
    expect(container.textContent).not.toContain(TEXT.synced)
  })

  it('leaves out the sign-in route when the page already shows the form', async () => {
    act(() => root.render(<SuiteAccountPanel auth={{ status: 'signed-out' }} client={client} intro="" signIn={false} />))
    await click('Account')
    expect(container.textContent).toContain('Not signed in.')
    expect(button('Sign in')).toBeUndefined()
    expect(document.activeElement).toBe(container.querySelector('dialog input[type="radio"]:checked'))
  })

  it('opens the sign-in form from the panel, and closes it once signed in with focus on the account button', async () => {
    render({ status: 'signed-out' })
    await click('Account')
    expect(container.textContent).toContain('Not signed in.Virtus keeps your habits on this device only.')
    await click('Sign in')
    expect(container.querySelector('#account-title')?.textContent).toBe('Sign in')
    expect(document.activeElement).toBe(container.querySelector('#account-title'))
    expect(container.textContent).toContain('Keep your habits on every device.')
    expect(container.querySelector('#auth-email')).not.toBeNull()
    await click('Back to account')
    expect(container.querySelector('#account-title')?.textContent).toBe('Account')
    expect(document.activeElement).toBe(button('Sign in'))
    await click('Sign in')

    render(ANA)
    expect(container.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(container.querySelector('#account-button'))
  })

  it('shows the app sync, its sign-out note and the preferences, starting on the first account action', async () => {
    render(ANA)
    await click('Account')
    expect(container.querySelector('.account__address')?.textContent).toBe('ana@example.com')
    expect([...container.querySelectorAll('dialog h3')].map((heading) => heading.textContent)).toEqual(['Sync in Virtus', 'On this device', 'Sign out'])
    expect(container.querySelector('[role="status"]')?.textContent).toBe(TEXT.synced)
    expect(container.textContent).toContain('Sends your latest Virtus changes first, then clears this device’s account data in Folio, Acta, Virtus and Merces. Work made while signed out stays; your other devices stay signed in. Saved note versions aren’t synced and are removed too.')
    expect(labels()).toEqual(['Light', 'Dark', 'Match system', 'Language'])
    expect(accentButtons()).toEqual(['Cobalt', 'Terracotta', 'Violet'])
    expect(document.activeElement).toBe(button('Change'))
    expect(container.textContent).not.toContain('Sign out and discard')
  })

  describe('last synced time', () => {
    const status = () => container.querySelector('[role="status"]')?.textContent
    afterEach(() => { vi.useRealTimers(); setLocale('en-GB'); localStorage.clear() })

    it.each([
      ['en-GB', 'Last synced today at 14:02'],
      ['pt-PT', 'Última sincronização hoje às 14:02'],
    ] as const)('shows when a sync finished, in %s', async (locale, says) => {
      setLocale(locale)
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2023, 6, 30, 14, 2))
      const onSync = render(ANA, { state: 'syncing' })
      render(ANA, { state: 'synced', onSync })
      await act(async () => container.querySelector<HTMLButtonElement>('#account-button')!.click())
      expect(container.querySelector('.account__synced')?.textContent).toBe(says)
    })

    it('keeps the state text before any sync on this device, and after a failed one', async () => {
      render(ANA, { state: 'synced' })
      await click('Account')
      expect(status()).toBe(TEXT.synced)
      const onSync = render(ANA, { state: 'syncing' })
      render(ANA, { state: 'failed', onSync })
      render(ANA, { state: 'off', onSync })
      expect(container.textContent).not.toContain('Last synced')
    })

    it('names yesterday and older days, and is read back on the next visit', async () => {
      const at = new Date(2023, 6, 29, 9, 5).getTime()
      localStorage.setItem('essentia-last-synced:Virtus:ana', String(at))
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2023, 6, 30, 14, 2))
      render(ANA, { state: 'off' })
      await click('Account')
      expect(status()).toBe(TEXT.off)
      expect(container.querySelector('.account__synced')?.textContent).toBe('Last synced yesterday at 09:05')
      vi.setSystemTime(new Date(2023, 7, 4, 14, 2))
      render({ ...ANA, userId: 'bo' }, { state: 'off' })
      await click('Account')
      expect(container.textContent).not.toContain('Last synced')
      render(ANA, { state: 'off' })
      await click('Account')
      expect(container.querySelector('.account__synced')?.textContent).toBe('Last synced 29 Jul at 09:05')
    })
  })

  it('syncs now on request, and not while a sync is running', async () => {
    const onSync = render(ANA)
    await click('Account')
    await click('Sync now')
    expect(onSync).toHaveBeenCalledOnce()
    render(ANA, { state: 'syncing', onSync })
    expect(container.querySelector('[role="status"]')?.textContent).toBe(TEXT.syncing)
    expect(button('Sync now').disabled).toBe(true)
  })

  it('shows a failed sync as an alert with Try again, and Sign out becomes Sign out anyway', async () => {
    const onSync = render(ANA, { state: 'failed' })
    await click('Account')
    expect(alert()).toContain(TEXT.failed)
    expect(alert()).toContain('sign out anyway and lose them.')
    await click('Try again')
    expect(onSync).toHaveBeenCalledOnce()
    expect(signOut).not.toHaveBeenCalled()
    expect(button('Sign out')).toBeUndefined()
    await click('Sign out anyway')
    expect(onSync).toHaveBeenCalledOnce()
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('moves focus to the password sub-view heading, back to Change on Back, and to the account button on close', async () => {
    render(ANA)
    await click('Account')
    await click('Change')
    expect(container.querySelector('#account-title')?.textContent).toBe('Change password')
    expect(document.activeElement).toBe(container.querySelector('#account-title'))
    await click('Back to account')
    expect(document.activeElement).toBe(button('Change'))
    act(() => { container.querySelector('dialog')!.dispatchEvent(new Event('close')) })
    expect(container.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(container.querySelector('#account-button'))
  })

  it('syncs before signing out', async () => {
    const onSync = render(ANA)
    await click('Account')
    await click('Sign out')
    expect(onSync).toHaveBeenCalledOnce()
    expect(signOut).toHaveBeenCalledOnce()
    expect(onSync.mock.invocationCallOrder[0]).toBeLessThan(signOut.mock.invocationCallOrder[0]!)
  })

  it('warns when the latest changes could not be sent, and can sign out anyway', async () => {
    const onSync = render(ANA, { onSync: vi.fn(async () => false) })
    await click('Account')
    await click('Sign out')
    expect(signOut).not.toHaveBeenCalled()
    expect(alert()).toContain('sign out anyway and lose them.')

    await click('Sign out anyway')
    expect(onSync).toHaveBeenCalledOnce()
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('drops the warning once a later sync succeeds, and syncs first again', async () => {
    render(ANA, { onSync: vi.fn(async () => false) })
    await click('Account')
    await click('Sign out')
    render(ANA, { state: 'failed' })
    const onSync = render(ANA, { state: 'synced' })
    expect(alert()).toBeUndefined()

    await click('Sign out')
    expect(onSync).toHaveBeenCalledOnce()
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('offline, warns at once instead of waiting on a sync that cannot finish', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const onSync = render(ANA)
    await click('Account')
    await click('Sign out')
    expect(onSync).not.toHaveBeenCalled()
    expect(alert()).toContain('sign out anyway and lose them.')

    await click('Sign out anyway')
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('keeps the panel open and lets the user retry when the sign-out request throws', async () => {
    signOut.mockRejectedValueOnce(new Error('boom'))
    render(ANA)
    await click('Account')
    await click('Sign out')
    expect(container.querySelector('dialog')).not.toBeNull()
    expect(alert()).toBe('Something went wrong. Try again.')
    expect(button('Sign out').getAttribute('aria-disabled')).toBe('false')
  })

  it('ignores repeated clicks and cannot be closed while signing out', async () => {
    let finish: (value: boolean) => void = () => {}
    const onSync = render(ANA, { onSync: vi.fn(() => new Promise<boolean>((resolve) => { finish = resolve })) })
    await click('Account')
    await click('Sign out')
    expect(button('Signing out…').getAttribute('aria-disabled')).toBe('true')
    expect(button('Close')).toBeUndefined()
    await click('Signing out…')
    expect(onSync).toHaveBeenCalledOnce()
    await act(async () => finish(true))
    expect(signOut).toHaveBeenCalledOnce()
  })
})
