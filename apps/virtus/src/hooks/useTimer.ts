import { useEffect, useState } from 'react'
import { showsTimer, type Habit } from '../domain/habits'
import { pauseTimer, resumeTimer, startTimer, type TimerSession } from '../domain/timer'
import { loadTimer, saveTimer, TIMER_KEY } from '../data/storage'

/**
 * The one timer session, kept on this device so it outlasts closing the timer and a
 * reload, and shared by its open tabs so one stopped in a tab is not logged again in
 * another. A session whose habit is gone or no longer shows a timer (deleted, edited,
 * or changed by a sync) ends.
 */
export function useTimer(habits: Habit[]) {
  const [session, setSession] = useState<TimerSession | null>(loadTimer)
  const habit = session ? habits.find((item) => item.id === session.habitId && showsTimer(item)) : undefined
  if (session && !habit) setSession(null)

  useEffect(() => {
    saveTimer(session)
  }, [session])

  useEffect(() => {
    const reload = (event: StorageEvent) => {
      if (event.key === TIMER_KEY) setSession(loadTimer())
    }
    addEventListener('storage', reload)
    return () => removeEventListener('storage', reload)
  }, [])

  return {
    session: habit ? session : null,
    habit,
    start: (habitId: string) => setSession(startTimer(habitId, Date.now())),
    pause: () => setSession(session && pauseTimer(session, Date.now())),
    resume: () => setSession(session && resumeTimer(session, Date.now())),
    end: () => setSession(null),
  }
}
