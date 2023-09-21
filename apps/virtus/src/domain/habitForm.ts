// What the add and edit forms hold, and how it becomes a draft or field errors.
import { isDay, parseAmount, isReminderTime, parseTags, scheduleOf, SCHEDULE_LIMITS, tagsOf, timerUnitOf, todayKey, type Habit, type TagProblem, type HabitDraft, type Schedule, type Weekday } from './habits'

/** The six ways a habit can repeat, as the form offers them; 'monthly' holds both monthly kinds. */
export type Repeat = 'every_day' | 'some' | 'times_week' | 'every_few' | 'amount_week' | 'monthly'

export interface HabitForm {
  name: string
  category: string
  /** As typed: commas or spaces between tags, a leading '#' optional. */
  tags: string
  repeat: Repeat
  days: Weekday[]
  /** Each kind's settings, as typed; each keeps its value while another kind is picked. */
  timesWeek: string
  every: string
  /** The day an every-few-days habit starts counting from; '' means today. */
  from: string
  monthly: 'times' | 'day'
  timesMonth: string
  monthDay: string
  numeric: boolean
  unit: string
  /** As typed; '' means no target. For a weekly amount, the week's goal. */
  target: string
  /** Ask for a note when I check in. */
  askNote: boolean
  /** Show a timer; offered only for an amount in minutes or hours. */
  showTimer: boolean
  /** Remind me, 'HH:MM' or '' for none. */
  remindAt: string
  /**
   * The time field holds a partly typed time. Its value is then '', so only the field's
   * `validity.badInput` tells it apart from no time.
   */
  remindPartial: boolean
}

/** The longest unit the form takes; longer ones synced before the limit still load (LIMITS.unit). */
export const UNIT_LIMIT = 15
/** The largest daily target or weekly goal: one below a million. */
export const MAX_TARGET = 999_999

export type FormErrors = Partial<Record<'name' | 'tags' | 'repeat' | 'days' | 'times' | 'every' | 'from' | 'month' | 'unit' | 'target' | 'remind', string>>

export const EMPTY_FORM: HabitForm = {
  name: '',
  category: '',
  tags: '',
  repeat: 'every_day',
  days: [],
  timesWeek: '3',
  every: '2',
  from: '',
  monthly: 'times',
  timesMonth: '4',
  monthDay: '1',
  numeric: false,
  unit: '',
  target: '',
  askNote: false,
  showTimer: false,
  remindAt: '',
  remindPartial: false,
}

function repeatOf(habit: Habit): Repeat {
  const schedule = scheduleOf(habit)
  switch (schedule.kind) {
    case 'days':
      return habit.days.length === 0 ? 'every_day' : 'some'
    case 'every':
      return 'every_few'
    case 'times_month':
    case 'month_day':
      return 'monthly'
    default:
      return schedule.kind
  }
}

export function formOf(habit: Habit): HabitForm {
  const schedule = scheduleOf(habit)
  return {
    ...EMPTY_FORM,
    name: habit.name,
    category: habit.category,
    tags: tagsOf(habit).join(', '),
    repeat: repeatOf(habit),
    days: habit.days,
    ...(schedule.kind === 'times_week' && { timesWeek: String(schedule.times) }),
    ...(schedule.kind === 'every' && { every: String(schedule.every), from: schedule.from }),
    ...(schedule.kind === 'times_month' && { monthly: 'times', timesMonth: String(schedule.times) }),
    ...(schedule.kind === 'month_day' && { monthly: 'day', monthDay: String(schedule.day) }),
    numeric: habit.unit !== '',
    unit: habit.unit,
    target: habit.target === null ? '' : String(habit.target),
    askNote: habit.askNote === true,
    showTimer: habit.showTimer === true,
    remindAt: habit.remindAt ?? '',
  }
}

/** A whole number within the bounds, or null. */
function count(text: string, { min, max }: { min: number; max: number }): number | null {
  const value = Number(text.trim())
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max ? value : null
}

/** Fixed texts, so each can be translated; they name SCHEDULE_LIMITS' bounds. */
const OUT_OF_RANGE = {
  timesWeek: 'Use a whole number from 1 to 6.',
  every: 'Use a whole number from 2 to 365.',
  month: 'Use a whole number from 1 to 31.',
}

