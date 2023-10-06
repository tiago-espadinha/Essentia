// Badges are read from the habits as they are now: each one's earned date is the
// first day its rule held in their history, nothing is stored, and deleting a
// habit can take a badge away with it.
import {
  addAmount,
  addDays,
  daysBetween,
  isDone,
  isScheduled,
  periodOf,
  periodProgress,
  periodsOf,
  scheduleOf,
  weekOf,
  type Habit,
  type HabitPeriod,
  type ScheduleKind,
} from './habits'
import { dayTally, withStarts, type Started } from './stats'

export type BadgeIcon = 'leaf' | 'check' | 'flame' | 'sun'

export type BadgeUnit = 'habits' | 'check-ins' | 'days' | 'weeks'

export interface Badge {
  id: string
  name: string
  description: string
  icon: BadgeIcon
  /** The first day the rule held, or null while the badge is locked. */
  earnedOn: string | null
  /** How far along a counted badge is; absent for a yes-or-no one. */
  progress?: { value: number; goal: number; unit: BadgeUnit }
}

/** What a rule reads: the day it first held, and for a counted badge how far along it is. */
interface Reading {
  on: string | null
  value?: number
}

/** The history every rule reads from, worked out once. */
interface History {
  /** Each habit with its first day. */
  started: Started[]
  today: string
  /** Each habit's first day, earliest first. */
  starts: string[]
  /** One day per check-in, earliest first. */
  checkIns: string[]
}

interface Rule {
  id: string
  name: string
  description: string
  icon: BadgeIcon
  count?: { goal: number; unit: BadgeUnit }
  read: (history: History) => Reading
}

const earliest = (days: (string | null)[]): string | null =>
  days.reduce<string | null>((first, day) => (day !== null && (first === null || day < first) ? day : first), null)

/** The day the `goal`th item arrived, and how many there are. */
const nth = (days: string[], goal: number): Reading => ({ on: days[goal - 1] ?? null, value: days.length })

/**
 * Runs of a due-day habit's scheduled days done, by the rule of `streaks` in habits.ts:
 * the day a run first reached `goal`, and the longest run. An open today does not break a run.
 */
function dueRun({ habit, start }: Started, today: string, goal: number): { on: string | null; longest: number } {
  let current = 0
  let longest = 0
  let on: string | null = null
  for (const day of daysBetween(start, today)) {
    if (!isScheduled(habit, day)) continue
    if (isDone(habit, day)) current++
    else if (day !== today) current = 0
    longest = Math.max(longest, current)
    if (on === null && current >= goal) on = day
  }
  return { on, longest }
}

/** The day within a met week or month that its goal was reached. */
function metOn(habit: Habit, period: HabitPeriod, today: string): string | null {
  const byAmount = scheduleOf(habit).kind === 'amount_week'
  let done = 0
  for (const day of daysBetween(period.start, period.end < today ? period.end : today)) {
    // Rounded as periodProgress rounds, so 0.7 + 0.1 meets a goal of 0.8.
    done = byAmount ? addAmount(done, habit.log[day] ?? 0) : done + (isDone(habit, day) ? 1 : 0)
    if (done >= period.goal) return day
  }
  return null
}

/**
 * Runs of a weekly or monthly goal's periods met, by the rule of `streaks` in habits.ts:
 * the day the run first reached `goal` (when its last period was met), and the longest run.
 */
function periodRun({ habit, start }: Started, today: string, goal: number): { on: string | null; longest: number } {
  let current = 0
  let longest = 0
  let on: string | null = null
  for (const period of periodsOf(habit, today, start)) {
    if (period.met) current++
    else if (!period.open && !period.first) current = 0
    longest = Math.max(longest, current)
    if (on === null && period.met && current >= goal) on = metOn(habit, period, today)
  }
  return { on, longest }
}

/** The longest of the habits' runs, and the earliest day one of them reached its goal. */
function bestRun(runs: { on: string | null; longest: number }[]): Reading {
  return { on: earliest(runs.map((run) => run.on)), value: Math.max(0, ...runs.map((run) => run.longest)) }
}

const ofKind = (started: Started[], kind: ScheduleKind) => started.filter(({ habit }) => scheduleOf(habit).kind === kind)

function streak(goal: number) {
  return ({ started, today }: History): Reading =>
    bestRun(started.filter(({ habit }) => periodOf(habit) === 'day').map((item) => dueRun(item, today, goal)))
}

/** A day with something due and all of it done, today included once it is complete. */
function perfectDay({ started, today, checkIns }: History): Reading {
  // A perfect day has a check-in, so only logged days need a look. No day is
  // passed as the open one, so a habit still open today counts as due.
  const on = [...new Set(checkIns)].find((day) => {
    if (day > today) return false
    const { done, due } = dayTally(started, day, '')
    return due > 0 && done === due
  })
  return { on: on ?? null }
}

/**
 * A Monday-to-Sunday week, over by today, where every day with something due is all
 * done and every weekly goal begun before the week is met. Dated its Sunday.
 */
function perfectWeek({ started, today, checkIns }: History): Reading {
  const weekly = started.filter(({ habit }) => periodOf(habit) === 'week')
  const mondays = [...new Set(checkIns.map((day) => weekOf(day)[0]))]
  for (const monday of mondays) {
    const sunday = addDays(monday, 6)
    if (sunday > today) break
    let due = 0
    const days = daysBetween(monday, sunday).every((day) => {
      const tally = dayTally(started, day, '')
      due += tally.due
      return tally.done === tally.due
    })
    if (!days || due === 0) continue
    if (weekly.every(({ habit, start }) => start > monday || periodProgress(habit, monday).met)) return { on: sunday }
  }
  return { on: null }
}

