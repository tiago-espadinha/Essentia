import { currentLocale, formatNumber } from '@essentia/ui'
import { t } from '../../locale'

const format = (due: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${due}T00:00:00Z`).toLocaleDateString(currentLocale(), { ...options, timeZone: 'UTC' })

/** Seven columns: the weekday letter, the date and how many open tasks are due; screen readers get one sentence a day. */
export function NextDays({ days }: { days: { due: string; count: number }[] }) {
  return (
    <ul className="next-days">
      {days.map(({ due, count }) => (
        <li key={due} className="next-days__day">
          <span aria-hidden="true">{format(due, { weekday: 'narrow' })}</span>
          <span className="next-days__date" aria-hidden="true">{format(due, { day: 'numeric' })}</span>
          <span className="next-days__count" aria-hidden="true">{count > 0 && formatNumber(count)}</span>
          <span className="visually-hidden">
            {format(due, { weekday: 'long', day: 'numeric', month: 'long' })}
            {', '}
            {count === 0 ? t('No tasks') : t(count === 1 ? '{count} task' : '{count} tasks', { count: formatNumber(count) })}
          </span>
        </li>
      ))}
    </ul>
  )
}
