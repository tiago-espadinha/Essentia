import { formatNumber } from '@essentia/ui'
import { useState, type ReactNode } from 'react'
import { t } from '../../locale'
import { describeSchedule, formatHabitAmount, isNumeric, startOf, statsId, weekdayOf, WEEKDAY_NAMES, type Habit } from '../../domain/habits'
import { dailyDone, weekCell, weekPercent, weekTotal } from '../../domain/week'
import { CategoryMarker } from '../common/CategoryMarker'
import { openFromRow } from '../common/rowOpen'
import { AmountCell, AmountError, CheckCell } from '../common/DayCells'
import { cellLabel, isLong, longDay, stateClass } from '../common/cellText'
import { UnitLine } from '../common/UnitText'

interface WeekTableProps {
  habits: Habit[]
  days: string[]
  today: string
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onShowStats: (habit: Habit) => void
}

const WEEK_ERROR_ID = 'week-error'

function totalText(habit: Habit, days: string[], start: string): [ReactNode, string] {
  const total = weekTotal(habit, days, start)
  if (total.kind === 'amount') {
    const sub = total.target === null ? t('this week') : t('goal {target} a day', { target: formatHabitAmount(total.target) })
    return [<UnitLine figure={formatHabitAmount(total.total)} unit={habit.unit} />, sub]
  }
  if (total.kind === 'week_amount') {
    return [<UnitLine figure={formatHabitAmount(total.total)} unit={habit.unit} />, t('goal {target} a week', { target: formatHabitAmount(total.goal) })]
  }
  if (total.kind === 'times') {
    const done = formatNumber(total.done)
    return [total.goal === null ? done : t('{done} of {due}', { done, due: formatNumber(total.goal) }), t('this week')]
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

/** A habit's week: its name and schedule, a cell per day, then its total. A click outside the cells opens its page. */
function WeekRow({ habit, days, today, invalidDay, onToggle, onLog, onInvalid, onShowStats }: WeekRowProps) {
  const start = startOf(habit)
  const [total, sub] = totalText(habit, days, start)
  // A day's cell edits it, padding included, so a near miss does not leave the week.
  return (
    <tr className="week__row" onClick={(event) => openFromRow(event, onShowStats, '.week__cell')}>
      <th scope="row" className="week__habit">
        <span className="week__habit-inner">
          <CategoryMarker category={habit.category} />
          <span className="week__who">
            <button id={statsId(habit)} type="button" className="week__name" onClick={onShowStats}>
              {habit.name}
              <span className="visually-hidden">{t(', open its page')}</span>
            </button>
            <span className="week__schedule">{describeSchedule(habit)}</span>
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
              <AmountCell habit={habit} cell={cell} label={label} invalid={invalidDay === day} errorId={WEEK_ERROR_ID}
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
        {dailyDone(habits, days, today).map((tally, index) => {
          const count = tally && `${formatNumber(tally.done)}/${formatNumber(tally.due)}`
          return <td key={days[index]} className="week__figure" data-long={isLong(count) || undefined}>{count}</td>
        })}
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
      {/* Between the strip and the table, outside the scrolling region. */}
      {invalid && <AmountError id={WEEK_ERROR_ID} />}
      <div className="week-scroll" role="region" aria-label={t('Week editor')} tabIndex={0}>
        <table className="week">
          <caption className="visually-hidden">{t('Habits by day, {start} to {end}', { start: longDay(days[0]), end: longDay(days[6]) })}</caption>
          <thead>
            <tr>
              <th scope="col" className="week__habit">{t('Habit')}</th>
              {days.map((day) => {
                const name = t(WEEKDAY_NAMES[weekdayOf(day)])
                const short = t(WEEKDAY_NAMES[weekdayOf(day)].slice(0, 3))
                return (
                  <th key={day} scope="col" className="week__day" aria-current={day === today ? 'date' : undefined}>
                    <abbr title={name} aria-label={name}>{short[0]}<span className="week__day-rest">{short.slice(1)}</span></abbr>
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
