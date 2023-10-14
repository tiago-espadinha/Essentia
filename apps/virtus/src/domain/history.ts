// A habit's full history: every day it was due, and every day with something
// logged, from its start to today, newest first. A due day left empty reads as
// missed (or open, for today); a day off with nothing logged is left out.

import { dailyTarget, daysBetween, isNumeric, isScheduled, startOf, type Habit } from './habits'

/**
 * 'done' for a yes/no check-in; an amount with a target is 'met' or 'below' it, and a logged one
 * without a target has no state. A due day with nothing logged is 'missed', or 'open' while it is today.
 */
export type EntryState = 'done' | 'met' | 'below' | 'missed' | 'open'

export const ENTRY_STATE_LABELS: Record<EntryState, string> = {
  done: 'Checked in',
  met: 'target met',
  below: 'below target',
  missed: 'missed',
  open: 'not yet',
}

export interface HistoryEntry {
  day: string
  /** What the log holds that day; 0 when nothing. */
  value: number
  state: EntryState | null
}

export interface HistoryMonth {
  /** 'YYYY-MM', taken from the day keys. */
  month: string
  /** Days listed in the whole month, not only the ones revealed so far. */
  total: number
  entries: HistoryEntry[]
}

/** Entries revealed at first and with each "Show older". */
export const HISTORY_BATCH = 60

const kept = (value: number | undefined): value is number => value !== undefined && value > 0 && Number.isFinite(value)

function stateOf(habit: Habit, day: string, today: string): EntryState | null {
  const value = habit.log[day]
  if (!kept(value)) return day === today ? 'open' : 'missed'
  if (!isNumeric(habit)) return 'done'
  const target = dailyTarget(habit)
  if (target === null) return null
  return value >= target ? 'met' : 'below'
}

/**
 * Every due, logged or noted day (noted only where the habit asks for notes) from the habit's
 * start to today, newest first. `also` keeps days listed that no longer would be (a day off just
 * cleared), so a row being edited does not vanish under it; such a day has no state.
 */
export function historyOf(habit: Habit, today: string, also: ReadonlySet<string> = new Set()): HistoryEntry[] {
  const entries: HistoryEntry[] = []
  for (const day of daysBetween(startOf(habit), today).reverse()) {
    const value = habit.log[day]
    const due = isScheduled(habit, day)
    if (!due && !kept(value) && !(habit.askNote && habit.notes?.[day]) && !also.has(day)) continue
    entries.push({ day, value: kept(value) ? value : 0, state: due || kept(value) ? stateOf(habit, day, today) : null })
  }
  return entries
}

/** The first `shown` entries, grouped by month in order; each month counts all of its entries. */
export function groupByMonth(entries: HistoryEntry[], shown: number): HistoryMonth[] {
  const totals = new Map<string, number>()
  for (const { day } of entries) {
    const month = day.slice(0, 7)
    totals.set(month, (totals.get(month) ?? 0) + 1)
  }
  const months: HistoryMonth[] = []
  for (const entry of entries.slice(0, shown)) {
    const month = entry.day.slice(0, 7)
    const last = months.at(-1)
    if (last?.month === month) last.entries.push(entry)
    else months.push({ month, total: totals.get(month)!, entries: [entry] })
  }
  return months
}
