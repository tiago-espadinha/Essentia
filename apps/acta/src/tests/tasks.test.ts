import { categoryTone } from '@essentia/ui'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyDraft,
  categoriesOf,
  categoryCounts,
  categoryTones,
  chosenTone,
  checkRename,
  createTask,
  DEFAULT_CATEGORY,
  fileTone,
  formatDue,
  isIsoDay,
  isOverdue,
  isTime,
  moveCategory,
  newId,
  normalizeCategory,
  recolorCategory,
  resolveCategory,
  stepProgress,
  tasksInView,
  todayIso,
  withTone,
  type Task,
} from '../domain/tasks'

function task(overrides: Partial<Task>): Task {
  return { id: 'x', text: 'Task', completed: false, category: DEFAULT_CATEGORY, due: '', priority: 'none', ...overrides }
}

describe('createTask', () => {
  it('trims the text and starts open, in the default category, with no due date or priority', () => {
    expect(createTask('  Write tests  ', 'a')).toEqual({
      id: 'a',
      text: 'Write tests',
      completed: false,
      category: DEFAULT_CATEGORY,
      due: '',
      priority: 'none',
    })
  })

  it('keeps a known priority and drops anything else', () => {
    expect(createTask('Pay rent', 'a', '', 'high').priority).toBe('high')
    expect(createTask('Pay rent', 'a', '', 'urgent').priority).toBe('none')
  })

  it('keeps an ISO due day and drops anything else', () => {
    expect(createTask('Pay rent', 'a', '2023-06-01').due).toBe('2023-06-01')
    expect(createTask('Pay rent', 'a', '2023-02-30').due).toBe('')
    expect(createTask('Pay rent', 'a', '01/06/2023').due).toBe('')
  })

  it('gives each task its own id', () => {
    expect(createTask('One').id).not.toBe(createTask('Two').id)
  })
})

describe('due times', () => {
  const bad = ['24:00', '9:30', '9:5', '12:60', '1200', '09:30:00', '09:30 ', '  ', '', null, 930, {}]

  it('accepts only HH:MM on a 24-hour clock', () => {
    for (const good of ['00:00', '09:05', '23:59']) expect(isTime(good)).toBe(true)
    for (const each of bad) expect(isTime(each)).toBe(false)
  })

  it('keeps a valid time on a dated task, and leaves the key out otherwise', () => {
    expect(createTask('Call', 'a', '2022-05-28', 'none', '', undefined, '09:30')).toMatchObject({ due: '2022-05-28', time: '09:30' })
    expect(createTask('Call', 'a', '', 'none', '', undefined, '09:30')).not.toHaveProperty('time')
    expect(createTask('Call', 'a', '28 May', 'none', '', undefined, '09:30')).not.toHaveProperty('time')
    for (const each of bad) expect(createTask('Call', 'a', '2022-05-28', 'none', '', undefined, each as string)).not.toHaveProperty('time')
    expect(createTask('Call', 'a', '2022-05-28')).not.toHaveProperty('time')
  })

  it('sets, changes and clears a time in a draft, and keeps it when the draft leaves it out', () => {
    const dated = task({ id: 'a', due: '2022-05-28' })
    const draft = { text: 'Task', category: '', due: '2022-05-28', priority: 'none' as const }
    const timed = applyDraft(dated, { ...draft, time: '09:30' })!
    expect(timed.time).toBe('09:30')
    expect(applyDraft(timed, { ...draft, time: '18:00' })?.time).toBe('18:00')
    expect(applyDraft(timed, { ...draft, text: 'Renamed' })?.time).toBe('09:30')
    expect(applyDraft(timed, { ...draft, time: '' })).not.toHaveProperty('time')
  })

  it('drops the time when the day is cleared or invalid, even if the draft still has one', () => {
    const timed = task({ id: 'a', due: '2022-05-28', time: '09:30' })
    expect(applyDraft(timed, { text: 'Task', category: '', due: '', priority: 'none' })).not.toHaveProperty('time')
    expect(applyDraft(timed, { text: 'Task', category: '', due: '', priority: 'none', time: '09:30' })).not.toHaveProperty('time')
    expect(applyDraft(timed, { text: 'Task', category: '', due: '28 May', priority: 'none', time: '09:30' })).not.toHaveProperty('time')
  })

  it('goes overdue by the day alone: not later the same day, but the next day', () => {
    const early = task({ due: '2022-05-10', time: '00:01' })
    expect(isOverdue(early, '2022-05-10')).toBe(false)
    expect(isOverdue(task({ due: '2022-05-09', time: '23:59' }), '2022-05-10')).toBe(true)
    expect(isOverdue(early, '2022-05-11')).toBe(true)
  })
})

