import { formatHabitAmount } from '../domain/habits'
import { currentLocale, formatNumber, MinusIcon, PlusIcon, TickIcon } from '@essentia/ui'
import { t } from '../locale'
import { CategoryMarker } from './CategoryMarker'
import { controlId, describeDays, editId, statsId, isDone, isNumeric, MAX_AMOUNT, MILESTONES, progressOf, stepId, streaks, type Habit, type Progress } from '../domain/habits'

interface HabitRowProps {
  habit: Habit
  today: string
  onToggle: (id: string) => void
  onOpenLog: (habit: Habit) => void
  /** One unit more (1) or less (-1) on today's total. */
  onStep: (habit: Habit, step: 1 | -1) => void
  onShowStats: (habit: Habit) => void
  onEdit: (habit: Habit) => void
  onDelete: (id: string) => void
}

export function HabitRow({ habit, today, onToggle, onOpenLog, onStep, onShowStats, onEdit, onDelete }: HabitRowProps) {
  const nameId = `habit-${habit.id}-name`
  const done = isDone(habit, today)
  const { current } = streaks(habit, today)
  const numeric = isNumeric(habit)
  const progress = progressOf(habit, today)
  const logged = habit.log[today] ?? 0

  return (
    <li className={`habit${done ? ' habit--done' : ''}`} data-motion-item={habit.id}>
      <span className="habit__dot">
        <CategoryMarker category={habit.category} />
      </span>
      <div className="habit__body">
        <p id={nameId} className="habit__name">
          {habit.name}
        </p>
        <p className="habit__meta">
          <span>{habit.category}</span>
          {habit.days.length > 0 && <span>{describeDays(habit.days)}</span>}
          {numeric && <span className="habit__amount">{amountToday(habit, today)}</span>}
          {current > 0 && (
            <span className="habit__streak">
              {t(current === 1 || currentLocale() === 'en-GB' ? '{count} day streak' : '{count} days streak', { count: formatNumber(current) })}{MILESTONES.includes(current) && t(' · milestone')}
            </span>
          )}
        </p>
        <div className="habit__actions">
          <button id={statsId(habit)} type="button" className="habit__action" onClick={() => onShowStats(habit)}>{t("Stats")}<span className="visually-hidden">{t(' for “{name}”', { name: habit.name })}</span>
          </button>
          <button id={editId(habit)} type="button" className="habit__action" onClick={() => onEdit(habit)}>{t("Edit")}<span className="visually-hidden"> “{habit.name}”</span>
          </button>
          <button type="button" className="habit__action" onClick={() => onDelete(habit.id)}>{t("Delete")}<span className="visually-hidden"> “{habit.name}”</span>
          </button>
        </div>
      </div>
      {numeric ? (
        <div className="habit__stepper">
          <button
            id={stepId(habit, -1)}
            type="button"
            className="habit__step"
            disabled={logged === 0}
            onClick={() => onStep(habit, -1)}
          >
            <MinusIcon />
            <span className="visually-hidden">{t('One less for “{name}” ({unit})', { unit: habit.unit, name: habit.name })}</span>
          </button>
          <button
            id={controlId(habit)}
            type="button"
            className={`habit__log habit__log--${progress}`}
            aria-haspopup="dialog"
            onClick={() => onOpenLog(habit)}
          >
            <span className="habit__figure" aria-hidden="true">{figure(habit, logged)}</span>
            <span className="visually-hidden habit__log-label">{logLabel(habit, today, progress)}</span>
          </button>
          <button id={stepId(habit, 1)} type="button" className="habit__step" disabled={logged >= MAX_AMOUNT} onClick={() => onStep(habit, 1)}>
            <PlusIcon />
            <span className="visually-hidden">{t('One more for “{name}” ({unit})', { unit: habit.unit, name: habit.name })}</span>
          </button>
        </div>
      ) : (
        <span className="habit__toggle">
          <input
            id={controlId(habit)}
            type="checkbox"
            className="habit__check"
            checked={done}
            onChange={() => onToggle(habit.id)}
            aria-labelledby={nameId}
          />
          <TickIcon />
        </span>
      )}
    </li>
  )
}

/** "5/8" between the steppers, or "5" without a target. */
function figure(habit: Habit, logged: number): string {
  const amount = formatHabitAmount(logged)
  return habit.target === null ? amount : `${amount}/${formatHabitAmount(habit.target)}`
}

/** "3 / 5 km", or "3 km" without a target. */
function amountToday(habit: Habit, today: string): string {
  const logged = formatHabitAmount(habit.log[today] ?? 0)
  return habit.target === null
    ? `${logged} ${habit.unit}`
    : `${logged} / ${formatHabitAmount(habit.target)} ${habit.unit}`
}

/** The check's name states the habit and today's progress, so the state never rests on the glyph alone. */
function logLabel(habit: Habit, today: string, progress: Progress): string {
  const action = t('Log {unit} for “{name}”', { unit: habit.unit, name: habit.name })
  if (progress === 'none') return `${action}, ${t('nothing logged today')}`
  const state = habit.target === null ? t('logged') : t(progress === 'done' ? 'target met' : 'below target')
  return `${action}, ${amountToday(habit, today)} ${t('today')}, ${state}`
}
