import { claimTones, currentLocale, isTone, toneKey } from '@essentia/ui'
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
  /** The task's steps in order; the key is absent, never an empty list, when it has none. */
  steps?: Step[]
  /** The time of day it is due, 'HH:MM' on a 24-hour clock; only with a due day, the key absent when none. */
  time?: string
  /**
   * The colour chosen for the task's category in Manage, 1 to 6 (a `--color-category-*`
   * token); every task in the category carries it, never under General, the key absent for Auto.
   */
  tone?: number
  /** The ISO day it was ticked; only on a completed task, the key absent when open or ticked before days were kept. */
  completedOn?: string
}

/** One part of a task, ticked off on its own. */
export interface Step {
  id: string
  text: string
  done: boolean
}

/** How much a task matters, lowest first; 'none' is the default and shows no label. */
export const PRIORITIES = ['none', 'low', 'medium', 'high'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABELS: Record<Priority, string> = {
  none: 'None', low: 'Low', medium: 'Medium', high: 'High',
}

/** A level named in full, on a row and in the title note. */
export const PRIORITY_NAMES: Record<Exclude<Priority, 'none'>, string> = {
  low: 'Low priority', medium: 'Medium priority', high: 'High priority',
}

export const isPriority = (value: unknown): value is Priority => PRIORITIES.includes(value as Priority)

export interface TaskDraft {
  text: string
  category: string
  due: string
  priority: Priority
  /** The steps as edited; left out, the task keeps the ones it has. */
  steps?: Step[]
  /** The time as edited, '' for none; left out, the task keeps the one it has. */
  time?: string
}

export const DEFAULT_CATEGORY = 'General'

/**
 * The longest text and category an account accepts (supabase/migration.sql), and
 * the most steps, longest step and longest step id (supabase/steps.sql), counted
 * as the inputs count.
 */
export const LIMITS = { text: 500, category: 100, steps: 50, step: 200, stepId: 36 }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A step as acta_write_task accepts it (supabase/steps.sql): id, text and done, nothing else. */
export function isStep(value: unknown): value is Step {
  if (!isRecord(value) || Object.keys(value).length !== 3) return false
  const { id, text, done } = value
  return typeof id === 'string' && id.length > 0 && id.length <= LIMITS.stepId &&
    // The whole text is counted, as for a task's: the server trims only spaces.
    typeof text === 'string' && text.trim().length > 0 && text.length <= LIMITS.step &&
    typeof done === 'boolean'
}

/** A task's stored steps: one up to the limit, each valid, no id twice. */
export function isStepList(value: unknown): value is Step[] {
  return Array.isArray(value) && value.length > 0 && value.length <= LIMITS.steps && value.every(isStep) &&
    new Set(value.map((step: Step) => step.id)).size === value.length
}

/**
 * Steps as they are kept: text trimmed, blank, malformed and repeated ones dropped,
 * at most the limit; undefined when none are left, so a task without steps has no key.
 */
export function cleanSteps(value: unknown): Step[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = new Set<string>()
  const steps = value.flatMap((entry: unknown) => {
    if (!isRecord(entry) || typeof entry.text !== 'string') return []
    const step = { id: entry.id, text: entry.text.trim(), done: entry.done }
    if (!isStep(step) || seen.has(step.id)) return []
    seen.add(step.id)
    return [step]
  })
  return steps.length > 0 ? steps.slice(0, LIMITS.steps) : undefined
}

/** The task with these steps, cleaned, or without the key when none are left. */
export function withSteps(task: Task, steps: unknown): Task {
  const next: Task = { ...task, steps: cleanSteps(steps) }
  if (!next.steps) delete next.steps
  return next
}

/** The steps with a new open one at the end; blank text, or a full list, adds nothing. */
export function appendStep(steps: Step[], text: string, id: string = newId()): Step[] {
  const clean = text.trim()
  return clean && steps.length < LIMITS.steps ? [...steps, { id, text: clean, done: false }] : steps
}

/** How many of a task's steps are done, or null when it has none. */
export function stepProgress(task: Task): { done: number; total: number } | null {
  if (!task.steps?.length) return null
  return { done: task.steps.filter((step) => step.done).length, total: task.steps.length }
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** A time of day as acta_write_task accepts it (supabase/time.sql): 'HH:MM', 00:00 to 23:59. */
export const isTime = (value: unknown): value is string => typeof value === 'string' && TIME.test(value)

/** The task with this time, or without the key when it has no time or no due day to hang it on. */
export function withTime(task: Task, time: unknown): Task {
  const next: Task = { ...task, time: task.due !== '' && isTime(time) ? time : undefined }
  if (!next.time) delete next.time
  return next
}

/** The task with this completion day, or without the key when it is open or the day isn't one. */
export function withCompletedOn(task: Task, day: unknown): Task {
  const next: Task = { ...task, completedOn: task.completed && typeof day === 'string' && isIsoDay(day) ? day : undefined }
  if (!next.completedOn) delete next.completedOn
  return next
}

/** Ticks an open task as completed on `today`; unticks a completed one and forgets its day. */
export const toggleDone = (task: Task, today: string): Task =>
  withCompletedOn({ ...task, completed: !task.completed }, today)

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
export function createTask(
  text: string, id: string = newId(), due = '', priority = 'none', category = '', steps?: Step[], time = '',
): Task {
  return withTime(withSteps({
    id,
    text: text.trim(),
    completed: false,
    category: normalizeCategory(category),
    due: isIsoDay(due) ? due : '',
    priority: isPriority(priority) ? priority : 'none',
  }, steps), time)
}

/** Applies an edit; returns null when the draft has no text to save. */
export function applyDraft(task: Task, draft: TaskDraft): Task | null {
  const text = draft.text.trim()
  if (!text) return null
  const edited: Task = {
    ...task,
    text,
    category: normalizeCategory(draft.category),
    due: isIsoDay(draft.due) ? draft.due : '',
    priority: isPriority(draft.priority) ? draft.priority : 'none',
  }
  const stepped = draft.steps === undefined ? edited : withSteps(edited, draft.steps)
  // Kept or replaced, a time goes when the day does.
  return withTime(stepped, draft.time === undefined ? task.time : draft.time)
}

/** The sidebar's lists, all read from the due day and the done state; nothing is stored. */
export const TASK_LISTS = ['today', 'upcoming', 'someday', 'done'] as const
export type TaskList = (typeof TASK_LISTS)[number]

export const LIST_LABELS: Record<TaskList, string> = {
  today: 'Today', upcoming: 'Upcoming', someday: 'Someday', done: 'Done',
}

/** A short line beside each list in the phone view menu. */
export const LIST_HINTS: Record<TaskList, string> = {
  today: 'What is due today', upcoming: 'The week ahead', someday: 'No day yet', done: 'What you finished',
}

/**
 * Today holds every task due today, done or not, open overdue ones and whatever was
 * completed today, whenever it was due; Upcoming open tasks due later; Someday open
 * undated ones; Done every completed task. A task done today is in both Today and
 * Done, so Today's figure can count it.
 */
export function inList(task: Task, list: TaskList, today: string): boolean {
  switch (list) {
    case 'today':
      return (task.completed && task.completedOn === today) ||
        (task.due !== '' && (task.due === today || (!task.completed && task.due < today)))
    case 'upcoming':
      return !task.completed && task.due > today
    case 'someday':
      return !task.completed && task.due === ''
    case 'done':
      return task.completed
  }
}

/** A list, narrowed by any of a category, a priority and words from the task text. */
export interface TaskView {
  list: TaskList
  category: string | null
  priority: Priority | null
  /** Matched against the task text alone, trimmed and ignoring case; blank matches everything. */
  search: string
}

/** Timed tasks before untimed ones, the timed by time; equal ones keep their order. */
const byTime = (a: Task, b: Task): number =>
  a.time && b.time ? a.time.localeCompare(b.time) : Number(!a.time) - Number(!b.time)

/** Today's groups, in the order the list shows them. */
export const TODAY_GROUPS = ['overdue', 'todo', 'done'] as const
export type TodayGroup = (typeof TODAY_GROUPS)[number]

export const todayGroup = (task: Task, today: string): TodayGroup =>
  task.completed ? 'done' : isOverdue(task, today) ? 'overdue' : 'todo'

/**
 * The tasks a view shows. Today goes group by group, To do with its timed tasks
 * first, by time; Upcoming is ordered by due day and, within a day, the same
 * way. Ties keep list order.
 */
export function tasksInView(tasks: Task[], view: TaskView, today: string): Task[] {
  const term = view.search.trim().toLowerCase()
  const shown = tasks.filter(
    (task) =>
      inList(task, view.list, today) &&
      (view.category === null || sameCategory(task.category, view.category)) &&
      (view.priority === null || task.priority === view.priority) &&
      task.text.toLowerCase().includes(term),
  )
  switch (view.list) {
    case 'today': {
      const rank = (task: Task) => TODAY_GROUPS.indexOf(todayGroup(task, today))
      return shown.sort((a, b) => rank(a) - rank(b) || (todayGroup(a, today) === 'todo' ? byTime(a, b) : 0))
    }
    case 'upcoming':
      return shown.sort((a, b) => a.due.localeCompare(b.due) || byTime(a, b))
    default:
      return shown
  }
}

/** Today's figure: how many of the Today list are done. */
export function todayFigure(tasks: Task[], today: string): { done: number; total: number } {
  const list = tasks.filter((task) => inList(task, 'today', today))
  return { done: list.filter((task) => task.completed).length, total: list.length }
}

/** How many open tasks are due on each of the seven days after `today`. */
export function nextSevenDays(tasks: Task[], today: string): { due: string; count: number }[] {
  return Array.from({ length: 7 }, (_, index) => {
    const due = addDays(today, index + 1)
    return { due, count: tasks.filter((task) => !task.completed && task.due === due).length }
  })
}

/** An ISO day `days` after `day`, counted on the calendar. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * The third day the task form offers after today and tomorrow: the coming Friday
 * from Sunday to Wednesday, else the coming Monday, so it is never either of them.
 */
export function comingWeekday(today: string): string {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, (weekday <= 3 ? 5 : 8) - weekday)
}

/**
 * The Monday of the week Upcoming opens on, the one holding tomorrow: this week's,
 * or on a Sunday the next.
 */
export function openingMonday(today: string): string {
  const tomorrow = addDays(today, 1)
  return addDays(tomorrow, -((new Date(`${tomorrow}T00:00:00Z`).getUTCDay() + 6) % 7))
}

/**
 * Upcoming as the week from `monday`: each of its days after `today` with the tasks
 * due on it, then the tasks due after its Sunday. Keeps the tasks' order.
 */
export function weekSheet(tasks: Task[], today: string, monday: string) {
  const sunday = addDays(monday, 6)
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index))
    .filter((due) => due > today)
    .map((due) => ({ due, tasks: tasks.filter((task) => task.due === due) }))
  return { days, later: tasks.filter((task) => task.due > sunday) }
}

