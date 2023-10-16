// The habit model and the pure rules around it. Days are local calendar days
// ('YYYY-MM-DD'), so comparing them as strings orders them correctly; the
// rules take `today` as an argument instead of reading the clock.

import { formatDate, formatNumber } from '@essentia/ui'
import { t } from '../locale'

/** 0 = Sunday … 6 = Saturday, as `Date.getDay()`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * How often a habit repeats. 'days' is every day or the weekdays in `days`; 'every' is
 * every N days from a start day; 'month_day' is day N of each month (the last day in a
 * shorter month). The rest set a goal for a period instead of a due day: done days a
 * Monday-first week ('times_week') or a calendar month ('times_month'), or, for an amount,
 * a total a week ('amount_week', whose goal is the habit's `target`).
 */
export type Schedule =
  | { kind: 'days' }
  | { kind: 'times_week'; times: number }
  | { kind: 'every'; every: number; from: string }
  | { kind: 'amount_week' }
  | { kind: 'times_month'; times: number }
  | { kind: 'month_day'; day: number }

export type ScheduleKind = Schedule['kind']

/** The bounds the form, the stored list and the tables keep to. */
export const SCHEDULE_LIMITS = {
  timesWeek: { min: 1, max: 6 },
  every: { min: 2, max: 365 },
  timesMonth: { min: 1, max: 31 },
  monthDay: { min: 1, max: 31 },
} as const

export const BY_DAYS: Schedule = { kind: 'days' }

export interface Habit {
  id: string
  name: string
  category: string
  /** ISO timestamp; orders the list and starts the habit's history. */
  createdAt: string
  /** Days the habit is due when its schedule is 'days'; empty means every day. */
  days: Weekday[]
  /** Absent on a habit saved before schedules, which reads as 'days'. */
  schedule?: Schedule
  /** Lowercase, as TAG_RULES allow, in the order typed; absent when the habit has none. */
  tags?: string[]
  /** '' for a yes/no habit; otherwise the unit a numeric habit is logged in. */
  unit: string
  /**
   * Daily amount a numeric habit needs to count as done, or null for any amount; for a
   * weekly amount, the week's goal.
   */
  target: number | null
  /** Logged value per day: 1 for a yes/no check-in, the amount for a numeric one. */
  log: Record<string, number>
  /** A day's note, as NOTE_LIMIT and cleanNote keep it; absent when the habit has none. Kept when a check-in is cleared. */
  notes?: Record<string, string>
  /** Checking in on Today asks for a note; absent when off. */
  askNote?: true
  /** Today's row offers a timer; only kept while the unit is one timerUnitOf reads. Absent when off. */
  showTimer?: true
  /** Remind me: a 24-hour 'HH:MM' time, as isReminderTime reads it; absent without a reminder. */
  remindAt?: string
}

export interface HabitDraft {
  name: string
  category: string
  days: Weekday[]
  /** Absent reads as 'days', as on a habit saved before schedules. */
  schedule?: Schedule
  /** Absent means none. */
  tags?: string[]
  /** Absent means off. */
  askNote?: boolean
  /** Absent means off; ignored unless the unit is minutes or hours. */
  showTimer?: boolean
  /** 'HH:MM'; absent means no reminder. */
  remindAt?: string
  unit: string
  target: number | null
}

/** What a timer logs in: whole minutes, or hours as minutes / 60. */
export type TimerUnit = 'min' | 'h'

const TIMER_UNITS: Record<string, TimerUnit> = Object.fromEntries([
  ...['min', 'mins', 'minute', 'minutes', 'minuto', 'minutos'].map((unit) => [unit, 'min']),
  ...['h', 'hr', 'hrs', 'hour', 'hours', 'hora', 'horas'].map((unit) => [unit, 'h']),
])

/** The timer unit a habit's unit names, case ignored, or null when a timer cannot log in it. */
export function timerUnitOf(unit: string): TimerUnit | null {
  return TIMER_UNITS[unit.trim().toLowerCase()] ?? null
}