/** Days in a row an every-few-days habit is kept for Every other day. */
const EVERY_FEW_DAYS = 30

/** The days in a row an every-few-days habit's run covers: its due days done times N. */
function everyFewDays({ started, today }: History): Reading {
  const runs = started.flatMap((item) => {
    const schedule = scheduleOf(item.habit)
    if (schedule.kind !== 'every') return []
    const run = dueRun(item, today, Math.ceil(EVERY_FEW_DAYS / schedule.every))
    return [{ on: run.on, longest: run.longest * schedule.every }]
  })
  return bestRun(runs)
}

/** A monthly goal met: a times-a-month habit's month, or an on-day-N habit done on its day. */
function monthMade({ started, today }: History): Reading {
  const byTimes = ofKind(started, 'times_month').map((item) => periodRun(item, today, 1).on)
  const byDay = ofKind(started, 'month_day').map((item) => dueRun(item, today, 1).on)
  return { on: earliest([...byTimes, ...byDay]) }
}

const RULES: Rule[] = [
  { id: 'first-habit', name: 'First step', description: 'Create your first habit', icon: 'leaf', read: (h) => nth(h.starts, 1) },
  { id: 'five-habits', name: 'Ambitious', description: 'Track five habits at once', icon: 'leaf', count: { goal: 5, unit: 'habits' }, read: (h) => nth(h.starts, 5) },
  { id: 'first-check-in', name: 'Getting started', description: 'Check in for the first time', icon: 'check', read: (h) => nth(h.checkIns, 1) },
  { id: '10-check-ins', name: 'Building momentum', description: 'Check in 10 times', icon: 'check', count: { goal: 10, unit: 'check-ins' }, read: (h) => nth(h.checkIns, 10) },
  { id: '50-check-ins', name: 'Dedicated', description: 'Check in 50 times', icon: 'check', count: { goal: 50, unit: 'check-ins' }, read: (h) => nth(h.checkIns, 50) },
  { id: '100-check-ins', name: 'Century', description: 'Check in 100 times', icon: 'check', count: { goal: 100, unit: 'check-ins' }, read: (h) => nth(h.checkIns, 100) },
  { id: '3-day-streak', name: 'Three in a row', description: 'Reach a 3-day streak', icon: 'flame', count: { goal: 3, unit: 'days' }, read: streak(3) },
  { id: '7-day-streak', name: 'Week warrior', description: 'Reach a 7-day streak', icon: 'flame', count: { goal: 7, unit: 'days' }, read: streak(7) },
  { id: '30-day-streak', name: 'Monthly master', description: 'Reach a 30-day streak', icon: 'flame', count: { goal: 30, unit: 'days' }, read: streak(30) },
  { id: 'perfect-day', name: 'Perfect day', description: 'Do every habit due on one day', icon: 'sun', read: perfectDay },
  {
    id: 'steady-weeks',
    name: 'Steady weeks',
    description: 'Meet a weekly target 4 weeks running',
    icon: 'flame',
    count: { goal: 4, unit: 'weeks' },
    read: ({ started, today }) => bestRun(started.filter(({ habit }) => periodOf(habit) === 'week').map((item) => periodRun(item, today, 4))),
  },
  {
    id: 'full-measure',
    name: 'Full measure',
    description: 'Reach a weekly amount target',
    icon: 'check',
    read: ({ started, today }) => ({ on: earliest(ofKind(started, 'amount_week').map((item) => periodRun(item, today, 1).on)) }),
  },
  {
    id: 'every-other-day',
    name: 'Every other day',
    description: 'Keep an every-few-days habit for a month',
    icon: 'flame',
    count: { goal: EVERY_FEW_DAYS, unit: 'days' },
    read: everyFewDays,
  },
  { id: 'month-made', name: 'Month made', description: 'Meet a monthly target', icon: 'check', read: monthMade },
  { id: 'perfect-week', name: 'Perfect week', description: 'Do every habit due, every day of one week', icon: 'sun', read: perfectWeek },
]

/** Which badges a short shelf keeps: the latest earned, filled up with the first locked ones. */
export function shortShelf(all: Badge[], size: number): Badge[] {
  const earned = all.filter((badge) => badge.earnedOn).sort((a, b) => b.earnedOn!.localeCompare(a.earnedOn!))
  const locked = all.filter((badge) => !badge.earnedOn)
  return [...earned, ...locked].slice(0, size)
}

export function badges(habits: Habit[], today: string): Badge[] {
  const started = withStarts(habits)
  const history: History = {
    started,
    today,
    starts: started.map(({ start }) => start).sort(),
    checkIns: habits.flatMap((habit) => Object.keys(habit.log)).sort(),
  }
  return RULES.map(({ count, read, ...badge }) => {
    const { on, value = 0 } = read(history)
    const earnedOn = on !== null && on <= today ? on : null
    return count
      ? { ...badge, earnedOn, progress: { value: Math.min(value, count.goal), goal: count.goal, unit: count.unit } }
      : { ...badge, earnedOn }
  })
}
