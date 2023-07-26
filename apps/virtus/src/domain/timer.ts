// A timer session for one minute or hour habit. It is kept as times rather than a
// counter, so closing the timer or reloading the page loses nothing: the elapsed
// time is worked out again from the clock.
import { addAmount, type TimerUnit } from './habits'

export interface TimerSession {
  habitId: string
  /** Milliseconds counted before the last pause. */
  banked: number
  /** When the timer last started or resumed (ms since the epoch), or null while paused. */
  since: number | null
}

const MS_PER_MINUTE = 60_000

export const startTimer = (habitId: string, now: number): TimerSession => ({ habitId, banked: 0, since: now })

/** A clock set back while the timer runs counts nothing for that stretch, rather than taking time away. */
export const elapsedOf = (session: TimerSession, now: number) =>
  session.banked + (session.since === null ? 0 : Math.max(0, now - session.since))

export const pauseTimer = (session: TimerSession, now: number): TimerSession =>
  session.since === null ? session : { ...session, banked: elapsedOf(session, now), since: null }

export const resumeTimer = (session: TimerSession, now: number): TimerSession =>
  session.since === null ? { ...session, since: now } : session

/** What Stop logs: the elapsed time to the nearest whole minute. */
export const minutesOf = (session: TimerSession, now: number) => Math.round(elapsedOf(session, now) / MS_PER_MINUTE)

/** Minutes in the habit's unit: as they are, or as hours to 2 decimals. */
export const amountOf = (minutes: number, unit: TimerUnit) => (unit === 'min' ? minutes : addAmount(0, minutes / 60))

/** "04:05" under an hour, "1:02:03" from an hour. */
export function formatClock(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60]
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${pad(minutes)}:${pad(seconds % 60)}`
}

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

/** A stored session as the app can trust it, or null. */
export function readSession(saved: unknown): TimerSession | null {
  if (typeof saved !== 'object' || saved === null) return null
  const { habitId, banked, since } = saved as Record<string, unknown>
  if (typeof habitId !== 'string' || !isTime(banked) || !(since === null || isTime(since))) return null
  return { habitId, banked, since }
}
