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
