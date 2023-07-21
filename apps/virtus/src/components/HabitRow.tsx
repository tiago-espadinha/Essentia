import { Checkbox, currentLocale, formatNumber, MinusIcon, PlusIcon } from '@essentia/ui'
import { t } from '../locale'
import { CategoryMarker } from './CategoryMarker'
import { controlId, describeDays, editId, formatHabitAmount, isDone, isNumeric, logId, MAX_AMOUNT, MILESTONES, progressOf, statsId, stepId, streaks, type Habit, type Progress } from '../domain/habits'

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
}

/**
 * Today's row: the 24 px check (hatched for part of an amount), the name that
 * opens the habit's stats, the amount between its steppers, and the streak.
 */
export function HabitRow({ habit, today, onToggle, onOpenLog, onStep, onShowStats, onEdit, onDelete }: HabitRowProps) {
  const done = isDone(habit, today)
  const { current } = streaks(habit, today)
  const numeric = isNumeric(habit)
  const progress = progressOf(habit, today)
  const logged = habit.log[today] ?? 0

  return (
    <li className={`habit${done ? ' habit--done' : ''}`} data-motion-item={habit.id}>
      <Checkbox
        id={controlId(habit)}
        className="habit__check"
        checked={done}
        progress={numeric && habit.target ? logged / habit.target : 0}
        onChange={() => onToggle(habit)}
        {...(numeric
          ? { 'aria-label': `${habit.name}, ${amountToday(habit, today)} ${t('today')}` }
          : { 'aria-labelledby': statsId(habit) })}
      />
      <div className="habit__body">
        <button id={statsId(habit)} type="button" className="habit__name" aria-haspopup="dialog" onClick={() => onShowStats(habit)}>
          {habit.name}
        </button>
        <p className="habit__meta">
          <CategoryMarker category={habit.category} />
          <span>{habit.category}</span>
          <span>{describeDays(habit.days)}</span>
        </p>
        <div className="habit__actions">
          <button id={editId(habit)} type="button" className="habit__action" onClick={() => onEdit(habit)}>{t("Edit")}<span className="visually-hidden"> “{habit.name}”</span>
          </button>
          <button type="button" className="habit__action" onClick={() => onDelete(habit.id)}>{t("Delete")}<span className="visually-hidden"> “{habit.name}”</span>
          </button>
        </div>
      </div>
      {numeric && (
        <div className="habit__stepper">
          <button id={stepId(habit, -1)} type="button" className="habit__step" disabled={logged === 0} onClick={() => onStep(habit, -1)}>
            <MinusIcon />
            <span className="visually-hidden">{t('One less for “{name}” ({unit})', { unit: habit.unit, name: habit.name })}</span>
          </button>
          <button id={logId(habit)} type="button" className="habit__log" aria-haspopup="dialog" onClick={() => onOpenLog(habit)}>
            <span className="habit__amount" aria-hidden="true">{amountToday(habit, today)}</span>
            <span className="visually-hidden habit__log-label">{logLabel(habit, today, progress)}</span>
          </button>
          <button id={stepId(habit, 1)} type="button" className="habit__step" disabled={logged >= MAX_AMOUNT} onClick={() => onStep(habit, 1)}>
            <PlusIcon />
            <span className="visually-hidden">{t('One more for “{name}” ({unit})', { unit: habit.unit, name: habit.name })}</span>
          </button>
        </div>
      )}
      <p className="habit__streak">
        {current > 0 && (
          <>
            <span aria-hidden="true">{formatNumber(current)}<span className="habit__streak-unit">{t('d')}</span></span>
            <span className="visually-hidden">
              {t(current === 1 || currentLocale() === 'en-GB' ? '{count} day streak' : '{count} days streak', { count: formatNumber(current) })}{MILESTONES.includes(current) && t(' · milestone')}
            </span>
          </>
        )}
      </p>
    </li>
  )
}

/** "3 / 5 km", or "3 km" without a target. */
function amountToday(habit: Habit, today: string): string {
  const logged = formatHabitAmount(habit.log[today] ?? 0)
  return habit.target === null
    ? `${logged} ${habit.unit}`
    : `${logged} / ${formatHabitAmount(habit.target)} ${habit.unit}`
}

/** The log button's name states the habit and today's progress, so the state never rests on the glyph alone. */
function logLabel(habit: Habit, today: string, progress: Progress): string {
  const action = t('Log {unit} for “{name}”', { unit: habit.unit, name: habit.name })
  if (progress === 'none') return `${action}, ${t('nothing logged today')}`
  const state = habit.target === null ? t('logged') : t(progress === 'done' ? 'target met' : 'below target')
  return `${action}, ${amountToday(habit, today)} ${t('today')}, ${state}`
}
