import { DEFAULT_CATEGORY, isDay, keepNotes, keepTags, isReminderTime, normalizeSchedule, timerUnitOf, todayKey, type Habit, type Schedule, type Weekday } from '../domain/habits'
import { readSession, type TimerSession } from '../domain/timer'
import type { Reminded } from '../domain/reminders'
import { NO_STAMPS, type Stamps } from './sync'

export const STORAGE_KEY = 'essentia-virtus-habits'
export const SYNC_KEY = 'essentia-virtus-sync'
export const TIMER_KEY = 'essentia-virtus-timer'
export const REMINDED_KEY = 'essentia-virtus-reminded'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0
const isWeekday = (value: unknown): value is Weekday => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6

function isHabit(value: unknown): value is Habit {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    value.name.trim() !== '' &&
    typeof value.category === 'string' &&
    typeof value.createdAt === 'string' &&
    !Number.isNaN(Date.parse(value.createdAt)) &&
    Array.isArray(value.days) &&
    value.days.every(isWeekday) &&
    typeof value.unit === 'string' &&
    (value.target === null || isAmount(value.target)) &&
    isRecord(value.log)
  )
}

// Streaks walk every day from the first logged one, so a tampered far-off date
// would stall the app; nothing can be logged before this or after today.
export const FIRST_DAY = '2000-01-01'

/** Keeps only well-formed, plausible days with a positive amount. */
function cleanLog(log: Record<string, unknown>): Record<string, number> {
  const today = todayKey()
  const keep = ([day, value]: [string, unknown]) => isDay(day) && day >= FIRST_DAY && day <= today && isAmount(value)
  return Object.fromEntries(Object.entries(log).filter(keep)) as Record<
    string,
    number
  >
}

/** Notes that keep to the rules on plausible days; any day may hold one, logged or not. */
function cleanNotes(notes: unknown): Record<string, string> {
  const today = todayKey()
  return Object.fromEntries(Object.entries(keepNotes(notes)).filter(([day]) => day >= FIRST_DAY && day <= today))
}

/**
 * A saved schedule other than set weekdays, keeping only its own fields; undefined for
 * 'days'. One that cannot be kept (tampered, or a weekly amount with no goal) reads as
 * every day rather than losing the habit.
 */
function readSchedule(saved: unknown, unit: string, target: number | null): Schedule | undefined {
  if (!isRecord(saved)) return undefined
  const schedule = normalizeSchedule(saved as Schedule, unit, target)
  return schedule.kind === 'days' ? undefined : schedule
}

/** Reads the saved list; anything unreadable, malformed or repeated is skipped, not trusted. */
export function loadHabits(): Habit[] {
  let saved: unknown
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(saved)) return []

  const seen = new Set<string>()
  return saved.filter(isHabit).flatMap(({ id, name, category, createdAt, days, schedule, tags: savedTags, askNote, showTimer, remindAt, unit, target, log, notes: savedNotes }) => {
    if (seen.has(id)) return []
    seen.add(id)
    const kept = readSchedule(schedule, unit, target)
    // Habits saved before tags have none; tags that break the rules are dropped.
    const tags = keepTags(savedTags)
    // Habits saved before notes have none and do not ask for one.
    const notes = cleanNotes(savedNotes)
    return [
      {
        id,
        name,
        category: category.trim() || DEFAULT_CATEGORY,
        createdAt,
        days: kept ? [] : days,
        ...(kept ? { schedule: kept } : {}),
        ...(tags.length > 0 && { tags }),
        ...(askNote === true && { askNote }),
        // A timer is kept only while the unit is minutes or hours.
        ...(showTimer === true && timerUnitOf(unit) && { showTimer }),
        // Habits saved before reminders have none; a time that is not 'HH:MM' is dropped.
        ...(isReminderTime(remindAt) && { remindAt }),
        unit,
        target,
        log: cleanLog(log),
        ...(Object.keys(notes).length > 0 && { notes }),
      },
    ]
  })
}

/** Returns false when the browser refuses to store the list (private mode, quota). */
export function saveHabits(habits: Habit[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits))
    return true
  } catch {
    return false
  }
}

const isStampMap = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every((stamp) => typeof stamp === 'string' && !Number.isNaN(Date.parse(stamp)))

function isStamps(value: unknown): value is Stamps {
  return (
    isRecord(value) &&
    (value.owner === null || typeof value.owner === 'string') &&
    isStampMap(value.habits) &&
    isStampMap(value.deleted) &&
    isRecord(value.days) &&
    Object.values(value.days).every(isStampMap)
  )
}

/**
 * Reads when this device last changed each habit. Unreadable stamps start over:
 * the next sync then takes the server's version wherever it has one.
 */
export function loadStamps(): Stamps {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null')
    return isStamps(saved) ? saved : NO_STAMPS
  } catch {
    return NO_STAMPS
  }
}

/** Returns false when the browser refuses to store the stamps. */
export function saveStamps(stamps: Stamps): boolean {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(stamps))
    return true
  } catch {
    return false
  }
}

/** The running or paused timer on this device; it is never synced. Unreadable reads as none. */
export function loadTimer(): TimerSession | null {
  try {
    return readSession(JSON.parse(localStorage.getItem(TIMER_KEY) ?? 'null'))
  } catch {
    return null
  }
}

/** Returns false when the browser refuses to store the session; it then lasts until the page closes. */
export function saveTimer(session: TimerSession | null): boolean {
  try {
    if (session) localStorage.setItem(TIMER_KEY, JSON.stringify(session))
    else localStorage.removeItem(TIMER_KEY)
    return true
  } catch {
    return false
  }
}

/** The day each habit was last reminded on this device; it is never synced. Unreadable reads as none. */
export function loadReminded(): Reminded {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(REMINDED_KEY) ?? '{}')
    return isRecord(saved) ? Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : {}
  } catch {
    return {}
  }
}

/**
 * Takes today's reminder of a habit for this tab; false when another tab or an earlier
 * load already has. Only today's entries are kept. When the browser refuses to store it,
 * the reminder still shows, and may show again after a reload.
 */
export function claimReminder(habitId: string, day: string): boolean {
  const reminded = loadReminded()
  if (reminded[habitId] === day) return false
  const today = Object.fromEntries(Object.entries(reminded).filter(([, value]) => value === day))
  try {
    localStorage.setItem(REMINDED_KEY, JSON.stringify({ ...today, [habitId]: day }))
  } catch {
    // Nothing to do but show it.
  }
  return true
}
