import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyAccount, readAccountState, writeAccountState, type AccountState } from '../data/syncStorage'

const TASK = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const state: AccountState = {
  ...emptyAccount('account-a'),
  tasks: { [TASK]: { version: 2, content: { text: 'Write', completed: false, category: 'Work', due: '' }, createdAt: '2023-04-01T00:00:00Z' } },
  order: [TASK],
  legacyIds: { 'old-id': TASK },
  operations: [{
    operationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    taskId: TASK,
    expectedVersion: 2,
    content: { text: 'Write more', completed: false, category: 'Work', due: '' },
  }],
  conflicts: { [TASK]: { version: 3, content: null, createdAt: '2023-04-01T00:00:00Z' } },
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('account sync storage', () => {
  it('persists each account’s copy separately', () => {
    expect(writeAccountState(state)).toBe(true)
    expect(readAccountState('account-a')).toEqual({ status: 'ok', state })
    expect(readAccountState('account-b')).toEqual({ status: 'ok', state: emptyAccount('account-b') })
  })

  it('keeps a priority in the account copy, and refuses one the server would', () => {
    const ranked = { ...state.operations[0], content: { ...state.operations[0].content!, priority: 'high' as const } }
    expect(writeAccountState({ ...state, operations: [ranked] })).toBe(true)
    expect(readAccountState('account-a')).toEqual({ status: 'ok', state: { ...state, operations: [ranked] } })
    const explicitNone = { ...ranked, content: { ...ranked.content, priority: 'none' } }
    expect(writeAccountState({ ...state, operations: [explicitNone as never] })).toBe(false)
  })

  it('keeps steps in the account copy, and refuses steps the server would', () => {
    const steps = [{ id: 's1', text: 'Outline', done: true }]
    const stepped = { ...state.operations[0], content: { ...state.operations[0].content!, steps } }
    const row = { ...state.tasks[TASK], content: { ...state.tasks[TASK].content!, steps } }
    const next = { ...state, operations: [stepped], tasks: { [TASK]: row } }
    expect(writeAccountState(next)).toBe(true)
    expect(readAccountState('account-a')).toEqual({ status: 'ok', state: next })
    for (const bad of [[], [{ ...steps[0], text: '' }], [steps[0], steps[0]]]) {
      expect(writeAccountState({ ...state, operations: [{ ...stepped, content: { ...stepped.content, steps: bad } }] })).toBe(false)
    }
    // A copy holding such steps reads as unreadable rather than being trusted.
    localStorage.setItem('essentia-acta-account:account-a', JSON.stringify({ ...next, tasks: { [TASK]: { ...row, content: { ...row.content, steps: [] } } } }))
    expect(readAccountState('account-a')).toEqual({ status: 'error' })
  })

  it('keeps a time on a dated task in the account copy, and refuses one the server would', () => {
    const dated = { ...state.operations[0].content!, due: '2023-07-08' }
    const timed = { ...state.operations[0], content: { ...dated, time: '09:30' } }
    const row = { ...state.tasks[TASK], content: { ...dated, time: '18:00' } }
    const next = { ...state, operations: [timed], tasks: { [TASK]: row } }
    expect(writeAccountState(next)).toBe(true)
    expect(readAccountState('account-a')).toEqual({ status: 'ok', state: next })
    // Priority, steps and time together count as seven keys; one more is refused.
    const full = { ...timed.content, priority: 'high' as const, steps: [{ id: 's1', text: 'Outline', done: false }] }
    expect(writeAccountState({ ...state, operations: [{ ...timed, content: full }] })).toBe(true)
    expect(writeAccountState({ ...state, operations: [{ ...timed, content: { ...full, extra: 1 } as never }] })).toBe(false)
    for (const bad of ['24:00', '9:30', '9:5', '12:60', '1200', '09:30:00', '09:30 ', '  ', '', null, 930, {}]) {
      expect(writeAccountState({ ...state, operations: [{ ...timed, content: { ...dated, time: bad } as never }] })).toBe(false)
    }
    expect(writeAccountState({ ...state, operations: [{ ...timed, content: { ...timed.content, due: '' } }] })).toBe(false)
    // A copy holding a time without a day reads as unreadable rather than being trusted.
    localStorage.setItem('essentia-acta-account:account-a', JSON.stringify({ ...next, tasks: { [TASK]: { ...row, content: { ...row.content, due: '' } } } }))
    expect(readAccountState('account-a')).toEqual({ status: 'error' })
  })

  it('keeps a category colour in the account copy, and refuses one the server would', () => {
    const base = { ...state.operations[0].content!, category: 'Work' }
    const toned = { ...state.operations[0], content: { ...base, tone: 4 } }
    const next = { ...state, operations: [toned] }
    expect(writeAccountState(next)).toBe(true)
    expect(readAccountState('account-a')).toEqual({ status: 'ok', state: next })
    for (const bad of [0, 7, 1.5, '4', null, true]) {
      expect(writeAccountState({ ...state, operations: [{ ...toned, content: { ...base, tone: bad } as never }] })).toBe(false)
    }
    // General is always the neutral ring, however it is spelled.
    for (const category of ['General', ' general ']) {
      expect(writeAccountState({ ...state, operations: [{ ...toned, content: { ...base, category, tone: 4 } }] })).toBe(false)
    }
  })

  it('reports unreadable or malformed data without replacing pending work', () => {
    localStorage.setItem('essentia-acta-account:account-a', '{broken')
    expect(readAccountState('account-a')).toEqual({ status: 'error' })
    expect(localStorage.getItem('essentia-acta-account:account-a')).toBe('{broken')
    localStorage.setItem('essentia-acta-account:account-a', JSON.stringify({ ...state, owner: 'account-b' }))
    expect(readAccountState('account-a')).toEqual({ status: 'error' })
    localStorage.setItem('essentia-acta-account:account-a', JSON.stringify({ ...state, order: [TASK, TASK] }))
    expect(readAccountState('account-a')).toEqual({ status: 'error' })
  })

  it('rejects invalid operations and reports storage failures', () => {
    expect(writeAccountState({ ...state, operations: [...state.operations, state.operations[0]] })).toBe(false)
    const tooLong = { ...state.operations[0], operationId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', content: { text: 'x'.repeat(501), completed: false, category: '', due: '' } }
    expect(writeAccountState({ ...state, operations: [tooLong] })).toBe(false)
    // The server trims only spaces, so padding beyond the limit is refused here too.
    const padded = { ...tooLong, content: { text: 'x' + '\t'.repeat(500), completed: false, category: '', due: '' } }
    expect(writeAccountState({ ...state, operations: [padded] })).toBe(false)
    expect(writeAccountState({ ...state, operations: [{ ...state.operations[0], expectedVersion: Number.MAX_SAFE_INTEGER }] })).toBe(false)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError') })
    expect(writeAccountState(state)).toBe(false)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Denied', 'SecurityError') })
    expect(readAccountState('account-a')).toEqual({ status: 'error' })
  })
})

describe('the completion day in the account copy', () => {
  const content = { text: 'Write', completed: true, category: 'Work', due: '2023-04-01', completedOn: '2023-04-02' }
  const queued = (changed: object) => ({ ...state, operations: [{ ...state.operations[0], content: changed }] }) as never

  it('is kept on a completed task, alone or with every other optional key', () => {
    const full = { ...content, priority: 'high', time: '09:30', tone: 2, steps: [{ id: 's1', text: 'Outline', done: true }] }
    expect(writeAccountState(queued(content))).toBe(true)
    expect(writeAccountState(queued(full))).toBe(true)
  })

  it('is refused on an open task, and when it is not a day', () => {
    expect(writeAccountState(queued({ ...content, completed: false }))).toBe(false)
    for (const completedOn of ['', null, undefined, 20230402, '2023-02-30', '2023-04-02T10:00:00Z']) {
      expect(writeAccountState(queued({ ...content, completedOn })), String(completedOn)).toBe(false)
    }
  })
})
