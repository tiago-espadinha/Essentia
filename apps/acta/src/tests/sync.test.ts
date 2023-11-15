import { describe, expect, it } from 'vitest'
import {
  applyResult, change, claim, conflictOf, isSettled, keepMine, mergeRemote, readResult, readRows, syncAccount,
  takeTheirs, visibleTasks, type SyncPort,
} from '../data/sync'
import { emptyAccount, type AccountState } from '../data/syncStorage'
import type { Task } from '../domain/tasks'
import { FakeAccount, ServerError } from './fakeAccount'

const A = 'aaaaaaaa-0000-4000-8000-000000000001'
const B = 'bbbbbbbb-0000-4000-8000-000000000002'

let counter = 0
/** Deterministic uuids, distinct across a test file. */
const newId = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`

const task = (id: string, text: string, extra: Partial<Task> = {}): Task =>
  ({ id, text, completed: false, category: 'General', due: '', priority: 'none', ...extra })

/** One browser holding one account's copy. */
class Device {
  state: AccountState
  network: { down?: boolean; loseNextAnswer?: boolean } = {}
  session: string | null
  port: SyncPort
  readonly owner: string

  constructor(server: FakeAccount, owner = A) {
    this.owner = owner
    this.state = emptyAccount(owner)
    this.session = owner
    this.port = server.port(() => this.session, this.network)
  }

  get tasks() { return visibleTasks(this.state) }
  find(text: string) { return this.tasks.find((candidate) => candidate.text === text)! }
  add(text: string) { this.state = change(this.state, newId(), task('', text), newId()) }
  edit(text: string, edit: Partial<Task>) {
    const current = this.find(text)
    this.state = change(this.state, current.id, { ...current, ...edit }, newId())
  }
  remove(text: string) { this.state = change(this.state, this.find(text).id, null, newId()) }

  sync() {
    return syncAccount(this.owner, this.port, {
      get: () => this.state,
      update: (next) => { this.state = next(this.state); return true },
      current: () => this.session === this.owner,
    })
  }
}

describe('two devices on one account', () => {
  it('converge after create, edit, complete and delete', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Write report')
    laptop.add('Call bank')
    expect(await laptop.sync()).toBe(true)
    expect(await phone.sync()).toBe(true)
    expect(phone.tasks.map((t) => t.text)).toEqual(['Call bank', 'Write report'])

    phone.edit('Write report', { completed: true, category: 'Work', due: '2023-04-03' })
    phone.remove('Call bank')
    phone.add('Buy milk')
    await phone.sync()
    await laptop.sync()

    expect(laptop.tasks).toEqual(phone.tasks)
    expect(laptop.tasks.map(({ text, completed, category, due }) => ({ text, completed, category, due }))).toEqual([
      { text: 'Buy milk', completed: false, category: 'General', due: '' },
      { text: 'Write report', completed: true, category: 'Work', due: '2023-04-03' },
    ])
    expect(isSettled(laptop.state) && isSettled(phone.state)).toBe(true)
  })

  it('sends offline edits in order once back online', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.network.down = true
    device.add('Draft')
    device.edit('Draft', { text: 'Final' })
    device.edit('Final', { completed: true })
    await expect(device.sync()).rejects.toThrow()
    expect(device.state.operations).toHaveLength(3)

    device.network.down = false
    expect(await device.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ version: 3, content: { text: 'Final', completed: true } }])
  })

  it('applies a write once when its answer is lost and it is sent again', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.add('Once')
    device.network.loseNextAnswer = true
    await expect(device.sync()).rejects.toThrow()
    expect(device.state.operations).toHaveLength(1)

    expect(await device.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ version: 1, content: { text: 'Once' } }])
    expect(device.tasks.map((t) => t.text)).toEqual(['Once'])
  })

  it('settles a retry older than the receipts as already done, not as a duplicate', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.add('Late')
    device.network.loseNextAnswer = true
    await expect(device.sync()).rejects.toThrow()
    server.now += 31 * 86_400_000

    expect(await device.sync()).toBe(true)
    expect(server.read(A)).toHaveLength(1)
    expect(server.read(A)[0]).toMatchObject({ version: 1 })
  })

  it('shows a concurrent edit as a conflict, keeping the unsent change', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Plan trip')
    await laptop.sync()
    await phone.sync()

    laptop.edit('Plan trip', { text: 'Plan trip to Porto' })
    phone.edit('Plan trip', { text: 'Plan trip to Lisbon' })
    expect(await laptop.sync()).toBe(true)
    expect(await phone.sync()).toBe(false)

    const id = phone.tasks[0].id
    expect(conflictOf(phone.state, id)).toBe('changed')
    expect(phone.tasks[0].text).toBe('Plan trip to Lisbon')
    expect(phone.state.operations).toHaveLength(1)
    expect(server.read(A)).toMatchObject([{ version: 2, content: { text: 'Plan trip to Porto' } }])
  })

  it('Keep mine sends this device’s version over the newer one', async () => {
    const { server, phone, laptop, id } = await conflicted()
    phone.state = keepMine(phone.state, id, newId())
    expect(await phone.sync()).toBe(true)
    await laptop.sync()
    expect(laptop.tasks[0].text).toBe('Mine')
    expect(server.read(A)).toMatchObject([{ version: 3 }])
  })

  it('Use theirs drops this device’s unsent changes, chained ones included', async () => {
    const { server, phone, id } = await conflicted()
    phone.edit('Mine', { completed: true })
    phone.state = takeTheirs(phone.state, id)
    expect(await phone.sync()).toBe(true)
    expect(phone.tasks[0]).toMatchObject({ text: 'Theirs', completed: false })
    expect(server.read(A)).toMatchObject([{ version: 2 }])
  })

  it('shows a task deleted here but changed elsewhere, so it can come back', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Shared')
    await laptop.sync()
    await phone.sync()
    laptop.edit('Shared', { text: 'Edited' })
    await laptop.sync()
    phone.remove('Shared')

    expect(await phone.sync()).toBe(false)
    const id = phone.tasks[0].id
    expect(phone.tasks[0].text).toBe('Edited')
    expect(conflictOf(phone.state, id)).toBe('deleted-here')
    phone.state = keepMine(phone.state, id, newId())
    await phone.sync()
    expect(phone.tasks).toEqual([])
    expect(server.read(A)).toMatchObject([{ content: null, version: 3 }])
  })

  it('settles a conflict by itself when both devices made the same change', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Same')
    await laptop.sync()
    await phone.sync()
    laptop.edit('Same', { completed: true })
    phone.edit('Same', { completed: true })
    await laptop.sync()
    expect(await phone.sync()).toBe(true)
    expect(isSettled(phone.state)).toBe(true)
  })

  it('brings an undone delete back as a new version, in its old place', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.add('First')
    device.add('Second')
    await device.sync()
    const first = device.find('First')
    device.remove('First')
    await device.sync()
    expect(device.state.order).not.toContain(first.id)

    device.state = change(device.state, first.id, first, newId(), null)
    await device.sync()
    expect(server.read(A).find((row) => (row as { id: string }).id === first.id)).toMatchObject({ version: 3, content: { text: 'First' } })
  })
})

async function conflicted() {
  const server = new FakeAccount()
  const laptop = new Device(server)
  const phone = new Device(server)
  laptop.add('Start')
  await laptop.sync()
  await phone.sync()
  laptop.edit('Start', { text: 'Theirs' })
  phone.edit('Start', { text: 'Mine' })
  await laptop.sync()
  await phone.sync()
  return { server, laptop, phone, id: phone.tasks[0].id }
}

describe('priority across devices', () => {
  it('carries a set priority to the other device and clears it back to none', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('File taxes')
    laptop.edit('File taxes', { priority: 'high' })
    expect(await laptop.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ content: { text: 'File taxes', priority: 'high' } }])
    expect(await phone.sync()).toBe(true)
    expect(phone.find('File taxes').priority).toBe('high')

    phone.edit('File taxes', { priority: 'none' })
    expect(await phone.sync()).toBe(true)
    // None is stored as no key, the shape written before priorities existed.
    expect(server.read(A)).toEqual([expect.objectContaining({ content: { text: 'File taxes', completed: false, category: 'General', due: '' } })])
    await laptop.sync()
    expect(laptop.find('File taxes').priority).toBe('none')
  })

  it('treats a priority change as a change, and a conflict over it like any other', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Plan')
    await laptop.sync()
    await phone.sync()
    laptop.edit('Plan', { priority: 'low' })
    phone.edit('Plan', { priority: 'high' })
    await laptop.sync()
    expect(await phone.sync()).toBe(false)
    const id = phone.find('Plan').id
    expect(conflictOf(phone.state, id)).toBe('changed')
    phone.state = keepMine(phone.state, id, newId())
    expect(await phone.sync()).toBe(true)
    await laptop.sync()
    expect(laptop.find('Plan').priority).toBe('high')
  })
})

describe('steps across devices', () => {
  const steps = [
    { id: 's1', text: 'Gather receipts', done: true },
    { id: 's2', text: 'Fill the form', done: false },
  ]

  it('carries steps, their order and ticks to the other device, and clears them back to no key', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('File taxes')
    laptop.edit('File taxes', { steps })
    expect(await laptop.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ content: { text: 'File taxes', steps } }])
    expect(await phone.sync()).toBe(true)
    expect(phone.find('File taxes').steps).toEqual(steps)

    phone.edit('File taxes', { steps: [{ ...steps[1], done: true }, steps[0]] })
    expect(await phone.sync()).toBe(true)
    await laptop.sync()
    expect(laptop.find('File taxes').steps).toEqual([{ ...steps[1], done: true }, steps[0]])

    laptop.edit('File taxes', { steps: undefined })
    expect(await laptop.sync()).toBe(true)
    // No steps is stored as no key, the shape written before steps existed.
    expect(server.read(A)).toEqual([expect.objectContaining({ content: { text: 'File taxes', completed: false, category: 'General', due: '' } })])
    await phone.sync()
    expect(phone.find('File taxes')).not.toHaveProperty('steps')
  })

  it('treats a steps-only edit as a change, and edits on two devices as one task’s conflict', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Plan')
    laptop.edit('Plan', { steps })
    await laptop.sync()
    await phone.sync()
    const writes = server.writes
    laptop.edit('Plan', { steps: [steps[0], { ...steps[1], done: true }] })
    expect(laptop.state.operations).toHaveLength(1)
    phone.edit('Plan', { steps: [steps[0], { ...steps[1], text: 'Fill and sign the form' }] })
    await laptop.sync()
    expect(server.writes).toBe(writes + 1)
    expect(await phone.sync()).toBe(false)
    const id = phone.find('Plan').id
    expect(conflictOf(phone.state, id)).toBe('changed')

    phone.state = takeTheirs(phone.state, id)
    expect(phone.find('Plan').steps).toEqual([steps[0], { ...steps[1], done: true }])
    expect(isSettled(phone.state)).toBe(true)
  })

  it('reads rows written before steps without any, and skips a row with malformed steps', () => {
    const content = { text: 'Old', completed: false, category: 'General', due: '' }
    const rows = readRows([
      { id: A, version: 1, content, created_at: '2023-04-01T00:00:00Z' },
      { id: B, version: 1, content: { ...content, text: 'Odd', steps: [{ id: 's1', text: '', done: false }] }, created_at: '2023-04-01T00:00:00Z' },
    ])
    expect(visibleTasks(mergeRemote(emptyAccount(A), rows))).toEqual([task(A, 'Old')])
  })
})

describe('category colours across devices', () => {
  it('carries a colour to the other device with the rest of the task, and Auto back to no key', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Report')
    laptop.edit('Report', { category: 'Work', tone: 2, due: '2023-07-10', time: '09:30', priority: 'high' })
    expect(await laptop.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ content: { category: 'Work', tone: 2, time: '09:30', priority: 'high' } }])
    expect(await phone.sync()).toBe(true)
    expect(phone.find('Report')).toMatchObject({ category: 'Work', tone: 2 })

    phone.edit('Report', { tone: undefined })
    expect(phone.state.operations).toHaveLength(1)
    expect(await phone.sync()).toBe(true)
    await laptop.sync()
    expect(laptop.find('Report')).not.toHaveProperty('tone')
  })

  it('never queues a colour on General', () => {
    const laptop = new Device(new FakeAccount())
    laptop.add('Report')
    const before = laptop.state
    laptop.edit('Report', { tone: 2 })
    expect(laptop.state).toBe(before)
  })
})

describe('due times across devices', () => {
  it('carries a time to the other device with steps and priority, and clears it back to no key', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    const steps = [{ id: 's1', text: 'Book the room', done: false }]
    laptop.add('Stand-up')
    laptop.edit('Stand-up', { due: '2023-07-08', time: '09:30', priority: 'high', steps })
    expect(await laptop.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ content: { due: '2023-07-08', time: '09:30', priority: 'high', steps } }])
    expect(await phone.sync()).toBe(true)
    expect(phone.find('Stand-up')).toMatchObject({ due: '2023-07-08', time: '09:30', priority: 'high', steps })

    phone.edit('Stand-up', { due: '', time: undefined, priority: 'none', steps: undefined })
    expect(await phone.sync()).toBe(true)
    // No time is stored as no key, the shape written before times existed.
    expect(server.read(A)).toEqual([expect.objectContaining({ content: { text: 'Stand-up', completed: false, category: 'General', due: '' } })])
    await laptop.sync()
    expect(laptop.find('Stand-up')).not.toHaveProperty('time')
  })

  it('treats a time-only edit as a change, the same time as none, and edits on two devices as a conflict', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Call')
    laptop.edit('Call', { due: '2023-07-08', time: '09:00' })
    await laptop.sync()
    await phone.sync()
    laptop.edit('Call', { time: '09:00' })
    expect(laptop.state.operations).toHaveLength(0)
    const writes = server.writes
    laptop.edit('Call', { time: '10:00' })
    expect(laptop.state.operations).toHaveLength(1)
    phone.edit('Call', { time: '11:00' })
    await laptop.sync()
    expect(server.writes).toBe(writes + 1)
    expect(await phone.sync()).toBe(false)
    const id = phone.find('Call').id
    expect(conflictOf(phone.state, id)).toBe('changed')

    phone.state = keepMine(phone.state, id, newId())
    expect(await phone.sync()).toBe(true)
    await laptop.sync()
    expect(laptop.find('Call').time).toBe('11:00')
  })

  it('reads rows written before times without one, and skips a row with a malformed time or no day', () => {
    const content = { text: 'Old', completed: false, category: 'General', due: '2023-07-08' }
    const C = 'cccccccc-0000-4000-8000-000000000003'
    const D = 'dddddddd-0000-4000-8000-000000000004'
    const rows = readRows([
      { id: A, version: 1, content, created_at: '2023-04-01T00:00:00Z' },
      { id: B, version: 1, content: { ...content, text: 'Odd', time: '24:00' }, created_at: '2023-04-01T00:00:00Z' },
      { id: C, version: 1, content: { ...content, text: 'Undated', due: '', time: '09:00' }, created_at: '2023-04-01T00:00:00Z' },
      { id: D, version: 1, content: { ...content, text: 'Timed', time: '07:45' }, created_at: '2023-04-01T00:00:00Z' },
    ])
    expect(visibleTasks(mergeRemote(emptyAccount(A), rows))).toEqual(
      expect.arrayContaining([task(A, 'Old', { due: '2023-07-08' }), task(D, 'Timed', { due: '2023-07-08', time: '07:45' })]))
    expect(visibleTasks(mergeRemote(emptyAccount(A), rows))).toHaveLength(2)
  })

  it('adds a timed task made while signed out with its time', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.state = claim(device.state, [task('old-1', 'Dentist', { due: '2023-07-10', time: '15:20' })], newId).state
    expect(await device.sync()).toBe(true)
    expect(server.read(A)).toMatchObject([{ content: { text: 'Dentist', due: '2023-07-10', time: '15:20' } }])
  })
})

describe('accounts stay apart', () => {
  it('refuses a write queued for one account once another is signed in, and keeps it', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.add('A’s task')
    device.session = B
    // The guard stops the device first; the server refuses it too.
    expect(await device.sync()).toBe(false)
    await expect(device.port.write(A, device.state.operations[0])).rejects.toThrow(ServerError)
    expect(server.read(B)).toEqual([])
    expect(device.state.operations).toHaveLength(1)
  })

  it('drops an answer that arrives after the account changed', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    device.add('Pending')
    const write = device.port.write
    device.port = { ...device.port, write: async (owner, operation) => {
      const answer = await write(owner, operation)
      device.session = B
      return answer
    } }
    expect(await device.sync()).toBe(false)
    expect(device.state.operations).toHaveLength(1)
  })

  it('reads only the signed-in account’s tasks', async () => {
    const server = new FakeAccount()
    const a = new Device(server, A)
    const b = new Device(server, B)
    a.add('Private')
    await a.sync()
    await b.sync()
    expect(b.tasks).toEqual([])
  })
})

describe('first sign-in with tasks made while signed out', () => {
  const legacy = [task('old-1', 'Top'), task('aaaaaaaa-1111-4111-8111-111111111111', 'Middle'), task('old-3', 'Bottom')]

  it('adds them once, in order, under ids the account accepts', async () => {
    const server = new FakeAccount()
    const device = new Device(server)
    const first = claim(device.state, legacy, newId)
    expect(first.claimed).toEqual(['old-3', 'aaaaaaaa-1111-4111-8111-111111111111', 'old-1'])
    // A retry after a crash finds every mapping and adds nothing.
    const again = claim(first.state, legacy, newId)
    expect(again.state).toBe(first.state)
    device.state = again.state

    expect(await device.sync()).toBe(true)
    expect(device.tasks.map((t) => t.text)).toEqual(['Top', 'Middle', 'Bottom'])
    expect(device.state.legacyIds['aaaaaaaa-1111-4111-8111-111111111111']).toBe('aaaaaaaa-1111-4111-8111-111111111111')
    expect(server.read(A)).toHaveLength(3)
  })

  it('leaves a task the account can’t hold on the device', () => {
    const { claimed } = claim(emptyAccount(A), [task('long', 'x'.repeat(501)), task('ok', 'Fine')], newId)
    expect(claimed).toEqual(['ok'])
  })
})

describe('checking what the server sends', () => {
  it('skips malformed rows and keeps unsent changes on top of newer ones', () => {
    let state = change(emptyAccount(A), B, task(B, 'Mine'), newId())
    state = mergeRemote(state, readRows([
      null,
      { id: 'not-a-uuid', version: 1, content: null, created_at: '2023-04-01T00:00:00Z' },
      { id: A, version: 1, content: { text: '', completed: false, category: 'x', due: '' }, created_at: '2023-04-01T00:00:00Z' },
      { id: B, version: 4, content: { text: 'Server', completed: false, category: 'General', due: '' }, created_at: '2023-04-01T00:00:00Z' },
    ]))
    expect(Object.keys(state.tasks)).toEqual([B])
    expect(visibleTasks(state).map((t) => t.text)).toEqual(['Mine'])
  })

  it('reads rows written before priorities as none, and skips an unknown level', () => {
    const rows = readRows([
      { id: A, version: 1, content: { text: 'Old', completed: false, category: 'General', due: '' }, created_at: '2023-04-01T00:00:00Z' },
      { id: B, version: 1, content: { text: 'Odd', completed: false, category: 'General', due: '', priority: 'urgent' }, created_at: '2023-04-01T00:00:00Z' },
    ])
    expect(visibleTasks(mergeRemote(emptyAccount(A), rows))).toEqual([task(A, 'Old')])
  })

  it('never takes an older version over a newer one', () => {
    const row = (version: number, text: string) =>
      ({ id: B, version, content: { text, completed: false, category: 'General', due: '' }, createdAt: '2023-04-01T00:00:00Z' })
    const state = mergeRemote(mergeRemote(emptyAccount(A), [row(5, 'New')]), [row(3, 'Old')])
    expect(visibleTasks(state)[0].text).toBe('New')
  })

  it('orders tasks new to this device newest first', () => {
    const row = (id: string, text: string, at: string) =>
      ({ id, version: 1, content: { text, completed: false, category: 'General', due: '' }, createdAt: at })
    const state = mergeRemote(emptyAccount(A), [row(A, 'Older', '2023-03-01T00:00:00Z'), row(B, 'Newer', '2023-03-02T00:00:00Z')])
    expect(visibleTasks(state).map((t) => t.text)).toEqual(['Newer', 'Older'])
  })

  it('rejects an answer that isn’t the write function’s', () => {
    expect(readResult({ status: 'applied', version: 'x' })).toBeNull()
    expect(readResult({ status: 'ok', version: 1, content: null, created_at: '2023-04-01T00:00:00Z' })).toBeNull()
    expect(readResult({ status: 'conflict', version: 0, content: null, created_at: null })).toMatchObject({ version: 0 })
  })

  it('ignores an answer to a write another tab already took', () => {
    const state = change(emptyAccount(A), B, task(B, 'Once'), newId())
    const operation = state.operations[0]
    const result = { status: 'applied' as const, version: 1, content: operation.content, createdAt: '2023-04-01T00:00:00Z' }
    const taken = applyResult(state, operation, result)
    expect(applyResult(taken, operation, result)).toEqual(taken)
  })
})

describe('the fake follows the write function', () => {
  it('refuses a reused operation id with another request, and invalid tasks', () => {
    const server = new FakeAccount()
    const operation = { operationId: newId(), taskId: B, expectedVersion: 0, content: { text: 'A', completed: false, category: 'G', due: '' } }
    server.write(A, A, operation)
    expect(() => server.write(A, A, { ...operation, content: { ...operation.content, text: 'B' } })).toThrow('Operation ID already used')
    expect(() => server.write(A, A, { ...operation, operationId: newId(), content: { ...operation.content, text: ' ' } })).toThrow('Invalid task')
    expect(() => server.write(null, A, operation)).toThrow('Not signed in')
  })

  it('accepts an optional low, medium or high priority and refuses any other value', () => {
    const server = new FakeAccount()
    const content = { text: 'A', completed: false, category: 'G', due: '' }
    const write = (priority: unknown) =>
      server.write(A, A, { operationId: newId(), taskId: newId(), expectedVersion: 0, content: { ...content, priority } as never })
    for (const level of ['low', 'medium', 'high']) expect(write(level)).toMatchObject({ status: 'applied' })
    for (const level of ['none', 'urgent', '', 3, null]) expect(() => write(level)).toThrow('Invalid task')
  })

  // The same cases as supabase/time.sql refuses, written out rather than read from isContent.
  it('accepts an HH:MM time on a dated task and refuses any other time, or one without a day', () => {
    const server = new FakeAccount()
    const content = { text: 'A', completed: false, category: 'G', due: '2023-07-08' }
    const write = (time: unknown, due = content.due) =>
      server.write(A, A, { operationId: newId(), taskId: newId(), expectedVersion: 0, content: { ...content, due, time } as never })
    for (const time of ['00:00', '09:05', '23:59']) expect(write(time)).toMatchObject({ status: 'applied' })
    for (const time of ['24:00', '7:30', '12:60', '09:30:00', '09:30\n', '', null, 930]) expect(() => write(time)).toThrow('Invalid task')
    expect(() => write('09:30', '')).toThrow('Invalid task')
  })

  // The same cases as supabase/steps.sql refuses.
  it('accepts 1 to 50 well-formed steps and refuses anything else', () => {
    const server = new FakeAccount()
    const content = { text: 'A', completed: false, category: 'G', due: '' }
    const step = (index: number, extra: object = {}) => ({ id: `s${index}`, text: `Step ${index}`, done: false, ...extra })
    const write = (steps: unknown) =>
      server.write(A, A, { operationId: newId(), taskId: newId(), expectedVersion: 0, content: { ...content, steps } as never })
    expect(write([step(1)])).toMatchObject({ status: 'applied' })
    expect(write(Array.from({ length: 50 }, (_, index) => step(index)))).toMatchObject({ status: 'applied' })
    expect(write([step(1, { text: 'x'.repeat(200), id: 'i'.repeat(36) })])).toMatchObject({ status: 'applied' })
    const refused = [
      [], null, 'Step', {}, [null], [[]],
      Array.from({ length: 51 }, (_, index) => step(index)),
      [step(1), step(1)],
      [step(1, { text: '   ' })], [step(1, { text: 'x'.repeat(201) })], [step(1, { text: 3 })],
      [step(1, { id: '' })], [step(1, { id: 'i'.repeat(37) })], [step(1, { id: 1 })],
      [step(1, { done: 'yes' })], [step(1, { extra: true })], [{ id: 's1', text: 'No done' }],
    ]
    for (const steps of refused) expect(() => write(steps)).toThrow('Invalid task')
  })
})

describe('completion days across devices', () => {
  async function pair() {
    const server = new FakeAccount()
    const laptop = new Device(server)
    const phone = new Device(server)
    laptop.add('Report')
    await laptop.sync()
    await phone.sync()
    return { server, laptop, phone }
  }
  const tick = (device: Device, completedOn: string) => device.edit('Report', { completed: true, completedOn })

  it('carries the day to the other device, and unticking clears it', async () => {
    const { laptop, phone } = await pair()
    tick(laptop, '2023-04-01')
    await laptop.sync()
    await phone.sync()
    expect(phone.find('Report').completedOn).toBe('2023-04-01')
    phone.edit('Report', { completed: false, completedOn: undefined })
    await phone.sync()
    await laptop.sync()
    expect(laptop.find('Report')).not.toHaveProperty('completedOn')
  })

  it('treats ticks on different days as a conflict, each side keeping its own day', async () => {
    for (const [resolve, day] of [['mine', '2023-04-02'], ['theirs', '2023-04-01']] as const) {
      const { laptop, phone } = await pair()
      tick(laptop, '2023-04-01')
      tick(phone, '2023-04-02')
      await laptop.sync()
      await phone.sync()
      const { id } = phone.find('Report')
      expect(conflictOf(phone.state, id)).toBe('changed')
      phone.state = resolve === 'mine' ? keepMine(phone.state, id, newId()) : takeTheirs(phone.state, id)
      await phone.sync()
      await laptop.sync()
      expect(phone.find('Report').completedOn).toBe(day)
      expect(laptop.find('Report').completedOn).toBe(day)
    }
  })

  it('adds a task completed while signed out with its day', async () => {
    const server = new FakeAccount()
    const laptop = new Device(server)
    laptop.state = claim(laptop.state, [task('old', 'Filed', { completed: true, completedOn: '2023-03-31' })], newId).state
    await laptop.sync()
    expect(laptop.find('Filed').completedOn).toBe('2023-03-31')
  })
})
