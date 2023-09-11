import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Checkbox, currentLocale, formatNumber, MinusIcon, MoreIcon, PlusIcon, TimerIcon } from '@essentia/ui'
import { t } from '../../locale'
import { CategoryMarker } from '../common/CategoryMarker'
import {
  controlId,
  dailyTarget,
  describeSchedule,
  describeTags,
  editId,
  formatHabitAmount,
  isDone,
  isNumeric,
  logId,
  MAX_AMOUNT,
  MILESTONES,
  periodOf,
  periodProgress,
  progressOf,
  showsTimer,
  statsId,
  stepId,
  streaks,
  timerId,
  streakUnit,
  type Habit,
  type Progress,
} from '../../domain/habits'

/** What a streak counts, and how a screen reader says it (en-GB keeps the singular, "5 day streak"). */
const STREAK_TEXT = {
  d: { short: 'd', one: '{count} day streak', many: '{count} days streak' },
  wk: { short: 'wk', one: '{count} week streak', many: '{count} weeks streak' },
  mo: { short: 'mo', one: '{count} month streak', many: '{count} months streak' },
} as const

interface HabitRowProps {
  habit: Habit
  today: string
  /** Checks a yes/no habit in, or fills an amount to its goal; either clears when done. */
  onToggle: (habit: Habit) => void
  onOpenLog: (habit: Habit) => void
  /** One unit more (1) or less (-1) on today's total. */
  onStep: (habit: Habit, step: 1 | -1) => void
  onShowStats: (habit: Habit) => void
  onEdit: (habit: Habit) => void
  onDelete: (id: string) => void
  /** The habit being timed, if any: one timer runs at a time. */
  timing: Habit | undefined
  /** Starts this habit's timer, or opens it when it is already running. */
  onTimer: (habit: Habit) => void
}

/**
 * Today's row: the 24 px check (hatched for part of an amount), the name that
 * opens the habit's stats, the amount between its steppers, and the streak.
 */
export function HabitRow({ habit, today, onToggle, onOpenLog, onStep, onShowStats, onEdit, onDelete, timing, onTimer }: HabitRowProps) {
  const done = isDone(habit, today)
  const { current } = streaks(habit, today)
  const numeric = isNumeric(habit)
  const progress = progressOf(habit, today)
  const logged = habit.log[today] ?? 0
  const target = dailyTarget(habit)
  const unit = streakUnit(habit)
  const streakText = STREAK_TEXT[unit]
  const periodic = periodOf(habit) !== 'day'
  // Below 768 px Edit and Delete sit behind the More button (CSS hides the
  // button above that, and the actions below it until opened).
  const [menuOpen, setMenuOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const actionsId = useId()

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !menuOpen) return
    event.stopPropagation()
    setMenuOpen(false)
    moreRef.current?.focus()
  }

  return (
    <li className={`habit${done ? ' habit--done' : ''}${menuOpen ? ' habit--menu' : ''}`} data-motion-item={habit.id} onKeyDown={closeOnEscape}>
      <Checkbox
        id={controlId(habit)}
        className="habit__check"
        checked={done}
        progress={target ? logged / target : 0}
        onChange={() => onToggle(habit)}
        {...(numeric
          ? { 'aria-label': `${habit.name}, ${amountToday(habit, today)} ${t('today')}` }
          : { 'aria-labelledby': statsId(habit) })}
      />
      <div className="habit__body">
        <button id={statsId(habit)} type="button" className="habit__name" onClick={() => onShowStats(habit)}>
          {habit.name}
        </button>
        <p className="habit__meta">
          <CategoryMarker category={habit.category} />
          <span>{habit.category}</span>
          <span>{describeSchedule(habit)}</span>
          {describeTags(habit) && <span>{describeTags(habit)}</span>}
        </p>
        <div id={actionsId} className="habit__actions">
          <button id={editId(habit)} type="button" className="habit__action" onClick={() => onEdit(habit)}>{t("Edit")}<span className="visually-hidden"> “{habit.name}”</span>
          </button>
          <button type="button" className="habit__action" onClick={() => onDelete(habit.id)}>{t("Delete")}<span className="visually-hidden"> “{habit.name}”</span>
          </button>
        </div>
      </div>
      {(numeric || periodic) && (
        <div className="habit__progress">
          {numeric && (
            <div className="habit__stepper">
              <button id={stepId(habit, -1)} type="button" className="habit__step" disabled={logged === 0} onClick={() => onStep(habit, -1)}>
                <MinusIcon />
                <span className="visually-hidden">{t('One less for “{name}” ({unit})', { unit: habit.unit, name: habit.name })}</span>
              </button>
              <button id={logId(habit)} type="button" className="habit__log" aria-haspopup="dialog" onClick={() => onOpenLog(habit)}>
                <span className="habit__amount" aria-hidden="true">
                  <span className="habit__figure">{figureToday(habit, today)}</span>{' '}
                  <span className="habit__unit">{habit.unit}</span>
                </span>
                <span className="visually-hidden habit__log-label">{logLabel(habit, today, progress)}</span>
              </button>
              <button id={stepId(habit, 1)} type="button" className="habit__step" disabled={logged >= MAX_AMOUNT} onClick={() => onStep(habit, 1)}>
                <PlusIcon />
                <span className="visually-hidden">{t('One more for “{name}” ({unit})', { unit: habit.unit, name: habit.name })}</span>
              </button>
              {showsTimer(habit) && <TimerButton habit={habit} timing={timing} onTimer={onTimer} />}
            </div>
          )}
          {periodic && <p className="habit__period">{periodText(habit, today)}</p>}
        </div>
      )}
      <button ref={moreRef} type="button" className="habit__more" aria-expanded={menuOpen} aria-controls={actionsId} onClick={() => setMenuOpen((open) => !open)}>
        <MoreIcon />
        <span className="visually-hidden">{t('More actions for “{name}”', { name: habit.name })}</span>
      </button>
      <p className="habit__streak">
        <span aria-hidden="true">{formatNumber(current)}<span className="habit__streak-unit">{t(streakText.short)}</span></span>
        <span className="visually-hidden">
          {t(current === 1 || currentLocale() === 'en-GB' ? streakText.one : streakText.many, { count: formatNumber(current) })}
          {unit === 'd' && MILESTONES.includes(current) && t(' · milestone')}
        </span>
      </p>
    </li>
  )
}