const REMINDER_TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** Whether a value is a reminder time: 24-hour 'HH:MM', as a time field gives it. */
export const isReminderTime = (value: unknown): value is string => typeof value === 'string' && REMINDER_TIME.test(value)

/** Whether today's row offers the timer. */
export const showsTimer = (habit: Pick<Habit, 'showTimer' | 'unit'>) => habit.showTimer === true && timerUnitOf(habit.unit) !== null

/** A tag's length counts characters as the table does, so an emoji is one. */
export const TAG_LIMITS = { length: 30, count: 10 } as const

/** Letters in any script, digits, '-' and '_', as a '#' category word allows. */
const TAG = /^[\p{L}\p{M}\p{N}_-]+$/u

const tagLength = (tag: string) => [...tag].length

/** One typed or stored tag as it is kept: no leading '#', lowercase, composed. */
export function cleanTag(text: string): string {
  return text.trim().replace(/^#+/, '').normalize('NFC').toLowerCase()
}

export type TagProblem = 'characters' | 'length' | 'count'

/**
 * Splits typed tags on commas and spaces, as 'morning, focus' or '#morning #focus',
 * and drops repeats (case is ignored, the first spelling stays). Names the first rule
 * the result breaks, if any.
 */
export function parseTags(input: string): { tags: string[]; problem: TagProblem | null } {
  const tags = [...new Set(input.split(/[\s,]+/).map(cleanTag).filter(Boolean))]
  const problem = tags.some((tag) => !TAG.test(tag))
    ? 'characters'
    : tags.some((tag) => tagLength(tag) > TAG_LIMITS.length)
      ? 'length'
      : tags.length > TAG_LIMITS.count
        ? 'count'
        : null
  return { tags, problem }
}

/** Stored tags that keep to the rules, deduplicated; anything else is dropped. */
export function keepTags(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const tags = saved.filter((tag): tag is string => typeof tag === 'string').map(cleanTag)
  return [...new Set(tags)].filter((tag) => TAG.test(tag) && tagLength(tag) <= TAG_LIMITS.length).slice(0, TAG_LIMITS.count)
}

export function tagsOf(habit: Pick<Habit, 'tags'>): string[] {
  return habit.tags ?? []
}

/** A note's length counts characters as the table does, so an emoji is one. */
export const NOTE_LIMIT = 280

/**
 * A typed or stored note as it is kept: one line, single spaces, trimmed, composed. Control
 * characters fold like spaces, as the table refuses them (\s misses U+0085 and U+0000–U+001F).
 */
export function cleanNote(text: string): string {
  return text.replace(/[\s\p{Cc}]+/gu, ' ').trim().normalize('NFC')
}

/** Whether a note, once cleaned, keeps to NOTE_LIMIT. An empty one does: it clears the day's note. */
export function fitsNote(text: string): boolean {
  return [...cleanNote(text)].length <= NOTE_LIMIT
}

/** Stored notes on well-formed days that keep to the rules, cleaned; anything else is dropped. */
export function keepNotes(saved: unknown): Record<string, string> {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {}
  const notes: Record<string, string> = {}
  for (const [day, note] of Object.entries(saved)) {
    if (!isDay(day) || typeof note !== 'string' || !fitsNote(note)) continue
    const clean = cleanNote(note)
    if (clean) notes[day] = clean
  }
  return notes
}

/** The day's note, or ''. */
export function noteOf(habit: Pick<Habit, 'notes'>, day: string): string {
  return habit.notes?.[day] ?? ''
}

/**
 * Sets a day's note; an empty one clears it. A note over NOTE_LIMIT is refused and the
 * habit comes back unchanged, so callers check fitsNote first to say why.
 */
export function setNote(habit: Habit, day: string, text: string): Habit {
  if (!fitsNote(text)) return habit
  const note = cleanNote(text)
  if (note === noteOf(habit, day)) return habit
  const notes = { ...habit.notes }
  if (note) notes[day] = note
  else delete notes[day]
  const next: Habit = { ...habit, notes }
  if (Object.keys(notes).length === 0) delete next.notes
  return next
}

/** '#morning #focus', or '' without tags. */
export function describeTags(habit: Pick<Habit, 'tags'>): string {
  return tagsOf(habit).map((tag) => `#${tag}`).join(' ')
}

export const DEFAULT_CATEGORY = 'General'

/** Monday first, as the week view and the hero read. */
export const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0]

