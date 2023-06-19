import { currentLocale } from '@essentia/ui'
// The task model and the pure rules around it. Dates are ISO calendar days
// ('YYYY-MM-DD'), so comparing them as strings orders them correctly.

export interface Task {
  id: string
  text: string
  completed: boolean
  category: string
  /** ISO day ('YYYY-MM-DD'), or '' when the task has no due date. */
  due: string
  priority: Priority
}

/** How much a task matters, lowest first; 'none' is the default and shows no label. */
export const PRIORITIES = ['none', 'low', 'medium', 'high'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABELS: Record<Priority, string> = {
  none: 'None', low: 'Low', medium: 'Medium', high: 'High',
}

export const isPriority = (value: unknown): value is Priority => PRIORITIES.includes(value as Priority)

export type StatusFilter = 'all' | 'active' | 'done'

export const STATUS_LABELS: Record<StatusFilter, string> = { all: 'All', active: 'Active', done: 'Done' }

export interface TaskDraft {
  text: string
  category: string
  due: string
  priority: Priority
}

export const DEFAULT_CATEGORY = 'General'

/** The longest text and category an account accepts (supabase/migration.sql), counted as the inputs count. */
export const LIMITS = { text: 500, category: 100 }

/** A category name as stored: trimmed, inner runs of spaces as one, any spelling of General as General. */
export function normalizeCategory(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ')
  return !clean || categoryKey(clean) === categoryKey(DEFAULT_CATEGORY) ? DEFAULT_CATEGORY : clean
}

/** What two names compare on: 'Work', ' work ' and 'WORK' are one category. */
export const categoryKey = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase()

export const sameCategory = (a: string, b: string): boolean => categoryKey(a) === categoryKey(b)

export const isDefaultCategory = (name: string): boolean => sameCategory(name, DEFAULT_CATEGORY)

/** A typed name as it will be saved: an existing category's spelling when one matches ignoring case. */
export function resolveCategory(name: string, existing: string[]): string {
  const clean = normalizeCategory(name)
  return existing.find((category) => sameCategory(category, clean)) ?? clean
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDay(value: string): boolean {
  if (!ISO_DAY.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/**
 * A random id. `crypto.randomUUID` exists only in secure contexts (https or
 * localhost), so plain-http LAN testing falls back to `getRandomValues`, still
 * shaped as a version 4 uuid so the account accepts it.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * A new open task; a due that is not an ISO day leaves it undated, an unknown
 * priority leaves it at none, and a blank category files it under General.
 */
export function createTask(text: string, id: string = newId(), due = '', priority = 'none', category = ''): Task {
  return {
    id,
    text: text.trim(),
    completed: false,
    category: normalizeCategory(category),
    due: isIsoDay(due) ? due : '',
    priority: isPriority(priority) ? priority : 'none',
  }
}

/** Applies an edit; returns null when the draft has no text to save. */
export function applyDraft(task: Task, draft: TaskDraft): Task | null {
  const text = draft.text.trim()
  if (!text) return null
  return {
    ...task,
    text,
    category: normalizeCategory(draft.category),
    due: isIsoDay(draft.due) ? draft.due : '',
    priority: isPriority(draft.priority) ? draft.priority : 'none',
  }
}

export function filterTasks(tasks: Task[], status: StatusFilter, category: string | null): Task[] {
  return tasks.filter((task) => {
    const matchesStatus = status === 'all' || (status === 'done') === task.completed
    return matchesStatus && (category === null || sameCategory(task.category, category))
  })
}

/** The sidebar's lists, all read from the due day and the done state; nothing is stored. */
export const TASK_LISTS = ['today', 'upcoming', 'someday', 'done'] as const
export type TaskList = (typeof TASK_LISTS)[number]

export const LIST_LABELS: Record<TaskList, string> = {
  today: 'Today', upcoming: 'Upcoming', someday: 'Someday', done: 'Done',
}

/**
 * Today holds every task due today, done or not, and open overdue ones; Upcoming
 * open tasks due later; Someday open undated ones; Done every completed task. A task
 * done today is in both Today and Done, so Today's figure can count it.
 */
export function inList(task: Task, list: TaskList, today: string): boolean {
  switch (list) {
    case 'today':
      return task.due !== '' && (task.due === today || (!task.completed && task.due < today))
    case 'upcoming':
      return !task.completed && task.due > today
    case 'someday':
      return !task.completed && task.due === ''
    case 'done':
      return task.completed
  }
}

/** Chips over the list: every task, open ones, or open and done high-priority ones. */
export const TASK_FILTERS = ['all', 'open', 'high'] as const
export type TaskFilter = (typeof TASK_FILTERS)[number]

export const FILTER_LABELS: Record<TaskFilter, string> = { all: 'All', open: 'Open', high: 'High priority' }

export interface TaskView {
  list: TaskList
  filter: TaskFilter
  category: string | null
}

/** The tasks a view shows, in list order; Upcoming is ordered by due day, ties kept in list order. */
export function tasksInView(tasks: Task[], view: TaskView, today: string): Task[] {
  const shown = tasks.filter(
    (task) =>
      inList(task, view.list, today) &&
      (view.filter === 'all' || (view.filter === 'open' ? !task.completed : task.priority === 'high')) &&
      (view.category === null || sameCategory(task.category, view.category)),
  )
  return view.list === 'upcoming' ? shown.sort((a, b) => a.due.localeCompare(b.due)) : shown
}

/** How many tasks each list holds, before chips or a category narrow it. */
export function listCounts(tasks: Task[], today: string): Record<TaskList, number> {
  const count = (list: TaskList) => tasks.filter((task) => inList(task, list, today)).length
  return { today: count('today'), upcoming: count('upcoming'), someday: count('someday'), done: count('done') }
}

/** Today's figure: how many of the Today list are done. */
export function todayFigure(tasks: Task[], today: string): { done: number; total: number } {
  const list = tasks.filter((task) => inList(task, 'today', today))
  return { done: list.filter((task) => task.completed).length, total: list.length }
}

/** An ISO day `days` after `day`, counted on the calendar. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * Upcoming tasks under day headings: one group per due day in the next six days,
 * then one 'later' group. Expects tasks already ordered by due day.
 */
export function groupUpcoming(tasks: Task[], today: string): { due: string | 'later'; tasks: Task[] }[] {
  const lastDay = addDays(today, 6)
  const groups: { due: string | 'later'; tasks: Task[] }[] = []
  for (const task of tasks) {
    const due = task.due <= lastDay ? task.due : 'later'
    const group = groups.at(-1)
    if (group?.due === due) group.tasks.push(task)
    else groups.push({ due, tasks: [task] })
  }
  return groups
}

/** The list a task lands in, for telling the user where a new task went. */
export function listOf(task: Task, today: string): TaskList {
  return TASK_LISTS.find((list) => list !== 'done' && inList(task, list, today)) ?? 'done'
}

/** Each category once, ignoring case and spacing, spelled as its first task in the list has it; sorted. */
export function categoriesOf(tasks: Task[]): string[] {
  const byKey = new Map<string, string>()
  for (const task of tasks) {
    const key = categoryKey(task.category)
    if (!byKey.has(key)) byKey.set(key, isDefaultCategory(task.category) ? DEFAULT_CATEGORY : task.category)
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b))
}

/** How many tasks each category holds, by the spelling `categoriesOf` gives. */
export function categoryCounts(tasks: Task[]): { name: string; count: number }[] {
  return categoriesOf(tasks).map((name) => ({ name, count: tasks.filter((task) => sameCategory(task.category, name)).length }))
}

/** The tasks filed under `from`, now under `to`; unaffected tasks are left out. */
export function moveCategory(tasks: Task[], from: string, to: string): Task[] {
  const category = normalizeCategory(to)
  return tasks.flatMap((task) => (sameCategory(task.category, from) && task.category !== category ? [{ ...task, category }] : []))
}

export type RenameCheck = { name: string; merge: string | null } | { error: string }

/**
 * Reads a new name for `from`: blank or unchanged is refused, General cannot be
 * renamed, and a name matching another category ignoring case merges into it.
 */
export function checkRename(from: string, input: string, categories: string[]): RenameCheck {
  if (isDefaultCategory(from)) return { error: 'General cannot be renamed.' }
  if (!input.trim()) return { error: 'Name the category.' }
  const name = normalizeCategory(input)
  if (name === from) return { error: 'That is already its name.' }
  const target = categories.find((category) => !sameCategory(category, from) && sameCategory(category, name))
  return target === undefined ? { name, merge: null } : { name: target, merge: target }
}

/** Share of tasks completed, as a whole percentage. */
export function progressOf(tasks: Task[]): number {
  if (!tasks.length) return 0
  return Math.round((tasks.filter((task) => task.completed).length / tasks.length) * 100)
}

/** Today as an ISO day in the user's own time zone. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function isOverdue(task: Task, today: string): boolean {
  return !task.completed && task.due !== '' && task.due < today
}

/** 'May 28' for an ISO day; the date is read as a calendar day, not a moment. */
export function formatDue(due: string): string {
  return new Date(`${due}T00:00:00Z`).toLocaleDateString(currentLocale(), {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
