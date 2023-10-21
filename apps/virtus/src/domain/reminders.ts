// When a habit's Remind me time is owed, in the device's local time.
import { addDays, dayKey, isDone, isDue, type Habit } from './habits'

/** The day each habit was last reminded on this device, by habit id. */
export type Reminded = Record<string, string>

export type TimePart = 'hour' | 'minute'

/** A reminder's local instant on a day; a time a clock change skips moves forward with it. */
export function reminderInstant(day: string, time: string): Date {
  const [year, month, date] = day.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(year, month - 1, date, hours, minutes)
}

/**
 * Habits to remind about at `now`: today's time has come, and not before `armedAt(habit)`
 * (when this page first saw that time: on opening, or when it was set or synced later, so
 * a time already passed is not caught up); due today and not done yet; not reminded today
 * already.
 */
export function remindersDue(habits: Habit[], now: Date, armedAt: (habit: Habit) => Date, reminded: Reminded): Habit[] {
  const today = dayKey(now)
  return habits.filter((habit) => {
    if (!habit.remindAt || reminded[habit.id] === today) return false
    const at = reminderInstant(today, habit.remindAt)
    return at <= now && at >= armedAt(habit) && isDue(habit, today) && !isDone(habit, today)
  })
}

/** The first reminder time after `now`, today's or tomorrow's, whether or not it will be owed then; null without any. */
export function nextReminder(habits: Habit[], now: Date): Date | null {
  const today = dayKey(now)
  let next: Date | null = null
  for (const habit of habits) {
    if (!habit.remindAt) continue
    let at = reminderInstant(today, habit.remindAt)
    if (at <= now) at = reminderInstant(addDays(today, 1), habit.remindAt)
    if (!next || at < next) next = at
  }
  return next
}

/**
 * The time with its hour or minute moved one step, wrapping round without touching the other
 * part. Minutes land on the next multiple of five, so 07:33 goes to 07:35 or 07:30.
 */
export function stepTime(time: string, part: TimePart, direction: 1 | -1): string {
  const [hours, minutes] = time.split(':').map(Number)
  if (part === 'hour') return withPart(time, part, (hours + direction + 24) % 24)
  const fives = direction === 1 ? Math.floor(minutes / 5) + 1 : Math.ceil(minutes / 5) - 1
  return withPart(time, part, (fives * 5 + 60) % 60)
}

/** The time with its hour or minute replaced. */
export function withPart(time: string, part: TimePart, value: number): string {
  const [hours, minutes] = time.split(':')
  const digits = String(value).padStart(2, '0')
  return part === 'hour' ? `${digits}:${minutes}` : `${hours}:${digits}`
}