export const WEEKDAY_NAMES: Record<Weekday, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const MS_PER_DAY = 86_400_000

/** The local calendar day of a moment (not `toISOString`, which is UTC). */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function todayKey(): string {
  return dayKey(new Date())
}

// Day arithmetic runs on UTC midnights, so daylight-saving changes never skip or repeat a day.
function toUtc(day: string): number {
  const [, year, month, date] = DAY.exec(day)!
  return Date.UTC(Number(year), Number(month) - 1, Number(date))
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function isDay(value: string): boolean {
  return DAY.test(value) && fromUtc(toUtc(value)) === value
}

export function addDays(day: string, amount: number): string {
  return fromUtc(toUtc(day) + amount * MS_PER_DAY)
}

/** Whole days from `start` to `end`; negative when `end` is earlier. */
export function dayDiff(start: string, end: string): number {
  return Math.round((toUtc(end) - toUtc(start)) / MS_PER_DAY)
}

/** The last day of the month holding `day`. */
export function monthEnd(day: string): string {
  const [, year, month] = DAY.exec(day)!
  return fromUtc(Date.UTC(Number(year), Number(month), 0))
}

export function weekdayOf(day: string): Weekday {
  return new Date(toUtc(day)).getUTCDay() as Weekday
}

/** Days from `start` to `end`, both included; empty when `start` is later. */
export function daysBetween(start: string, end: string): string[] {
  const days: string[] = []
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day)
  return days
}

/** "Aug 15", for text alternatives to the charts. */
export function shortDate(day: string): string {
  return formatDate(new Date(`${day}T12:00:00`), { month: 'short', day: 'numeric' })
}

/** Preserve positive targets and existing log values across the accepted Number range. */
export function formatHabitAmount(value: number): string {
  const magnitude = Math.abs(value)
  const notation = magnitude !== 0 && (magnitude < 1e-6 || magnitude >= 1e21) ? 'scientific' : 'standard'
  return formatNumber(value, { maximumSignificantDigits: 21, notation })
}

/**
 * An amount in a cell or checkbox: from 1,000 up it keeps three significant digits and rounds
 * down, so 15000 reads "15k", 1500 "1.5k" and 999,999 "999k". Smaller amounts read in full.
 */
export function formatAmountShort(value: number): string {
  if (value < 1000) return formatHabitAmount(value)
  const thousands = value / 1000
  const decimals = thousands < 10 ? 2 : thousands < 100 ? 1 : 0
  const scale = 10 ** decimals
  // Whole hundredths keep the rounding exact, so 1.15k is never cut to 1.14k by float error.
  const units = Math.floor((Math.round(value * 100) * scale) / 100000)
  return `${formatNumber(units / scale, { maximumFractionDigits: decimals })}k`
}

/** An average a day, to one decimal at most, as the habit page's "This week" shows it. */
export function formatAverage(value: number): string {
  return formatNumber(value, { maximumFractionDigits: 1 })
}

/** Monday to Sunday of the week holding `day`. */
export function weekOf(day: string): string[] {
  const monday = addDays(day, -((weekdayOf(day) + 6) % 7))
  return daysBetween(monday, addDays(monday, 6))
}

/**
 * A random (version 4) uuid, the form the habits table stores. `crypto.randomUUID`
 * exists only in secure contexts (https or localhost), so plain-http LAN testing
 * builds one from `getRandomValues`.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** The id of a row's first control, so focus can be handed to a row after it re-renders. */
export const controlId = (habit: Habit) => `habit-${habit.id}-control`