/**
 * Upcoming tasks under day headings: one group per due day in the next seven days,
 * then one 'later' group. Expects tasks already ordered by due day.
 */
export function groupUpcoming(tasks: Task[], today: string): { due: string | 'later'; tasks: Task[] }[] {
  const lastDay = addDays(today, 7)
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

/** The priorities in use with how many tasks hold each, highest first; 'none' is not one to filter by. */
export function priorityCounts(tasks: Task[]): { priority: Priority; count: number }[] {
  return PRIORITIES.filter((priority) => priority !== 'none').reverse()
    .map((priority) => ({ priority, count: tasks.filter((task) => task.priority === priority).length }))
    .filter((use) => use.count > 0)
}

/** The task with this colour, or without the key for Auto, an unknown tone or a General task. */
export function withTone(task: Task, tone: unknown): Task {
  const next: Task = { ...task, tone: isTone(tone) && !isDefaultCategory(task.category) ? tone : undefined }
  if (next.tone === undefined) delete next.tone
  return next
}

/** The colour chosen for a category: the first of its tasks that carries one, so a split after two devices disagree settles. */
export const chosenTone = (tasks: Task[], category: string): number | undefined =>
  tasks.find((task) => sameCategory(task.category, category) && task.tone !== undefined)?.tone

/**
 * Each category's marker hue: a chosen colour first, then the automatic one from the
 * name, claimed in the order categories first appear from the oldest task (the list
 * holds the newest first), so adding a task never recolours another category.
 */
export function categoryTones(tasks: Task[]): (category: string) => number {
  const chosen = new Map<string, number>()
  for (const task of tasks) {
    const key = toneKey(task.category)
    if (task.tone !== undefined && !chosen.has(key)) chosen.set(key, task.tone)
  }
  return claimTones(tasks.toReversed().map((task) => task.category), chosen)
}

/** The task filed into its category's colour among `others`: Auto when that category has none. */
export const fileTone = (task: Task, others: Task[]): Task => withTone(task, chosenTone(others, task.category))

/**
 * The tasks filed under `from`, now under `to`; unaffected tasks are left out. A
 * rename keeps the colour, a merge takes the other category's (Auto when it has
 * none), and General has none.
 */
export function moveCategory(tasks: Task[], from: string, to: string): Task[] {
  const category = normalizeCategory(to)
  const staying = tasks.filter((task) => !sameCategory(task.category, from))
  const merging = staying.some((task) => sameCategory(task.category, category))
  return tasks.flatMap((task) => {
    if (!sameCategory(task.category, from)) return []
    const moved = withTone({ ...task, category }, merging ? chosenTone(staying, category) : task.tone)
    return moved.category !== task.category || moved.tone !== task.tone ? [moved] : []
  })
}

/** Every task under `category` in this colour, or Auto for null; unaffected tasks are left out. */
export function recolorCategory(tasks: Task[], category: string, tone: number | null): Task[] {
  return tasks.flatMap((task) => {
    if (!sameCategory(task.category, category)) return []
    const next = withTone(task, tone)
    return next.tone !== task.tone ? [next] : []
  })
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

/** Today as an ISO day in the user's own time zone. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Overdue goes by the day alone: a timed task stays due, not overdue, until its day has passed. */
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
