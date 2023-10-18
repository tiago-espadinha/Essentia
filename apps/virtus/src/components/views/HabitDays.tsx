import { formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import { type Habit } from '../../domain/habits'
import { habitMonths } from '../../domain/month'
import { openFromRow } from '../common/rowOpen'
import { CategoryMarker } from '../common/CategoryMarker'

interface HabitDaysProps {
  habits: Habit[]
  month: string
  today: string
  /** The month as the title row names it. */
  title: string
  onShowStats: (habit: Habit) => void
}

/** Each habit across the month, a square a day, a click on the row opening the habit; the squares are drawn for sight, the count says the same. */
export function HabitDays({ habits, month, today, title, onShowStats }: HabitDaysProps) {
  return (
    <section className="habit-days" aria-labelledby="habit-days-title">
      <h2 id="habit-days-title" className="habit-days__title">{t('Habits by day')}</h2>
      <table className="habit-days__table">
        <caption className="visually-hidden">{t('Due days done per habit, {month}', { month: title })}</caption>
        <thead className="visually-hidden">
          <tr>
            <th scope="col">{t('Habit')}</th>
            <th scope="col">{t('Days')}</th>
            <th scope="col">{t('Done')}</th>
          </tr>
        </thead>
        <tbody>
          {habitMonths(habits, month, today).map(({ habit, states, tally }) => (
            <tr key={habit.id} className="habit-days__row" onClick={(event) => openFromRow(event, () => onShowStats(habit))}>
              <th scope="row" className="habit-days__habit">
                <button type="button" className="week__name" onClick={() => onShowStats(habit)}>
                  <CategoryMarker category={habit.category} />
                  {habit.name}
                  <span className="visually-hidden">{t(', open its page')}</span>
                </button>
              </th>
              <td className="habit-days__strip">
                <span className="habit-days__days" aria-hidden="true">
                  {states.map((state, index) => <span key={index} className={`habit-days__day habit-days__day--${state}`} />)}
                </span>
              </td>
              <td className="habit-days__count">
                {tally.due === 0 ? '—' : t('{done} of {due}', { done: formatNumber(tally.done), due: formatNumber(tally.due) })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
