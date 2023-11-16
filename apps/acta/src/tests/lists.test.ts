import { describe, expect, it } from 'vitest'
import {
  addDays,
  DEFAULT_CATEGORY,
  groupUpcoming,
  inList,
  listOf,
  priorityCounts,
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
const unfiltered = { category: null, priority: null, search: '' }
const view = (list: Parameters<typeof tasksInView>[1]['list'], filters: Partial<Parameters<typeof tasksInView>[1]> = {}) =>
  ids(tasksInView(tasks, { ...unfiltered, ...filters, list }, today))

describe('lists', () => {
  it('puts due today (done or not) and open overdue tasks in Today, overdue first', () => {
    expect(view('today')).toEqual(['overdue', 'due-today', 'done-today'])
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

  it('agrees between the figure and the lists', () => {
    for (const [list, count] of [['today', 3], ['upcoming', 2], ['someday', 1], ['done', 4]] as const) expect(view(list)).toHaveLength(count)
    expect(todayFigure(tasks, today)).toEqual({ done: 1, total: 3 })
  })

  it('has an empty figure with no tasks', () => {
    expect(todayFigure([], today)).toEqual({ done: 0, total: 0 })
  })
})

describe('filters', () => {
  it('narrows a list to one priority, done tasks included', () => {
    expect(view('today', { priority: 'high' })).toEqual(['due-today'])
    expect(view('done', { priority: 'high' })).toEqual(['done-undated'])
    expect(view('someday', { priority: 'low' })).toEqual([])
  })

  it('narrows to a category ignoring case', () => {
    expect(view('today', { category: 'work' })).toEqual(['overdue', 'done-today'])
    expect(view('upcoming', { category: 'Home' })).toEqual(['tomorrow'])
  })

  it('searches the task text alone, trimmed and ignoring case', () => {
    const named = [
      task({ id: 'call', due: today, category: 'Home', priority: 'high' }),
      task({ id: 'letter', due: today, category: 'Calls', priority: 'high' }),
    ].map((each) => ({ ...each, text: each.id === 'call' ? 'Call the bank' : 'Post the letter' }))
    const found = (search: string) => ids(tasksInView(named, { ...unfiltered, list: 'today', search }, today))
    expect(found('  cALL ')).toEqual(['call'])
    expect(found('   ')).toEqual(['call', 'letter'])
    expect(found('home')).toEqual([])
  })

  it('combines category, priority and search', () => {
    expect(view('today', { category: 'home', priority: 'high', search: 'task' })).toEqual(['due-today'])
    expect(view('today', { category: 'work', priority: 'high', search: 'task' })).toEqual([])
  })

  it('counts the priorities in use, highest first, done tasks included', () => {
    expect(priorityCounts(tasks)).toEqual([{ priority: 'high', count: 3 }])
    expect(priorityCounts([task({ id: 'a', priority: 'low' }), task({ id: 'b', priority: 'medium' }), task({ id: 'c' })]))
      .toEqual([{ priority: 'medium', count: 1 }, { priority: 'low', count: 1 }])
    expect(priorityCounts([])).toEqual([])
  })
})

describe('ordering by time', () => {
  // Its own fixture, so the counts above keep their meaning.
  const order = (list: 'today' | 'upcoming' | 'someday' | 'done', timed: Task[]) =>
    ids(tasksInView(timed, { list, ...unfiltered }, today))

  it('lists Today as overdue in list order, then timed by time, then untimed in list order, then done in list order', () => {
    const timed = [
      task({ id: 'plain', due: today }),
      task({ id: 'evening', due: today, time: '23:59' }),
      task({ id: 'overdue-timed', due: '2026-11-28', time: '08:00' }),
      task({ id: 'midnight', due: today, time: '00:00' }),
      task({ id: 'done-nine', due: today, time: '09:00', completed: true }),
      task({ id: 'overdue', due: '2026-11-20' }),
      task({ id: 'nine', due: today, time: '09:00' }),
      task({ id: 'plain-2', due: today }),
    ]
    expect(order('today', timed)).toEqual(['overdue-timed', 'overdue', 'midnight', 'nine', 'evening', 'plain', 'plain-2', 'done-nine'])
  })

  it('orders Upcoming by day, then each day timed by time before untimed', () => {
    const timed = [
      task({ id: 'later-early', due: '2026-12-01', time: '06:00' }),
      task({ id: 'tomorrow-plain', due: '2026-11-30' }),
      task({ id: 'tomorrow-noon', due: '2026-11-30', time: '12:00' }),
      task({ id: 'tomorrow-ten', due: '2026-11-30', time: '10:00' }),
      task({ id: 'tomorrow-plain-2', due: '2026-11-30' }),
    ]
    const upcoming = tasksInView(timed, { list: 'upcoming', ...unfiltered }, today)
    expect(ids(upcoming)).toEqual(['tomorrow-ten', 'tomorrow-noon', 'tomorrow-plain', 'tomorrow-plain-2', 'later-early'])
    expect(groupUpcoming(upcoming, today).map((group) => [group.due, ids(group.tasks)])).toEqual([
      ['2026-11-30', ['tomorrow-ten', 'tomorrow-noon', 'tomorrow-plain', 'tomorrow-plain-2']],
      ['2026-12-01', ['later-early']],
    ])
  })

  it('leaves Someday and Done in list order and the input untouched', () => {
    const timed = [
      task({ id: 'b', due: today, time: '18:00', completed: true }),
      task({ id: 'a', due: today, time: '07:00', completed: true }),
    ]
    expect(order('done', timed)).toEqual(['b', 'a'])
    order('today', timed)
    expect(ids(timed)).toEqual(['b', 'a'])
  })
})

describe('groupUpcoming', () => {
  it('groups the next seven days by day, then the rest as later', () => {
    const upcoming = [
      task({ id: 'a', due: '2026-11-30' }),
      task({ id: 'b', due: '2026-11-30' }),
      task({ id: 'c', due: '2026-12-05' }),
      task({ id: 'd', due: '2026-12-07' }),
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

describe('tasks completed today', () => {
  const done = (id: string, due: string, completedOn: string) => task({ id, due, completed: true, completedOn })
  const ticked = [
    done('overdue', '2026-11-20', today),
    done('later', '2026-12-01', today),
    done('undated', '', today),
    done('yesterday', '2026-11-20', '2026-11-28'),
    // Due today keeps it in Today whenever it was ticked.
    done('early', today, '2026-11-28'),
    task({ id: 'open', completedOn: today }),
  ]

  it('are in Today whatever their due day, and in Done', () => {
    expect(ids(ticked.filter((t) => inList(t, 'today', today)))).toEqual(['overdue', 'later', 'undated', 'early'])
    expect(ids(ticked.filter((t) => inList(t, 'done', today)))).toEqual(['overdue', 'later', 'undated', 'yesterday', 'early'])
    expect(todayFigure(ticked, today)).toEqual({ done: 4, total: 4 })
  })

  it('are in Done only from the next day', () => {
    expect(ids(ticked.filter((t) => inList(t, 'today', addDays(today, 1))))).toEqual([])
  })

  it('take their place by time among the rest, no longer first as overdue ones are', () => {
    const list = [
      { ...done('was-overdue', '2026-11-20', today), time: '15:00' },
      task({ id: 'nine', due: today, time: '09:00' }),
      task({ id: 'still-overdue', due: '2026-11-21' }),
    ]
    expect(ids(tasksInView(list, { ...unfiltered, list: 'today' }, today))).toEqual(['still-overdue', 'nine', 'was-overdue'])
  })
})
