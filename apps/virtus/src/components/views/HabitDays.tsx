import { formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import { type Habit } from '../../domain/habits'
import { habitMonths } from '../../domain/month'
import { CategoryMarker } from '../common/CategoryMarker'

interface HabitDaysProps {
  habits: Habit[]
  month: string
  today: string
  /** The month as the title row names it. */
  title: string
}

/** Each habit across the month, a square a day; the squares are drawn for sight, the count says the same. */
export function HabitDays({ habits, month, today, title }: HabitDaysProps) {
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
            <tr key={habit.id}>
              <th scope="row" className="habit-days__habit">
                <CategoryMarker category={habit.category} />
                {habit.name}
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
