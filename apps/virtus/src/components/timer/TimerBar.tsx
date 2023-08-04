import { t } from '../../locale'
import { TimerIcon } from '@essentia/ui'
import type { Habit } from '../../domain/habits'
import { elapsedOf, formatClock, type TimerSession } from '../../domain/timer'
import { useNow } from '../../hooks/useNow'

export const TIMER_BAR_ID = 'timer-bar-open'

interface TimerBarProps {
  habit: Habit
  session: TimerSession
  onOpen: () => void
}

/** Today's reminder of a session left running (or paused) with its dialog closed. */
export function TimerBar({ habit, session, onOpen }: TimerBarProps) {
  const now = useNow(session.since !== null)
  return (
    <div className="sync-notice timer-bar">
      <span className="timer-bar__text">
        <TimerIcon />
        <span className="timer-bar__name">{habit.name}</span>
        <span className="timer-bar__clock">{formatClock(elapsedOf(session, now))}</span>
        {session.since === null && <span>{t('Paused')}</span>}
      </span>
      <button id={TIMER_BAR_ID} type="button" className="undo__button" aria-haspopup="dialog" onClick={onOpen}>
        {t('Open timer')}<span className="visually-hidden"> “{habit.name}”</span>
      </button>
    </div>
  )
}
