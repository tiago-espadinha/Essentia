import { formatDate, formatNumber } from '@essentia/ui'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { t } from '../locale'
import { describeDays, formatHabitAmount, isNumeric, MAX_AMOUNT, parseAmount, startOf, statsId, weekdayOf, WEEKDAY_NAMES, type Habit } from '../domain/habits'
import { dailyDone, weekCell, weekPercent, weekTotal, type WeekCell } from '../domain/week'
import { CategoryMarker } from './CategoryMarker'

interface WeekTableProps {
  habits: Habit[]
  days: string[]
  today: string
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onShowStats: (habit: Habit) => void
}

const WEEK_ERROR_ID = 'week-error'
const TICK = 'M4 10.6C5.4 11.7 6.6 13.1 7.6 15C9.8 10.4 12.6 6.6 17.2 3.2'

const longDay = (day: string) => formatDate(new Date(`${day}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })
/** An amount as it is typed back: no grouping, so parseAmount reads it again. */
const typed = (value: number) => formatNumber(value, { useGrouping: false, maximumFractionDigits: 2 })

function cellLabel(habit: Habit, cell: WeekCell) {
  const parts = [t('{name}, {day}', { name: habit.name, day: longDay(cell.day) })]
  if (isNumeric(habit)) parts.push(`(${habit.unit})`)
  if (cell.later) parts.push(t('upcoming'))
  else if (cell.off) parts.push(t('not scheduled'))
  return parts.join(' ')
}

function stateClass(cell: WeekCell) {
  return ['week-cell', `week-cell--${cell.later ? 'later' : cell.progress}`, cell.off && 'week-cell--off'].filter(Boolean).join(' ')
}

interface AmountCellProps {
  habit: Habit
  cell: WeekCell
  label: string
  invalid: boolean
  onLog: (value: number) => void
  onInvalid: (invalid: boolean) => void
}

/** Typed in place: Enter or leaving the cell saves, Escape puts the saved amount back, empty clears the day. */
function AmountCell({ habit, cell, label, invalid, onLog, onInvalid }: AmountCellProps) {
  const saved = habit.log[cell.day] ?? 0
  const [draft, setDraft] = useState<string | null>(null)
  const share = habit.target === null ? 0 : Math.min(saved / habit.target, 1)

  function save() {
    if (draft === null) return
    setDraft(null)
    const text = draft.trim()
    const value = text === '' ? 0 : parseAmount(text)
    onInvalid(value === null)
    if (value !== null && value !== saved) onLog(value)
  }

  function key(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') save()
    if (event.key === 'Escape' && draft !== null) {
      event.stopPropagation()
      setDraft(null)
      onInvalid(false)
    }
  }

  return (
    <span className={stateClass(cell)} style={cell.progress === 'partial' ? { '--week-share': share } as CSSProperties : undefined}>
      <input
        className="week-cell__input"
        value={draft ?? (saved > 0 ? typed(saved) : '')}
        placeholder={cell.off ? '–' : undefined}
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? WEEK_ERROR_ID : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={key}
      />
    </span>
  )
}

function CheckCell({ cell, label, onToggle }: { cell: WeekCell; label: string; onToggle: () => void }) {
  const done = cell.progress === 'done'
  return (
    <button type="button" className={stateClass(cell)} aria-label={label} aria-pressed={done} onClick={onToggle}>
      {done ? (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d={TICK} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : cell.off && <span aria-hidden="true">–</span>}
    </button>
  )
}

function totalText(habit: Habit, days: string[], start: string): [string, string] {
  const total = weekTotal(habit, days, start)
  if (total.kind === 'amount') {
    const sub = total.target === null ? t('this week') : t('goal {target} a day', { target: formatHabitAmount(total.target) })
    return [`${formatHabitAmount(total.total)} ${habit.unit}`, sub]
  }
  const counts = { done: formatNumber(total.done), due: formatNumber(total.due) }
  if (total.due === 0) return ['—', total.everyDay ? t('days done') : t('this week')]
  return total.everyDay ? [`${counts.done}/${counts.due}`, t('days done')] : [t('{done} of {due}', counts), t('this week')]
}

interface WeekRowProps {
  habit: Habit
  days: string[]
  today: string
  invalidDay: string | null
  onToggle: (day: string) => void
  onLog: (day: string, value: number) => void
  onInvalid: (day: string, invalid: boolean) => void
  onShowStats: () => void
}

/** A habit's week: its name and schedule, a cell per day, then its total. */
function WeekRow({ habit, days, today, invalidDay, onToggle, onLog, onInvalid, onShowStats }: WeekRowProps) {
  const start = startOf(habit)
  const [total, sub] = totalText(habit, days, start)
  return (
    <tr>
      <th scope="row" className="week__habit">
        <span className="week__habit-inner">
          <CategoryMarker category={habit.category} />
          <span className="week__who">
            <button id={statsId(habit)} type="button" className="week__name" onClick={onShowStats}>
              {habit.name}
              <span className="visually-hidden">{t(', show stats')}</span>
            </button>
            <span className="week__schedule">{describeDays(habit.days)}</span>
          </span>
        </span>
      </th>
      {days.map((day) => {
        const cell = weekCell(habit, day, today, start)
        const label = cellLabel(habit, cell)
        return (
          <td key={day} className="week__cell">
            {cell.later ? (
              <span className={stateClass(cell)}><span className="visually-hidden">{label}</span></span>
            ) : isNumeric(habit) ? (
              <AmountCell habit={habit} cell={cell} label={label} invalid={invalidDay === day}
                onLog={(value) => onLog(day, value)} onInvalid={(bad) => onInvalid(day, bad)} />
            ) : (
              <CheckCell cell={cell} label={label} onToggle={() => onToggle(day)} />
            )}
          </td>
        )
      })}
      <td className="week__total">
        <span className="week__figure">{total}</span>
        <span className="week__sub">{sub}</span>
      </td>
    </tr>
  )
}

/** Daily habits done per day, and the week's percentage. */
function WeekFoot({ habits, days, today }: { habits: Habit[]; days: string[]; today: string }) {
  const rate = weekPercent(habits, days[0], today)
  return (
    <tfoot>
      <tr>
        <th scope="row" className="week__habit">{t('Daily habits done')}</th>
        {dailyDone(habits, days, today).map((tally, index) => (
          <td key={days[index]} className="week__figure">{tally && `${formatNumber(tally.done)}/${formatNumber(tally.due)}`}</td>
        ))}
        <td className="week__total week__figure">{rate === null ? '—' : `${formatNumber(rate)}%`}</td>
      </tr>
    </tfoot>
  )
}

/** Every cell of the week can be set, cleared or typed, past weeks too; later days cannot. */
export function WeekTable({ habits, days, today, onToggle, onLog, onShowStats }: WeekTableProps) {
  // The cell holding an amount that could not be read.
  const [invalid, setInvalid] = useState<{ id: string; day: string } | null>(null)

  function markInvalid(id: string, day: string, bad: boolean) {
    setInvalid((current) => (bad ? { id, day } : current?.id === id && current.day === day ? null : current))
  }

  return (
    <>
      {/* Above the table, so it shows on a phone too, where the table runs past the screen. */}
      {invalid && (
        <p id={WEEK_ERROR_ID} className="field-error week__error" role="alert">
          {t('Use a number from {min} to {max}. The saved amount was kept.', { min: formatNumber(0.01), max: formatNumber(MAX_AMOUNT) })}
        </p>
      )}
      <div className="week-scroll" role="region" aria-label={t('Week editor')} tabIndex={0}>
        <table className="week">
          <caption className="visually-hidden">{t('Habits by day, {start} to {end}', { start: longDay(days[0]), end: longDay(days[6]) })}</caption>
          <thead>
            <tr>
              <th scope="col" className="week__habit">{t('Habit')}</th>
              {days.map((day) => {
                const name = t(WEEKDAY_NAMES[weekdayOf(day)])
                return (
                  <th key={day} scope="col" className="week__day" aria-current={day === today ? 'date' : undefined}>
                    <abbr title={name} aria-label={name}>{t(WEEKDAY_NAMES[weekdayOf(day)].slice(0, 3))}</abbr>
                    <span className="week__date">{formatNumber(Number(day.slice(8)))}</span>
                  </th>
                )
              })}
              <th scope="col" className="week__total">{t('Week')}</th>
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => (
              <WeekRow key={habit.id} habit={habit} days={days} today={today}
                invalidDay={invalid?.id === habit.id ? invalid.day : null}
                onToggle={(day) => onToggle(habit.id, day)}
                onLog={(day, value) => onLog(habit.id, day, value)}
                onInvalid={(day, bad) => markInvalid(habit.id, day, bad)}
                onShowStats={() => onShowStats(habit)} />
            ))}
          </tbody>
          <WeekFoot habits={habits} days={days} today={today} />
        </table>
      </div>
    </>
  )
}
