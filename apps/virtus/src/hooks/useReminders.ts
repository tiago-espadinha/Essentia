import { useEffect, useRef } from 'react'
import { t } from '../locale'
import { dayKey, type Habit } from '../domain/habits'
import { nextReminder, remindersDue } from '../domain/reminders'
import { claimReminder, loadReminded } from '../data/storage'
import { notifyAccess, showNotification } from '../data/notify'

/** Waking at least hourly follows clock changes and a device waking from sleep. */
const LONGEST_WAIT = 60 * 60 * 1000

/**
 * Shows each habit's Remind me while this page is open: at its time, on a day it is due
 * and not done, once a day across this device's tabs. A time that had passed when the page
 * first saw it (on opening, or when it was set or synced later) is not caught up. Without
 * permission the reminder is still taken, so allowing notifications later does not bring
 * it back late.
 */
export function useReminders(habits: Habit[]) {
  // When this page first saw each habit's time, by `id@time`.
  const seen = useRef(new Map<string, Date>())

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const seenNow = new Date()
    const key = (habit: Habit) => `${habit.id}@${habit.remindAt}`
    for (const habit of habits) if (habit.remindAt && !seen.current.has(key(habit))) seen.current.set(key(habit), seenNow)
    const armedAt = (habit: Habit) => seen.current.get(key(habit)) ?? seenNow
    function check() {
      const now = new Date()
      const today = dayKey(now)
      for (const habit of remindersDue(habits, now, armedAt, loadReminded())) {
        if (!claimReminder(habit.id, today) || notifyAccess() !== 'granted') continue
        showNotification(habit.name, { body: t('Still to do today.'), tag: `${habit.id}-${today}` }).catch((error: unknown) => {
          console.error('A reminder could not be shown.', error)
        })
      }
      const next = nextReminder(habits, now)
      if (next) timer = setTimeout(check, Math.min(next.getTime() - now.getTime(), LONGEST_WAIT))
    }
    check()
    return () => clearTimeout(timer)
  }, [habits])
}