export const statsId = (habit: Habit) => `habit-${habit.id}-stats`
/** One of a row's steppers (1 more, -1 less): wide screens only. */
export const stepId = (habit: Habit, step: 1 | -1) => `habit-${habit.id}-step-${step > 0 ? 'more' : 'less'}`
/** The row's timer button, after the amount. */
export const timerId = (habit: Habit) => `habit-${habit.id}-timer`

export const isNumeric = (habit: Pick<Habit, 'unit'>) => habit.unit !== ''

export const scheduleOf = (habit: Pick<Habit, 'schedule'>): Schedule => habit.schedule ?? BY_DAYS

export type Period = 'day' | 'week' | 'month'

/** What a habit's goal covers: a due day, a Monday-first week or a calendar month. */
export function periodOf(habit: Pick<Habit, 'schedule'>): Period {
  switch (scheduleOf(habit).kind) {
    case 'times_week':
    case 'amount_week':
      return 'week'
    case 'times_month':
      return 'month'
    default:
      return 'day'
  }
}

/** First and last day of the week or month holding `day`. */
export function periodSpan(period: 'week' | 'month', day: string): [string, string] {
  if (period === 'month') return [`${day.slice(0, 7)}-01`, monthEnd(day)]
  const week = weekOf(day)
  return [week[0], week[6]]
}

/**
 * A fixed due day of the habit's schedule. A weekly or monthly goal has none: any of
 * its days counts toward the goal, and isDue says whether one is still needed.
 */
export function isScheduled(habit: Habit, day: string): boolean {
  const schedule = scheduleOf(habit)
  switch (schedule.kind) {
    case 'days':
      return habit.days.length === 0 || habit.days.includes(weekdayOf(day))
    case 'every':
      return day >= schedule.from && dayDiff(schedule.from, day) % schedule.every === 0
    case 'month_day':
      return Number(day.slice(8)) === Math.min(schedule.day, Number(monthEnd(day).slice(8)))
    default:
      return false
  }
}

/** The amount a single day needs to count as done; a weekly amount has none. */
export function dailyTarget(habit: Habit): number | null {
  return isNumeric(habit) && scheduleOf(habit).kind !== 'amount_week' ? habit.target : null
}

/** A numeric habit is done once it reaches its daily target; without one, any amount counts. */
export function isDone(habit: Habit, day: string): boolean {
  const value = habit.log[day] ?? 0
  const target = dailyTarget(habit)
  return target !== null ? value >= target : value > 0
}

export interface PeriodProgress {
  start: string
  end: string
  /** Done days, or the amount logged for a weekly amount. */
  done: number
  goal: number
  met: boolean
}

/** How far the week or month holding `day` has come toward a habit's goal. */
export function periodProgress(habit: Habit, day: string): PeriodProgress {
  const schedule = scheduleOf(habit)
  const [start, end] = periodSpan(periodOf(habit) === 'month' ? 'month' : 'week', day)
  const days = daysBetween(start, end)
  let done: number
  let goal: number
  if (schedule.kind === 'amount_week') {
    done = Math.round(days.reduce((sum, item) => sum + (habit.log[item] ?? 0), 0) * 100) / 100
    goal = habit.target ?? 0
  } else {
    done = days.filter((item) => isDone(habit, item)).length
    goal = schedule.kind === 'times_week' || schedule.kind === 'times_month' ? schedule.times : 1
  }
  return { start, end, done, goal, met: goal > 0 && done >= goal }
}

/** Due on `day`: a fixed due day, or any day of a week or month whose goal is not met yet. */
export function isDue(habit: Habit, day: string): boolean {
  return periodOf(habit) === 'day' ? isScheduled(habit, day) : !periodProgress(habit, day).met
}

/** Counted among a day's habits: due that day, or a weekly or monthly goal logged that day. */
export function countsOn(habit: Habit, day: string): boolean {
  return isDue(habit, day) || (periodOf(habit) !== 'day' && isDone(habit, day))
}

export type Progress = 'none' | 'partial' | 'done'

