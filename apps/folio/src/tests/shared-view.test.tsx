import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, fakeServer, settle } from './fakeServer'
import { $, buttonNamed, click, newNote, noteAction, renderApp, rowNamed, rowTitles, setupApp, type } from './testing'

const stored = vi.hoisted(() => ({ id: null as string | null }))
vi.mock('@essentia/supabase', async (original) => {
  const { appClient } = await import('./fakeServer')
  return { ...(await original<typeof import('@essentia/supabase')>()), getSupabase: () => appClient, storedUserId: () => stored.id }
})

setupApp()

let server: ReturnType<typeof fakeServer>
let emit: (id: string | null) => void

/** Folio signed in as `user`, or signed out, with these notes written, the last one first in the list. */
async function start(user: string | null, titles: string[] = []) {
  vi.useFakeTimers({ now: new Date('2023-04-21T09:00:00Z') })
  stored.id = user
  server = fakeServer()
  const connection = server.client(user ? { user: { id: user, email: `${user}@example.com` } } : null)
  account.client = connection.client
  emit = connection.emit
  renderApp()
  await settle()
  for (const title of titles) {
    vi.setSystemTime(Date.now() + 60_000)
    newNote(title)
    await settle()
  }
}

const row = (title: string) => server.tables.documents.find((r) => r.title === title)!

/** Gives these notes links on the server, as another device would, and lets this one hear of it. */
async function shareElsewhere(...titles: string[]) {
  for (const title of titles) row(title).share_id = `00000000-0000-4000-8000-${title.length.toString().padStart(12, '0')}`
  await refresh()
}

async function refresh() {
  act(() => void window.dispatchEvent(new Event('online')))
  await settle()
}

const tab = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.ui-view-tab')].find((button) => button.textContent === name)!

async function openShared() {
  click(tab('Shared'))
  await settle()
}

/** A window wide enough for the list column's own search. */
const widen = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width >= 1024px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))

const banner = () => document.querySelector<HTMLElement>('.shared-banner')
const emptyText = () => $('.list-pane .empty').textContent
const openTitle = () => document.querySelector<HTMLTextAreaElement>('#note-title')?.value

async function stop() {
  click(buttonNamed('Stop sharing'))
  await settle()
}