describe('newId', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('still makes unique uuids outside a secure context, where randomUUID is missing', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    const ids = new Set(Array.from({ length: 100 }, newId))
    expect(ids.size).toBe(100)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('applyDraft', () => {
  const original = task({ id: 'a', completed: true })

  it('saves trimmed text, category and due date, keeping id and completion', () => {
    expect(applyDraft(original, { text: ' New ', category: ' Design ', due: '2022-05-28', priority: 'medium' })).toEqual({
      id: 'a',
      text: 'New',
      completed: true,
      category: 'Design',
      due: '2022-05-28',
      priority: 'medium',
    })
  })

  it('refuses a draft with no text', () => {
    expect(applyDraft(original, { text: '   ', category: 'Design', due: '', priority: 'none' })).toBeNull()
  })

  it('clears a priority back to none', () => {
    const ranked = task({ priority: 'high' })
    expect(applyDraft(ranked, { text: 'Task', category: 'General', due: '', priority: 'none' })?.priority).toBe('none')
  })

  it('falls back to the default category, and drops an invalid date and an unknown priority', () => {
    expect(applyDraft(original, { text: 'New', category: ' ', due: '28 May', priority: 'urgent' as Task['priority'] })).toMatchObject({
      category: DEFAULT_CATEGORY,
      due: '',
      priority: 'none',
    })
  })

  it('saves edited steps trimmed and in order, dropping blank ones, and keeps them when the draft leaves them out', () => {
    const steps = [{ id: 's1', text: ' Draft ', done: true }, { id: 's2', text: '  ', done: false }, { id: 's3', text: 'Send', done: false }]
    const saved = applyDraft(original, { text: 'New', category: '', due: '', priority: 'none', steps })
    expect(saved?.steps).toEqual([{ id: 's1', text: 'Draft', done: true }, { id: 's3', text: 'Send', done: false }])
    expect(applyDraft(saved!, { text: 'Renamed', category: '', due: '', priority: 'none' })?.steps).toEqual(saved?.steps)
  })

  it('leaves the steps key out once every step is removed or blank', () => {
    const stepped = task({ steps: [{ id: 's1', text: 'Draft', done: false }] })
    expect(applyDraft(stepped, { text: 'Task', category: '', due: '', priority: 'none', steps: [] })).not.toHaveProperty('steps')
    expect(applyDraft(stepped, { text: 'Task', category: '', due: '', priority: 'none', steps: [{ id: 's1', text: ' ', done: false }] }))
      .not.toHaveProperty('steps')
  })
})

describe('stepProgress', () => {
  it('counts done steps out of all, and gives nothing for a task without steps', () => {
    const steps = [{ id: 'a', text: 'A', done: true }, { id: 'b', text: 'B', done: false }, { id: 'c', text: 'C', done: true }]
    expect(stepProgress(task({ steps }))).toEqual({ done: 2, total: 3 })
    expect(stepProgress(task({}))).toBeNull()
  })
})

describe('categoriesOf', () => {
  it('lists each category once, sorted', () => {
    const tasks = [task({ category: 'Work' }), task({ category: 'Home' }), task({ category: 'Work' })]
    expect(categoriesOf(tasks)).toEqual(['Home', 'Work'])
  })
})

describe('dates', () => {
  it('accepts only real ISO days', () => {
    expect(isIsoDay('2022-05-28')).toBe(true)
    expect(isIsoDay('2022-02-30')).toBe(false)
    expect(isIsoDay('28 May')).toBe(false)
    expect(isIsoDay('')).toBe(false)
  })

  it('reads today in local time', () => {
    expect(todayIso(new Date(2022, 4, 3, 23, 30))).toBe('2022-05-03')
  })

  it('marks only open tasks with a past due date as overdue', () => {
    const today = '2022-05-10'
    expect(isOverdue(task({ due: '2022-05-09' }), today)).toBe(true)
    expect(isOverdue(task({ due: '2022-05-10' }), today)).toBe(false)
    expect(isOverdue(task({ due: '2022-05-09', completed: true }), today)).toBe(false)
    expect(isOverdue(task({ due: '' }), today)).toBe(false)
  })

  it('formats a due date as a calendar day', () => {
    expect(formatDue('2022-05-28')).toBe('28 May')
    expect(formatDue('2023-01-01')).toBe('1 Jan')
  })
})

describe('category names', () => {
  it('trims, collapses inner spaces and files a blank or any spelling of General under General', () => {
    expect(normalizeCategory('  Deep \t  work ')).toBe('Deep work')
    expect(normalizeCategory('   ')).toBe(DEFAULT_CATEGORY)
    expect(normalizeCategory(' gEnErAl ')).toBe(DEFAULT_CATEGORY)
  })

  it('reuses a category in use when the typed name matches it ignoring case and spacing', () => {
    expect(resolveCategory(' work ', ['Home', 'Work'])).toBe('Work')
    expect(resolveCategory('saúde', ['Saúde'])).toBe('Saúde')
    expect(resolveCategory('ÉTÉ', ['été'])).toBe('été')
    expect(resolveCategory('Garden', ['Home'])).toBe('Garden')
  })

  it('files a new task under the category given, normalised', () => {
    expect(createTask('Plan', 'a', '', 'none', '  Deep   work ').category).toBe('Deep work')
    expect(createTask('Plan', 'a', '', 'none', ' ').category).toBe(DEFAULT_CATEGORY)
  })

  it('lists stored spellings that differ only in case or spacing as one, spelled by the first task', () => {
    const tasks = [task({ category: 'work' }), task({ category: 'Work' }), task({ category: 'WORK  ' }), task({ category: 'general' })]
    expect(categoriesOf(tasks)).toEqual([DEFAULT_CATEGORY, 'work'])
    expect(categoryCounts(tasks)).toEqual([{ name: DEFAULT_CATEGORY, count: 1 }, { name: 'work', count: 3 }])
  })

  it('filters on a category ignoring case', () => {
    const tasks = [task({ id: '1', category: 'Work' }), task({ id: '2', category: 'WORK' }), task({ id: '3', category: 'Home' })]
    expect(tasksInView(tasks, { list: 'someday', category: 'work', priority: null, search: '' }, '2026-11-29').map((t) => t.id)).toEqual(['1', '2'])
  })
})

describe('moveCategory', () => {
  const tasks = [
    task({ id: '1', category: 'work' }),
    task({ id: '2', category: 'Work', completed: true, priority: 'high' }),
    task({ id: '3', category: 'Home' }),
  ]

  it('returns only the moved tasks, each otherwise unchanged', () => {
    expect(moveCategory(tasks, 'Work', 'Office')).toEqual([
      { ...tasks[0], category: 'Office' },
      { ...tasks[1], category: 'Office' },
    ])
  })

  it('unifies the spelling on a case-only rename, skipping tasks already spelled so', () => {
    expect(moveCategory(tasks, 'work', 'Work').map((t) => t.id)).toEqual(['1'])
  })

  it('moves to General when a category is removed', () => {
    expect(moveCategory(tasks, 'Home', DEFAULT_CATEGORY)).toEqual([{ ...tasks[2], category: DEFAULT_CATEGORY }])
  })

  it('keeps the colour on a rename, takes the other category’s on a merge, and drops it for General', () => {
    const coloured = [task({ id: '1', category: 'Work', tone: 2 }), task({ id: '2', category: 'Home', tone: 5 }), task({ id: '3', category: 'Errands' })]
    expect(moveCategory(coloured, 'Work', 'Office')).toEqual([{ ...coloured[0], category: 'Office' }])
    expect(moveCategory(coloured, 'Work', 'Home')).toEqual([{ ...coloured[0], category: 'Home', tone: 5 }])
    // Merged into a category on Auto, the tasks go to Auto too.
    expect(moveCategory(coloured, 'Work', 'Errands')).toEqual([{ id: '1', text: 'Task', completed: false, category: 'Errands', due: '', priority: 'none' }])
    expect(moveCategory(coloured, 'Home', DEFAULT_CATEGORY)[0]).not.toHaveProperty('tone')
    // A case-only rename keeps the colour and moves nothing already spelled so.
    expect(moveCategory(coloured, 'work', 'Work')).toEqual([])
  })
})

describe('category colours', () => {
  it('keeps a tone of 1 to 6 on a named category, and drops anything else or any tone on General', () => {
    expect(withTone(task({ category: 'Work' }), 3)).toMatchObject({ tone: 3 })
    for (const bad of [0, 7, 1.5, '2', null, undefined, NaN]) expect(withTone(task({ category: 'Work' }), bad)).not.toHaveProperty('tone')
    expect(withTone(task({ category: ' general ' }), 3)).not.toHaveProperty('tone')
    expect(withTone(task({ category: 'Work', tone: 4 }), null)).not.toHaveProperty('tone')
  })

  it('reads a category’s chosen colour from the first of its tasks that has one', () => {
    const tasks = [task({ id: '1', category: 'Work' }), task({ id: '2', category: 'work', tone: 4 }), task({ id: '3', category: 'Work', tone: 1 })]
    expect(chosenTone(tasks, 'WORK')).toBe(4)
    expect(chosenTone(tasks, 'Home')).toBeUndefined()
  })

  it('files a task into its category’s colour, or Auto', () => {
    const others = [task({ id: '1', category: 'Work', tone: 6 })]
    expect(fileTone(task({ id: '2', category: 'Work' }), others).tone).toBe(6)
    expect(fileTone(task({ id: '2', category: 'Home', tone: 6 }), others)).not.toHaveProperty('tone')
  })

  it('recolours every task of a category and only those, and Auto clears the key', () => {
    const tasks = [task({ id: '1', category: 'Work' }), task({ id: '2', category: 'Work', tone: 2 }), task({ id: '3', category: 'Home' })]
    expect(recolorCategory(tasks, 'work', 2).map((t) => [t.id, t.tone])).toEqual([['1', 2]])
    const cleared = recolorCategory(tasks, 'Work', null)
    expect(cleared.map((t) => t.id)).toEqual(['2'])
    expect(cleared[0]).not.toHaveProperty('tone')
    expect(recolorCategory(tasks, DEFAULT_CATEGORY, 3)).toEqual([])
  })

  it('gives chosen colours first, the name colour otherwise, and General the neutral ring', () => {
    const tasks = [task({ id: '2', category: 'Home' }), task({ id: '1', category: 'Work', tone: categoryTone('Home') })]
    const tone = categoryTones(tasks)
    expect(tone('work')).toBe(categoryTone('Home'))
    // Home's own hue is taken by Work's choice, so it moves to another.
    expect(tone('Home')).not.toBe(categoryTone('Home'))
    expect(tone(DEFAULT_CATEGORY)).toBe(0)
    expect(categoryTones([task({ category: 'Errands' })])('Errands')).toBe(categoryTone('Errands'))
  })

  it('claims automatic hues from the oldest task, so a new task never recolours another category', () => {
    const older = [task({ id: '1', category: 'Fitness' }), task({ id: '2', category: 'Health' })]
    const before = categoryTones(older)
    const after = categoryTones([task({ id: '3', category: 'Social' }), ...older])
    expect(['Fitness', 'Health'].map(after)).toEqual(['Fitness', 'Health'].map(before))
  })
})

describe('checkRename', () => {
  const categories = ['General', 'Home', 'Work']

  it('refuses a blank or unchanged name, and General itself', () => {
    expect(checkRename('Work', '  ', categories)).toEqual({ error: 'Name the category.' })
    expect(checkRename('Work', ' Work ', categories)).toEqual({ error: 'That is already its name.' })
    expect(checkRename('General', 'Misc', categories)).toEqual({ error: 'General cannot be renamed.' })
  })

  it('renames, allowing a change of case alone', () => {
    expect(checkRename('Work', 'Office  hours', categories)).toEqual({ name: 'Office hours', merge: null })
    expect(checkRename('Work', 'WORK', categories)).toEqual({ name: 'WORK', merge: null })
  })

  it('merges into another category matching ignoring case, keeping its spelling', () => {
    expect(checkRename('Work', 'home', categories)).toEqual({ name: 'Home', merge: 'Home' })
    expect(checkRename('Work', 'general', categories)).toEqual({ name: 'General', merge: 'General' })
  })
})