/** Partial only exists for a numeric habit with a target: logged, but short of it. */
export function progressOf(habit: Habit, day: string): Progress {
  if (isDone(habit, day)) return 'done'
  return (habit.log[day] ?? 0) > 0 ? 'partial' : 'none'
}

export const MAX_AMOUNT = 999_999

/**
 * Reads a typed amount: digits with at most 2 decimals after a point or a comma, above
 * zero and up to `max` (MAX_AMOUNT unless a caller asks otherwise). Grouping, signs, exponents
 * and hex are refused (null).
 */
export function parseAmount(text: string, max = MAX_AMOUNT): number | null {
  const match = /^(\d*)(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match || (match[1] === '' && match[2] === undefined)) return null
  const value = Number(`${match[1] || '0'}.${match[2] ?? '0'}`)
  return value > 0 && value <= max ? value : null
}

/**
 * Reads a day's amount as typed into a cell or field: empty or a zero clears the day (0),
 * anything else must be a valid amount (null when it is not).
 */
export const parseDayAmount = (text: string): number | null => (/^0*([.,]0{1,2})?$/.test(text.trim()) ? 0 : parseAmount(text))

/** An amount as it is typed back: no grouping, so parseAmount reads it again. */
export const typedAmount = (value: number) => formatNumber(value, { useGrouping: false, maximumFractionDigits: 2 })

/** Today's total after adding an amount, rounded to hundredths so 0.1 + 0.2 reads 0.3. */
export const addAmount = (logged: number, value: number) => Math.round((logged + value) * 100) / 100

/** The first day of the habit's history: its creation day, or an earlier logged day. */
export function startOf(habit: Habit): string {
  const created = dayKey(new Date(habit.createdAt))
  return Object.keys(habit.log).reduce((first, day) => (day < first ? day : first), created)
}

export interface HabitPeriod extends PeriodProgress {
  /** The period holding today, still open. */
  open: boolean
  /** The habit's first period, which may have started part way through. */
  first: boolean
}

/** A weekly or monthly habit's periods from the one holding its start to the one holding today. */
export function periodsOf(habit: Habit, today: string, start = startOf(habit)): HabitPeriod[] {
  const periods: HabitPeriod[] = []
  if (periodOf(habit) === 'day' || start > today) return periods
  for (let day = start; day <= today; ) {
    const progress = periodProgress(habit, day)
    periods.push({ ...progress, open: progress.end >= today, first: periods.length === 0 })
    day = addDays(progress.end, 1)
  }
  return periods
}

export type StreakUnit = 'd' | 'wk' | 'mo'

/** Streaks of a due-day habit count days; of a weekly goal, weeks; of a monthly one, months. */
export function streakUnit(habit: Pick<Habit, 'schedule'>): StreakUnit {
  const period = periodOf(habit)
  return period === 'week' ? 'wk' : period === 'month' ? 'mo' : 'd'
}

/**
 * Current and longest run of scheduled days done, up to today. Unscheduled days
 * are skipped, even when checked in; a scheduled day missed breaks the run, except
 * today, which is still open. A weekly or monthly goal counts periods met instead:
 * the open period and a first one begun part way through only break a run once met
 * periods follow, as they add to it when met. The streak badges (badges.ts) follow this rule.
 */
export function streaks(habit: Habit, today: string): { current: number; longest: number } {
  let current = 0
  let longest = 0
  if (periodOf(habit) !== 'day') {
    for (const period of periodsOf(habit, today)) {
      if (period.met) current++
      else if (!period.open && !period.first) current = 0
      longest = Math.max(longest, current)
    }
    return { current, longest }
  }
  for (const day of daysBetween(startOf(habit), today)) {
    if (!isScheduled(habit, day)) continue
    if (isDone(habit, day)) current++
    else if (day !== today) current = 0
    longest = Math.max(longest, current)
  }
  return { current, longest }
}

/** Streak lengths worth a quiet note in the row. */
export const MILESTONES = [3, 7, 30, 100]