/** Fixed texts, so each can be translated; they name TAG_LIMITS. */
const TAG_ERRORS: Record<TagProblem, string> = {
  characters: 'Use letters, digits, - or _ in a tag.',
  length: 'Keep each tag to 30 characters.',
  count: 'Use up to 10 tags.',
}

/** The schedule the form describes, or the error to show where it cannot be read. */
function readSchedule(form: HabitForm, today: string): { schedule: Schedule } | { field: keyof FormErrors; error: string } {
  switch (form.repeat) {
    case 'every_day':
    case 'some':
      return { schedule: { kind: 'days' } }
    case 'times_week': {
      const times = count(form.timesWeek, SCHEDULE_LIMITS.timesWeek)
      return times === null ? { field: 'times', error: OUT_OF_RANGE.timesWeek } : { schedule: { kind: 'times_week', times } }
    }
    case 'every_few': {
      const every = count(form.every, SCHEDULE_LIMITS.every)
      if (every === null) return { field: 'every', error: OUT_OF_RANGE.every }
      const from = form.from.trim() || today
      if (!isDay(from) || from < '2000-01-01') return { field: 'from', error: 'Pick the day it starts.' }
      return { schedule: { kind: 'every', every, from } }
    }
    case 'amount_week':
      return form.numeric ? { schedule: { kind: 'amount_week' } } : { field: 'repeat', error: 'A weekly amount needs An amount under Log as.' }
    case 'monthly': {
      if (form.monthly === 'day') {
        const day = count(form.monthDay, SCHEDULE_LIMITS.monthDay)
        return day === null ? { field: 'month', error: OUT_OF_RANGE.month } : { schedule: { kind: 'month_day', day } }
      }
      const times = count(form.timesMonth, SCHEDULE_LIMITS.timesMonth)
      return times === null ? { field: 'month', error: OUT_OF_RANGE.month } : { schedule: { kind: 'times_month', times } }
    }
  }
}

export function readForm(form: HabitForm, today: string = todayKey()): { draft: HabitDraft; errors?: never } | { errors: FormErrors } {
  const errors: FormErrors = {}
  if (!form.name.trim()) errors.name = 'Name the habit first.'
  const tags = parseTags(form.tags)
  if (tags.problem) errors.tags = TAG_ERRORS[tags.problem]
  if (form.repeat === 'some' && form.days.length === 0) errors.days = 'Pick at least one day.'
  const read = readSchedule(form, today)
  if ('error' in read) errors[read.field] = read.error
  if (form.numeric && !form.unit.trim()) errors.unit = 'Name the unit, like pages or minutes.'
  else if (form.numeric && [...form.unit.trim()].length > UNIT_LIMIT) errors.unit = 'Keep the unit to 15 characters.'
  const typedTarget = form.target.trim() !== ''
  // Read without the cap so an over-cap target gets its own message, not "above zero".
  const target = typedTarget ? parseAmount(form.target, Infinity) : null
  if (form.numeric && typedTarget && target === null) {
    errors.target = 'Use a number above zero, or leave it empty.'
  } else if (form.numeric && target !== null && target > MAX_TARGET) {
    errors.target = 'Use a number up to 999,999.'
  } else if (form.numeric && form.repeat === 'amount_week' && target === null) {
    errors.target = 'Set the goal for the week.'
  }
  if (form.remindPartial || (form.remindAt !== '' && !isReminderTime(form.remindAt))) errors.remind = 'Enter a full time, or clear it.'
  if ('error' in read || Object.keys(errors).length > 0) return { errors }

  return {
    draft: {
      name: form.name,
      category: form.category,
      ...(tags.tags.length > 0 && { tags: tags.tags }),
      days: form.repeat === 'some' ? form.days : [],
      ...(read.schedule.kind !== 'days' && { schedule: read.schedule }),
      unit: form.numeric ? form.unit : '',
      target: form.numeric ? target : null,
      ...(form.askNote && { askNote: true }),
      ...(form.showTimer && form.numeric && timerUnitOf(form.unit) && { showTimer: true }),
      ...(form.remindAt !== '' && { remindAt: form.remindAt }),
    },
  }
}
