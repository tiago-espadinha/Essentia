import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadTasks, saveTasks, STORAGE_KEY } from '../data/storage'
import type { Task } from '../domain/tasks'

const valid: Task = { id: 'a', text: 'Write', completed: false, category: 'Work', due: '2022-05-28', priority: 'high' }

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('task storage', () => {
  it('starts empty when nothing is saved', () => {
    expect(loadTasks()).toEqual([])
  })

  it('round-trips the list under the prefixed key', () => {
    expect(saveTasks([valid])).toBe(true)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([valid])
    expect(loadTasks()).toEqual([valid])
  })

  it('loads tasks saved before priorities, or with an unknown level, at none', () => {
    const legacy = { id: 'a', text: 'Write', completed: false, category: 'Work', due: '2022-05-28' }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([legacy, { ...valid, id: 'b', priority: 'urgent' }]))
    expect(loadTasks()).toEqual([
      { ...valid, priority: 'none' },
      { ...valid, id: 'b', priority: 'none' },
    ])
  })

  it('round-trips a task’s steps in order, and loads tasks saved before steps without any', () => {
    const steps = [{ id: 's2', text: 'Draft', done: true }, { id: 's1', text: 'Send', done: false }]
    saveTasks([{ ...valid, steps }, { ...valid, id: 'b' }])
    expect(loadTasks()).toEqual([{ ...valid, steps }, { ...valid, id: 'b' }])
    expect(loadTasks()[1]).not.toHaveProperty('steps')
  })

  it('keeps the task but drops steps it can’t trust', () => {
    const good = { id: 's1', text: 'Draft', done: false }
    const entries = [
      { ...valid, steps: [good, null, { id: 's2', text: ' ', done: false }, { ...good, text: 'Again' }, { id: 's3', text: ' Trim ', done: 'no' }, { id: 's4', text: ' Trim ', done: true, extra: 1 }] },
      { ...valid, id: 'b', steps: 'not a list' },
      { ...valid, id: 'c', steps: [] },
      { ...valid, id: 'd', steps: Array.from({ length: 60 }, (_, index) => ({ id: `s${index}`, text: 'Step', done: false })) },
    ]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    const [kept, notList, empty, long] = loadTasks()
    expect(kept.steps).toEqual([good, { id: 's4', text: 'Trim', done: true }])
    expect(notList).toEqual({ ...valid, id: 'b' })
    expect(empty).toEqual({ ...valid, id: 'c' })
    expect(long.steps).toHaveLength(50)
  })

  it('round-trips a task’s time with its steps and priority, and loads tasks saved before times without one', () => {
    const steps = [{ id: 's1', text: 'Draft', done: true }]
    saveTasks([{ ...valid, time: '09:30', steps }, { ...valid, id: 'b' }])
    expect(loadTasks()).toEqual([{ ...valid, time: '09:30', steps }, { ...valid, id: 'b' }])
    expect(loadTasks()[1]).not.toHaveProperty('time')
  })

  it('round-trips a category colour and drops one it can’t trust or that sits on General', () => {
    saveTasks([
      { ...valid, tone: 3 },
      ...[0, 7, 2.5, '2', null].map((tone, index) => ({ ...valid, id: `t${index}`, tone }) as never),
      { ...valid, id: 'general', category: 'General', tone: 3 },
    ])
    const loaded = loadTasks()
    expect(loaded[0]).toEqual({ ...valid, tone: 3 })
    for (const task of loaded.slice(1)) expect(task).not.toHaveProperty('tone')
    expect(loaded).toHaveLength(7)
  })

  it('keeps the task but drops a time it can’t trust, or one without a due day', () => {
    const bad = ['24:00', '9:30', '9:5', '12:60', '1200', '09:30:00', '09:30 ', '  ', '', null, 930, {}]
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      ...bad.map((time, index) => ({ ...valid, id: `t${index}`, time })),
      { ...valid, id: 'undated', due: '', time: '09:30' },
      { ...valid, id: 'bad-day', due: '28 May', time: '09:30' },
      { ...valid, id: 'extra', time: '07:15', extra: 1 },
    ]))
    const loaded = loadTasks()
    expect(loaded.map((task) => task.id)).toEqual([...bad.map((_, index) => `t${index}`), 'undated', 'extra'])
    for (const task of loaded.slice(0, -1)) expect(task).not.toHaveProperty('time')
    expect(loaded.at(-1)).toEqual({ ...valid, id: 'extra', time: '07:15' })
  })

  it('ignores corrupt or non-list data', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(loadTasks()).toEqual([])
    localStorage.setItem(STORAGE_KEY, '{"id":"a"}')
    expect(loadTasks()).toEqual([])
  })

  it('skips malformed entries and keeps the valid ones', () => {
    const entries = [valid, null, { ...valid, id: 1 }, { ...valid, text: ' ' }, { ...valid, due: 'May 28' }]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    expect(loadTasks()).toEqual([valid])
  })

  it('drops repeated ids and unknown fields, and fills a blank category', () => {
    const entries = [valid, { ...valid, text: 'Copy' }, { ...valid, id: 'b', category: ' ', extra: 1 }]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    expect(loadTasks()).toEqual([valid, { ...valid, id: 'b', category: 'General' }])
  })

  it('reports a failed save instead of throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    expect(saveTasks([valid])).toBe(false)
  })

  it('treats unreadable storage as empty', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError')
    })
    expect(loadTasks()).toEqual([])
  })
})

describe('the completion day in device storage', () => {
  it('survives a reload, and drops alone when malformed or on an open task', () => {
    const done = { ...valid, completed: true, completedOn: '2022-05-29' }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      done, { ...done, id: 'b', completedOn: 'yesterday' }, { ...done, id: 'c', completed: false }, { ...done, id: 'd', completedOn: undefined },
    ]))
    const [kept, ...dropped] = loadTasks()
    expect(kept).toEqual(done)
    expect(dropped).toHaveLength(3)
    for (const task of dropped) expect(task).not.toHaveProperty('completedOn')
  })
})