/** Days to store for a draft, sorted Sunday first; all seven means every day. */
function normalizeDays(days: Weekday[]): Weekday[] {
  const unique = [...new Set(days)].sort()
  return unique.length === 7 ? [] : unique
}

function normalizeTarget(draft: HabitDraft): number | null {
  const unit = draft.unit.trim()
  return unit && draft.target !== null && Number.isFinite(draft.target) && draft.target > 0 ? draft.target : null
}

const within = (value: number, { min, max }: { min: number; max: number }) => Number.isInteger(value) && value >= min && value <= max

/** Whether a schedule can be kept as it is, for a habit with this unit and target. */
export function isValidSchedule(schedule: Schedule, unit: string, target: number | null): boolean {
  switch (schedule.kind) {
    case 'days':
      return true
    case 'times_week':
      return within(schedule.times, SCHEDULE_LIMITS.timesWeek)
    case 'every':
      return within(schedule.every, SCHEDULE_LIMITS.every) && isDay(schedule.from) && schedule.from >= '2000-01-01'
    case 'amount_week':
      return unit.trim() !== '' && target !== null && target > 0
    case 'times_month':
      return within(schedule.times, SCHEDULE_LIMITS.timesMonth)
    case 'month_day':
      return within(schedule.day, SCHEDULE_LIMITS.monthDay)
    default:
      return false
  }
}

/** The schedule to store: its own fields only; one that cannot be kept falls back to every day. */
export function normalizeSchedule(schedule: Schedule = BY_DAYS, unit: string, target: number | null): Schedule {
  if (!isValidSchedule(schedule, unit, target)) return BY_DAYS
  switch (schedule.kind) {
    case 'times_week':
    case 'times_month':
      return { kind: schedule.kind, times: schedule.times }
    case 'every':
      return { kind: 'every', every: schedule.every, from: schedule.from }
    case 'month_day':
      return { kind: 'month_day', day: schedule.day }
    default:
      return { kind: schedule.kind }
  }
}

/**
 * Weekdays only mean something for a 'days' schedule; the others store none. A 'days'
 * schedule is left out, so such a habit is stored exactly as before schedules.
 */
function draftFields(draft: HabitDraft): Omit<Habit, 'id' | 'name' | 'createdAt' | 'log' | 'notes'> {
  const target = normalizeTarget(draft)
  const schedule = normalizeSchedule(draft.schedule, draft.unit, target)
  const tags = keepTags(draft.tags)
  return {
    category: draft.category.trim() || DEFAULT_CATEGORY,
    days: schedule.kind === 'days' ? normalizeDays(draft.days) : [],
    ...(schedule.kind === 'days' ? {} : { schedule }),
    ...(tags.length > 0 && { tags }),
    ...(draft.askNote && { askNote: true as const }),
    ...(draft.showTimer && timerUnitOf(draft.unit) && { showTimer: true as const }),
    ...(isReminderTime(draft.remindAt) && { remindAt: draft.remindAt }),
    unit: draft.unit.trim(),
    target,
  }
}

export function createHabit(draft: HabitDraft, now: Date = new Date(), id: string = newId()): Habit | null {
  const name = draft.name.trim()
  if (!name) return null
  return { id, name, createdAt: now.toISOString(), ...draftFields(draft), log: {} }
}

/** Applies an edit; returns null when the draft has no name to save. The log and notes are kept. */
export function applyDraft(habit: Habit, draft: HabitDraft): Habit | null {
  const name = draft.name.trim()
  if (!name) return null
  const fields = draftFields(draft)
  const next: Habit = { ...habit, name, ...fields }
  if (!fields.schedule) delete next.schedule
  if (!fields.tags) delete next.tags
  if (!fields.askNote) delete next.askNote
  if (!fields.showTimer) delete next.showTimer
  if (!fields.remindAt) delete next.remindAt
  return next
}

