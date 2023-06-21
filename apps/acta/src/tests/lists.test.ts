import { describe, expect, it } from 'vitest'
import {
  addDays,
  DEFAULT_CATEGORY,
  groupUpcoming,
  inList,
  listCounts,
  listOf,
  tasksInView,
  todayFigure,
  type Task,
} from '../domain/tasks'

const today = '2026-11-29'

function task(overrides: Partial<Task>): Task {
  return { id: 'x', text: 'Task', completed: false, category: DEFAULT_CATEGORY, due: '', priority: 'none', ...overrides }
}

// One task in every state the lists tell apart.
const tasks = [
  task({ id: 'due-today', due: today, category: 'Home', priority: 'high' }),
  task({ id: 'done-today', due: today, completed: true, category: 'Work' }),
  task({ id: 'overdue', due: '2026-11-20', category: 'Work' }),
  task({ id: 'done-overdue', due: '2026-11-20', completed: true }),
  task({ id: 'later', due: '2026-12-20', priority: 'high' }),
  task({ id: 'tomorrow', due: '2026-11-30', category: 'home' }),
  task({ id: 'done-later', due: '2026-12-01', completed: true }),
  task({ id: 'undated', category: 'Work' }),
  task({ id: 'done-undated', completed: true, priority: 'high' }),
]
const ids = (list: Task[]) => list.map((t) => t.id)
const view = (list: Parameters<typeof tasksInView>[1]['list'], filter: 'all' | 'open' | 'high' = 'all', category: string | null = null) =>
  ids(tasksInView(tasks, { list, filter, category }, today))

describe('lists', () => {
  it('puts due today (done or not) and open overdue tasks in Today', () => {
    expect(view('today')).toEqual(['due-today', 'done-today', 'overdue'])
  })

  it('puts open tasks due later in Upcoming, ordered by due day', () => {
    expect(view('upcoming')).toEqual(['tomorrow', 'later'])
  })

  it('puts open undated tasks in Someday and every completed task in Done', () => {
    expect(view('someday')).toEqual(['undated'])
    expect(view('done')).toEqual(['done-today', 'done-overdue', 'done-later', 'done-undated'])
  })

  it('leaves no open task out of a list', () => {
    for (const each of tasks.filter((t) => !t.completed)) {
      expect((['today', 'upcoming', 'someday'] as const).filter((list) => inList(each, list, today))).toHaveLength(1)
    }
  })

  it('agrees between the counts, the figure and the lists', () => {
    const counts = listCounts(tasks, today)
    expect(counts).toEqual({ today: 3, upcoming: 2, someday: 1, done: 4 })
    for (const list of ['today', 'upcoming', 'someday', 'done'] as const) expect(view(list)).toHaveLength(counts[list])
    expect(todayFigure(tasks, today)).toEqual({ done: 1, total: counts.today })
  })

  it('has an empty figure with no tasks', () => {
    expect(todayFigure([], today)).toEqual({ done: 0, total: 0 })
  })
})

describe('chips and categories', () => {
  it('narrows a list to open or high-priority tasks', () => {
    expect(view('today', 'open')).toEqual(['due-today', 'overdue'])
    expect(view('today', 'high')).toEqual(['due-today'])
    expect(view('done', 'open')).toEqual([])
    expect(view('done', 'high')).toEqual(['done-undated'])
  })

  it('narrows to a category ignoring case', () => {
    expect(view('today', 'all', 'work')).toEqual(['done-today', 'overdue'])
    expect(view('upcoming', 'all', 'Home')).toEqual(['tomorrow'])
  })
})

describe('groupUpcoming', () => {
  it('groups the next six days by day, then the rest as later', () => {
    const upcoming = [
      task({ id: 'a', due: '2026-11-30' }),
      task({ id: 'b', due: '2026-11-30' }),
      task({ id: 'c', due: '2026-12-05' }),
      task({ id: 'd', due: '2026-12-06' }),
      task({ id: 'e', due: '2027-01-02' }),
    ]
    expect(groupUpcoming(upcoming, today).map((group) => [group.due, ids(group.tasks)])).toEqual([
      ['2026-11-30', ['a', 'b']],
      ['2026-12-05', ['c']],
      ['later', ['d', 'e']],
    ])
  })
})

describe('addDays and listOf', () => {
  it('counts calendar days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('names the list a new task lands in', () => {
    expect(listOf(task({ due: today }), today)).toBe('today')
    expect(listOf(task({ due: '2026-12-01' }), today)).toBe('upcoming')
    expect(listOf(task({}), today)).toBe('someday')
  })
})
