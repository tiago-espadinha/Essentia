import { formatNumber } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { shortDate } from '../../domain/habits'
import { heatMonths, type HeatDay } from '../../domain/stats'
import { monthName, type MonthRow } from './heatText'

function cellTitle(item: HeatDay) {
  const { done, due } = item.tally
  return due > 0 ? `${shortDate(item.day)}: ${t('{done} of {due}', { done: formatNumber(done), due: formatNumber(due) })}` : shortDate(item.day)
}

/** Days in Monday-first week columns, each shaded by its heat level; drawn for sight only. */
export function HeatGrid({ weeks, days, today, small = false, markToday = false }: { weeks: (string | null)[][]; days: HeatDay[]; today: string; small?: boolean; markToday?: boolean }) {
  const byDay = new Map(days.map((item) => [item.day, item]))
  return (
    <div className={small ? 'year-grid year-grid--small' : 'year-grid'} aria-hidden="true">
      {weeks.flat().map((day, index) => {
        const item = day && byDay.get(day)
        if (!item) return <span key={`pad-${index}`} className="year-grid__pad" />
        const later = item.day > today ? ' year-cell--later' : ''
        const now = markToday && item.day === today ? ' year-cell--today' : ''
        return <span key={item.day} className={`year-cell year-cell--${item.level ?? 'none'}${later}${now}`} title={small ? undefined : cellTitle(item)} />
      })}
    </div>
  )
}

/** A heatmap's text alternative: each month's due days done, and one more figure if given. */
export function MonthTable({ days, caption, extra }: { days: HeatDay[]; caption: string; extra?: { label: string; cell: (row: MonthRow) => ReactNode } }) {
  return (
    // Tables ignore the hidden class's size and overflow, so a wrapper hides it.
    <div className="visually-hidden">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t('Month')}</th>
            <th scope="col">{t('Done')}</th>
            {extra && <th scope="col">{extra.label}</th>}
          </tr>
        </thead>
        <tbody>
          {heatMonths(days).map((row) => (
            <tr key={row.month}>
              <th scope="row">{monthName(row.month, 'long')}</th>
              <td>{t('{done} of {due}', { done: formatNumber(row.tally.done), due: formatNumber(row.tally.due) })}</td>
              {extra && <td>{extra.cell(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The shades from less to more; a yes/no habit's grid has only two, so its legend names them. */
export function Legend({ note, binary = false }: { note?: string; binary?: boolean }) {
  const levels = binary ? ([0, 4] as const) : ([0, 1, 2, 3, 4] as const)
  return (
    <p className="year-legend" aria-hidden="true">
      {note && <span className="year-legend__note">{note}</span>}
      <span className="year-legend__scale">
        {binary ? t('Not done') : t('Less')}
        {levels.map((level) => <span key={level} className={`year-cell year-cell--${level}`} />)}
        {binary ? t('Done') : t('More')}
      </span>
    </p>
  )
}