describe('the Shared view', () => {
  beforeEach(async () => {
    await start('ana', ['One', 'Three', 'Private'])
    await shareElsewhere('One', 'Three')
  })

  it('lists only the notes with a link, and opens one under its banner', async () => {
    widen()
    await refresh()
    expect(banner()).toBeNull()
    await openShared()
    expect(tab('Shared').getAttribute('aria-current')).toBe('true')
    expect(rowTitles()).toEqual(['Three', 'One'])
    expect(openTitle()).toBe('Three')
    expect(banner()?.textContent).toContain('Anyone with the link can read this note.')
    expect($('.list-filters__status').textContent).toBe('2 notes with a link')
  })

  it('narrows the shared notes with the search', async () => {
    widen()
    await refresh()
    await openShared()
    type($<HTMLInputElement>('#search'), 'one')
    expect(rowTitles()).toEqual(['One'])
    expect($('.list-filters__status').textContent).toBe('1 of 2 notes with a link')
    type($<HTMLInputElement>('#search'), 'private')
    expect(rowTitles()).toEqual([])
    expect(emptyText()).toContain('Nothing matches.')
  })

  it('opens a new note in Recent', async () => {
    await openShared()
    newNote('Fresh')
    expect(tab('Recent').getAttribute('aria-current')).toBe('true')
    expect(openTitle()).toBe('Fresh')
    expect(banner()).toBeNull()
  })

  it('copies the link and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    await openShared()
    click(buttonNamed('Copy link'))
    await settle()
    expect(writeText).toHaveBeenCalledWith(`${location.origin}/folio/shared/${row('Three').share_id}`)
    expect(banner()?.textContent).toContain('Link copied.')
  })

  it('shows the link selected when it cannot be copied', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    await openShared()
    click(buttonNamed('Copy link'))
    await settle()
    const field = $<HTMLInputElement>('.shared-banner__link')
    expect(field.value).toBe(`${location.origin}/folio/shared/${row('Three').share_id}`)
    expect(document.activeElement).toBe(field)
    expect(banner()?.textContent).toContain('Couldn’t copy.')
  })

  it('keeps the note until the server has stopped the link, then moves to the next row', async () => {
    await openShared()
    server.slow(5000)
    click(buttonNamed('Stop sharing'))
    click(buttonNamed('Stopping…'))
    expect(rowTitles()).toEqual(['Three', 'One'])
    server.slow(0)
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(server.calls.rpcs.filter((call) => call.name === 'unshare_document')).toHaveLength(1)
    expect(row('Three').share_id).toBeNull()
    expect(rowTitles()).toEqual(['One'])
    expect(openTitle()).toBe('One')
    expect(document.activeElement).toBe(rowNamed('One'))
    expect($('main').textContent).toContain('Stopped sharing “Three”.')
  })

  it('says so when stopping fails, and stops on a second try', async () => {
    await openShared()
    server.fail(true)
    await stop()
    expect(rowTitles()).toEqual(['Three', 'One'])
    expect(banner()?.textContent).toContain('Couldn’t reach your account. Try again.')
    server.fail(false)
    await stop()
    expect(rowTitles()).toEqual(['One'])
  })

  it('moves to a visible control once the last note stops being shared', async () => {
    await openShared()
    await stop()
    await stop()
    expect(rowTitles()).toEqual([])
    expect(emptyText()).toContain('No notes are shared.')
    expect(document.activeElement).toBe($('#new-note'))
  })

  it('does not let a read that began before the stop bring the note back', async () => {
    await openShared()
    server.slow(5000)
    act(() => void window.dispatchEvent(new Event('online')))
    server.slow(0)
    await stop()
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(rowTitles()).toEqual(['One'])
  })

  it('leaves another note alone when its Stop sharing answers late', async () => {
    await openShared()
    server.slow(5000)
    click(buttonNamed('Stop sharing'))
    server.slow(0)
    click(rowNamed('One'))
    expect(buttonNamed('Stop sharing', { optional: true })).toBeTruthy()
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(rowTitles()).toEqual(['One'])
    expect(openTitle()).toBe('One')
    expect(banner()?.textContent).not.toContain('Couldn’t')
  })

  it('moves on when sharing is stopped from the Share dialog', async () => {
    await openShared()
    click(buttonNamed('Share'))
    await settle()
    const dialog = () => document.querySelector<HTMLDialogElement>('dialog[open]')!
    click([...dialog().querySelectorAll('button')].find((button) => button.textContent === 'Stop sharing')!)
    await settle()
    act(() => void dialog().dispatchEvent(new Event('close')))
    await settle()
    expect(rowTitles()).toEqual(['One'])
    expect(document.activeElement).toBe(rowNamed('One'))
  })

  it('keeps one way to stop after a delete is undone', async () => {
    await openShared()
    noteAction('Delete')
    click(buttonNamed('Delete note'))
    await settle()
    expect(rowTitles()).toEqual(['One'])
    click(buttonNamed('Undo'))
    await settle()
    expect(rowTitles()).toContain('Three')
    expect(document.querySelector('.link-notice')).toBeNull()
    expect(banner()).toBeTruthy()
  })

  it('keeps what it knows through a repeat sign-in event, and forgets it on signing out', async () => {
    await openShared()
    emit('ana')
    expect(rowTitles()).toEqual(['Three', 'One'])
    emit(null)
    await settle()
    expect(rowTitles()).toEqual([])
    expect(emptyText()).toContain('Sharing needs an account.')
  })

  it.each(['wide', 'phone'])('keeps the open note when its link ends elsewhere (%s)', async (size) => {
    if (size === 'phone') {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width < 768px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    }
    await openShared()
    click(rowNamed('Three'))
    row('Three').share_id = null
    await refresh()
    expect(rowTitles()).toEqual(['One'])
    expect(openTitle()).toBe('Three')
    expect($('main').dataset.view).toBe('editor')
    expect(banner()).toBeNull()
  })

  it('does not carry a note without a link into Shared', async () => {
    click(rowNamed('Private'))
    await openShared()
    expect(openTitle()).toBe('Three')
  })

  it('returns a phone to the list after Stop sharing', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width < 768px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    await refresh()
    click($('.ui-view-menu__button'))
    const items = () => [...document.querySelectorAll<HTMLElement>('.ui-view-menu__list button')]
    expect(items().at(-1)?.textContent).toBe('New note')
    click(items()[1]!)
    await settle()
    click(rowNamed('Three'))
    await stop()
    expect($('main').dataset.view).toBe('list')
    expect(document.activeElement).toBe(rowNamed('One'))
  })
})

describe('the Shared view with nothing to list', () => {
  it('says that sharing needs an account when signed out', async () => {
    await start(null, ['Mine'])
    await openShared()
    expect(emptyText()).toContain('Sharing needs an account.')
    expect(server.calls.rpcs).toEqual([])
  })

  it('says it could not check while offline, and checks again on request', async () => {
    await start('ana', ['Mine'])
    emit(null)
    await settle()
    server.fail(true)
    emit('ana')
    await settle()
    await openShared()
    expect(emptyText()).toContain('Couldn’t check which notes are shared.')
    server.fail(false)
    click(buttonNamed('Try again'))
    await settle()
    expect(emptyText()).toContain('No notes are shared.')
  })

  it('says it is checking until the account answers', async () => {
    await start('ana')
    emit(null)
    await settle()
    server.slow(5000)
    emit('ana')
    await act(() => vi.advanceTimersByTimeAsync(100))
    click(tab('Shared'))
    expect(emptyText()).toContain('Checking your account…')
  })

  it('says when nothing was shared at the last check', async () => {
    await start('ana', ['Mine'])
    server.fail(true)
    await openShared()
    expect(emptyText()).toContain('No notes were shared when last checked.')
    server.fail(false)
    click(buttonNamed('Try again'))
    expect(document.activeElement).toBe($('.list-pane .empty__title'))
    await settle()
    expect(emptyText()).toContain('No notes are shared.')
  })
})