/** Sets a day's logged value; zero or less clears it. */
export function logValue(habit: Habit, day: string, value: number): Habit {
  const log = { ...habit.log }
  if (value > 0 && Number.isFinite(value)) log[day] = value
  else delete log[day]
  return { ...habit, log }
}

/** Checks a yes/no habit in for the day, or clears the check-in. */
export function toggleDay(habit: Habit, day: string): Habit {
  return logValue(habit, day, habit.log[day] ? 0 : 1)
}

/** 'Mon, Wed, Fri', or 'Every day'. */
export function describeDays(days: Weekday[]): string {
  if (days.length === 0) return t('Every day')
  return WEEK.filter((day) => days.includes(day))
    .map((day) => t(WEEKDAY_NAMES[day].slice(0, 3)))
    .join(', ')
}

const count = (value: number, one: string, many: string) => t(value === 1 ? one : many, { count: formatNumber(value) })

/** 'Mon, Wed, Fri', '3 times a week', 'Every 2 days', '150 min a week', 'Monthly on day 15'. */
export function describeSchedule(habit: Habit): string {
  const schedule = scheduleOf(habit)
  switch (schedule.kind) {
    case 'times_week':
      return count(schedule.times, 'Once a week', '{count} times a week')
    case 'times_month':
      return count(schedule.times, 'Once a month', '{count} times a month')
    case 'every':
      return t('Every {count} days', { count: formatNumber(schedule.every) })
    case 'amount_week':
      return t('{amount} {unit} a week', { amount: formatHabitAmount(habit.target ?? 0), unit: habit.unit })
    case 'month_day':
      return t('Monthly on day {day}', { day: formatNumber(schedule.day) })
    default:
      return describeDays(habit.days)
  }
}

export function categoriesOf(habits: Habit[]): string[] {
  return [...new Set(habits.map((habit) => habit.category))].sort((a, b) => a.localeCompare(b))
}

/** Tags in use with how many habits carry each, alphabetical. */
export function tagCounts(habits: Habit[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const habit of habits) for (const tag of tagsOf(habit)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => a.tag.localeCompare(b.tag))
}

export type SortMode = 'newest' | 'streak' | 'name'

export const SORT_LABELS: Record<SortMode, string> = {
  newest: 'Newest first',
  streak: 'Longest streak',
  name: 'Name',
}

export interface ListQuery {
  search: string
  category: string | null
  tag: string | null
  sort: SortMode
}

/** Search text, a category and a tag each narrow the list; the sort only reorders it. */
export function activeFilters(query: ListQuery): number {
  return (query.search.trim() === '' ? 0 : 1) + (query.category === null ? 0 : 1) + (query.tag === null ? 0 : 1)
}

export function queryHabits(habits: Habit[], query: ListQuery, today: string): Habit[] {
  const search = query.search.trim().toLowerCase()
  const matches = habits.filter(
    (habit) =>
      (query.category === null || habit.category === query.category) &&
      (query.tag === null || tagsOf(habit).includes(query.tag)) &&
      (!search || [habit.name, habit.category, ...tagsOf(habit)].some((text) => text.toLowerCase().includes(search))),
  )
  switch (query.sort) {
    case 'name':
      return matches.toSorted((a, b) => a.name.localeCompare(b.name))
    case 'streak': {
      const current = new Map(matches.map((habit) => [habit.id, streaks(habit, today).current]))
      return matches.toSorted((a, b) => current.get(b.id)! - current.get(a.id)!)
    }
    default:
      return matches.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
}

export interface TodayGroups {
  due: Habit[]
  done: Habit[]
  notDue: Habit[]
}

/**
 * Splits the list for today: due and still open, done (including a bonus
 * check-in on a day off), and not due today. Each group keeps the list order.
 */
export function groupForToday(habits: Habit[], today: string): TodayGroups {
  const groups: TodayGroups = { due: [], done: [], notDue: [] }
  for (const habit of habits) {
    if (isDone(habit, today)) groups.done.push(habit)
    else if (isDue(habit, today)) groups.due.push(habit)
    else groups.notDue.push(habit)
  }
  return groups
}
