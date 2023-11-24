import type { SupabaseClient } from '@supabase/supabase-js'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { addDays, todayIso } from '../domain/tasks'
import { FakeAccount, fakeClient } from './fakeAccount'
import { $, addTask, buttonNamed, click, openTask, renderApp, setupApp, taskTexts, type } from './testing'

const account = vi.hoisted(() => ({ client: null as unknown as SupabaseClient }))
vi.mock('@essentia/supabase', async (original) => ({
  ...(await original<typeof import('@essentia/supabase')>()),
  getSupabase: () => ({
    from: (table: string) => account.client.from(table),
    rpc: (name: string, args: object) => account.client.rpc(name, args),
    auth: { onAuthStateChange: (callback: never) => account.client.auth.onAuthStateChange(callback) },
  }),
}))
setupApp()
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false }

const ANA = 'aaaaaaaa-0000-4000-8000-00000000000a'

async function settle(change: () => void = () => {}) {
  act(change)
  await act(() => vi.advanceTimersByTimeAsync(2000))
}

let server: FakeAccount
let device: ReturnType<typeof fakeClient>

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('1280px'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vi.stubEnv('VITE_SUPABASE_URL', 'https://test.supabase.co')
  vi.useFakeTimers()
  server = new FakeAccount()
  device = fakeClient(server)
  account.client = device.client
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

const panel = () => document.querySelector<HTMLElement>('.panel')
const nameField = () => $<HTMLTextAreaElement>('.panel__text')
const onServer = () => (server.read(ANA) as { id: string; content: { text: string; priority?: string } | null }[])

function typeName(value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  act(() => {
    nameField().focus()
    set.call(nameField(), value)
    nameField().dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  })
}

function pickPriority(value: string) {
  const select = $<HTMLSelectElement>('.panel select')
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/** Signed in with "Plan" open, then changed on another device (null deletes it there). */
async function openThenChangeElsewhere(content: { text: string } | null) {
  device.restore(ANA)
  renderApp()
  await settle()
  addTask('Plan')
  await settle()
  openTask('Plan')
  server.write(ANA, ANA, {
    operationId: 'cccccccc-0000-4000-8000-000000000001', taskId: onServer()[0].id, expectedVersion: 1,
    content: content && { completed: false, category: 'General', due: todayIso(), ...content },
  })
}

describe('the task panel with an account', () => {
  it('offers Keep mine for a task changed on another device', async () => {
    await openThenChangeElsewhere({ text: 'Plan the trip' })
    await settle(() => pickPriority('high'))
    expect($('.panel .task__conflict-text').textContent).toBe('Changed on another device.')
    const mine = $<HTMLButtonElement>('.panel .task__resolve')
    act(() => mine.focus())
    await settle(() => click(mine))
    expect(panel()?.querySelector('.task__conflict')).toBeNull()
    expect(document.activeElement).toBe(panel())
    expect(onServer()[0].content).toMatchObject({ text: 'Plan', priority: 'high' })
  })

  it('keeps one set of choices: the panel’s while open, the row’s once closed', async () => {
    await openThenChangeElsewhere({ text: 'Plan the trip' })
    await settle(() => pickPriority('high'))
    expect(document.querySelectorAll('.task__conflict')).toHaveLength(1)
    expect(panel()?.querySelector('.task__conflict')).not.toBeNull()
    click($('.panel__close'))
    expect(panel()).toBeNull()
    expect(document.querySelectorAll('.task__conflict')).toHaveLength(1)
    expect($('.task .task__conflict').textContent).toContain('Keep mine')
    expect($('.task .task__conflict').textContent).toContain('Use theirs')
  })

  it('shows theirs in the fields after Use theirs', async () => {
    await openThenChangeElsewhere({ text: 'Plan the trip' })
    await settle(() => pickPriority('high'))
    await settle(() => click($('.panel .task__resolve:last-child')))
    expect(nameField().value).toBe('Plan the trip')
    expect($<HTMLSelectElement>('.panel select').value).toBe('none')
  })

  it('closes when Use theirs accepts a delete from another device', async () => {
    await openThenChangeElsewhere(null)
    await settle(() => pickPriority('high'))
    expect($('.panel .task__conflict-text').textContent).toBe('Deleted on another device.')
    const theirs = $<HTMLButtonElement>('.panel .task__resolve:last-child')
    act(() => theirs.focus())
    await settle(() => click(theirs))
    expect(panel()).toBeNull()
    expect(taskTexts()).toEqual([])
    expect(document.activeElement).toBe($('#add-task'))
  })

  it('locks the fields of a task deleted here and changed elsewhere until a choice', async () => {
    await openThenChangeElsewhere({ text: 'Plan the trip' })
    await settle(() => click(buttonNamed('Delete')))
    expect(panel()).toBeNull()
    openTask('Plan the trip')
    expect($('.panel .task__conflict-text').textContent).toBe('You deleted this, but it changed on another device.')
    expect(nameField().disabled).toBe(true)
    expect($<HTMLFieldSetElement>('.panel__body').disabled).toBe(true)
    expect($<HTMLInputElement>('.panel__head input[type="checkbox"]').disabled).toBe(true)
  })

  it('discards typed text when the account changes', async () => {
    device.restore(ANA)
    renderApp()
    await settle()
    addTask('Plan')
    await settle()
    openTask('Plan')
    typeName('Half typed')
    await settle(() => device.signIn(null))
    expect(panel()).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY) ?? '').not.toContain('Half typed')
    await settle(() => device.signIn(ANA))
    expect(taskTexts()).toEqual(['Plan'])
    expect(onServer()[0].content).toMatchObject({ text: 'Plan' })
  })

  it('says nothing about a typed day dropped with the account', async () => {
    device.restore(ANA)
    renderApp()
    await settle()
    addTask('Plan')
    await settle()
    openTask('Plan')
    const day = $<HTMLInputElement>('.panel input[type="date"]')
    act(() => { day.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true })) })
    type(day, addDays(todayIso(), 30))
    await settle(() => device.signIn(null))
    expect($('.acta-added').textContent).toBe('')
  })
})