/** Starts or opens the habit's timer; while another habit is timed it is off, but focusable so it can say which. */
function TimerButton({ habit, timing, onTimer }: Pick<HabitRowProps, 'habit' | 'timing' | 'onTimer'>) {
  const busy = timing !== undefined && timing.id !== habit.id
  const label = busy
    ? t('A timer is running for “{name}”', { name: timing.name })
    : t(timing ? 'Open the timer for “{name}”' : 'Start a timer for “{name}”', { name: habit.name })
  return (
    <button id={timerId(habit)} type="button" className={`habit__step habit__timer${timing?.id === habit.id ? ' habit__step--timing' : ''}`}
      aria-haspopup="dialog" aria-disabled={busy} title={busy ? label : undefined} onClick={() => busy || onTimer(habit)}>
      <TimerIcon />
      <span className="visually-hidden">{label}</span>
    </button>
  )
}

/**
 * "1 of 3 this week", "2 of 4 this month", or for a weekly amount "12 of 20 this week".
 * A count stops at its goal ("4 of 4", not "6 of 4"); an amount past it still reads true.
 */
function periodText(habit: Habit, today: string): string {
  const { done, goal } = periodProgress(habit, today)
  const shown = isNumeric(habit) ? done : Math.min(done, goal)
  const counts = { done: formatHabitAmount(shown), due: formatHabitAmount(goal) }
  return t(periodOf(habit) === 'month' ? '{done} of {due} this month' : '{done} of {due} this week', counts)
}

/** "3 / 5", or "3" without a daily target. */
function figureToday(habit: Habit, today: string): string {
  const logged = formatHabitAmount(habit.log[today] ?? 0)
  const target = dailyTarget(habit)
  return target === null ? logged : `${logged} / ${formatHabitAmount(target)}`
}

/** "3 / 5 km", or "3 km" without a daily target. */
function amountToday(habit: Habit, today: string): string {
  return `${figureToday(habit, today)} ${habit.unit}`
}

/** The log button's name states the habit and today's progress, so the state never rests on the glyph alone. */
function logLabel(habit: Habit, today: string, progress: Progress): string {
  const action = t('Log {unit} for “{name}”', { unit: habit.unit, name: habit.name })
  if (progress === 'none') return `${action}, ${t('nothing logged today')}`
  const state = dailyTarget(habit) === null ? t('logged') : t(progress === 'done' ? 'target met' : 'below target')
  return `${action}, ${amountToday(habit, today)} ${t('today')}, ${state}`
}
