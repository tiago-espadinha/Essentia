import { t } from '../../locale'
import { Dialog } from '@essentia/ui'
import { addAmount, dailyTarget, describeTags, formatHabitAmount, MAX_AMOUNT, timerUnitOf, type Habit } from '../../domain/habits'
import { amountOf, elapsedOf, formatClock, minutesOf, type TimerSession } from '../../domain/timer'
import { useNow } from '../../hooks/useNow'

interface TimerDialogProps {
  habit: Habit
  session: TimerSession
  today: string
  returnFocusId: string
  onPause: () => void
  onResume: () => void
  /** Ends the session, logging today's new total. */
  onStop: (total: number) => void
  onDiscard: () => void
  /** Closes the dialog; the session goes on. */
  onClose: () => void
}

const RING = 2 * Math.PI * 100

/** A minute or hour habit's running session: the clock, what Stop will log, and the session's controls. */
export function TimerDialog({ habit, session, today, returnFocusId, onPause, onResume, onStop, onDiscard, onClose }: TimerDialogProps) {
  const running = session.since !== null
  const now = useNow(running)
  const logged = habit.log[today] ?? 0
  const addedAt = (at: number) => amountOf(minutesOf(session, at), timerUnitOf(habit.unit)!)
  const totalAt = (at: number) => Math.min(MAX_AMOUNT, addAmount(logged, addedAt(at)))
  const minutes = minutesOf(session, now)
  const added = addedAt(now)
  const total = totalAt(now)
  const target = dailyTarget(habit)
  const amount = (value: number) => `${formatHabitAmount(value)} ${habit.unit}`
  const meta = [habit.category, describeTags(habit)].filter(Boolean).join(' · ')

  return (
    <Dialog title={habit.name} titleId="timer-title" returnFocusId={returnFocusId} onClose={onClose}>
      <div className={`dialog__body timer${running ? '' : ' timer--paused'}`}>
        <p className="timer__meta">{meta}</p>
        <div className="timer__face">
          <svg className="timer__ring" viewBox="0 0 220 220" aria-hidden="true">
            <circle className="timer__track" cx="110" cy="110" r="100" />
            {target !== null && (
              <circle className="timer__fill" cx="110" cy="110" r="100" transform="rotate(-90 110 110)"
                strokeDasharray={`${(Math.min(1, total / target) * RING).toFixed(1)} ${RING.toFixed(1)}`} />
            )}
          </svg>
          <div>
            <div className="timer__clock" role="timer">{formatClock(elapsedOf(session, now))}</div>
            <p className="timer__status" aria-live="polite">{t(running ? 'Running' : 'Paused')}</p>
          </div>
        </div>
        <p className="timer__summary">
          {t('Already logged today: {amount}.', { amount: amount(logged) })}
          {target !== null && ` ${t('Goal: {amount}.', { amount: amount(target) })}`}
          <br />
          {t('Stopping adds {added}, making {total}.', { added: amount(added), total: amount(total) })}
        </p>
        <div className="timer__controls">
          <button type="button" className="button-ghost" data-autofocus onClick={running ? onPause : onResume}>
            {t(running ? 'Pause' : 'Resume')}
          </button>
          {/* Stays focusable under half a minute, so the note below explains why it does nothing yet. The
              amount is read again on the press, as a background tab ticks late. */}
          <button type="button" className="button-primary" aria-disabled={minutes < 1} aria-describedby={minutes < 1 ? 'timer-wait' : undefined}
            onClick={() => minutesOf(session, Date.now()) >= 1 && onStop(totalAt(Date.now()))}>
            {t('Stop and log {amount}', { amount: amount(added) })}
          </button>
        </div>
        {minutes < 1 && <p id="timer-wait" className="timer__note">{t('Stop logs to the nearest minute, from half a minute.')}</p>}
        <button type="button" className="timer__discard" onClick={onDiscard}>{t('Discard this session')}</button>
        <p className="timer__note">{t('The timer keeps running if you close this; a bar on Today shows it.')}</p>
      </div>
    </Dialog>
  )
}
