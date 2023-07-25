import { Button, ChevronLeftIcon, ChevronRightIcon, formatDate, formatNumber, IconButton, TitleRow } from '@essentia/ui'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { t } from '../locale'
import { describeDays, formatHabitAmount, isNumeric, shortDate, statsId, type Habit } from '../domain/habits'
import { firstYear, habitHeat, heatMonths, percent, sumTallies, yearDays, yearHeat, yearWeeks, type HabitHeatDay, type HeatDay } from '../domain/stats'
import { CategoryMarker } from './CategoryMarker'

interface YearViewProps {
  habits: Habit[]
  today: string
  onShowStats: (habit: Habit) => void
}

const monthName = (month: string, style: 'short' | 'long') => formatDate(new Date(`${month}-01T12:00:00`), { month: style })

function cellTitle(item: HeatDay) {
  const { done, due } = item.tally
  return due > 0 ? `${shortDate(item.day)}: ${t('{done} of {due}', { done: formatNumber(done), due: formatNumber(due) })}` : shortDate(item.day)
}

/** The year's days in Monday-first week columns, shaded as the heatmap shades them; drawn for sight only. */
function YearGrid({ year, days, today, small = false }: { year: number; days: HeatDay[]; today: string; small?: boolean }) {
  const byDay = new Map(days.map((item) => [item.day, item]))
  return (
    <div className={small ? 'year-grid year-grid--small' : 'year-grid'} aria-hidden="true">
      {yearWeeks(year).flat().map((day, index) => {
        const item = day && byDay.get(day)
        if (!item) return <span key={`pad-${index}`} className="year-grid__pad" />
        const later = item.day > today ? ' year-cell--later' : ''
        return <span key={item.day} className={`year-cell year-cell--${item.level ?? 'none'}${later}`} title={small ? undefined : cellTitle(item)} />
      })}
    </div>
  )
}

/** Short month names over the week column holding each month's first day. */
function MonthLabels({ year }: { year: number }) {
  const weeks = yearWeeks(year)
  return (
    <div className="year-months" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }} aria-hidden="true">
      {weeks.map((week, column) => {
        const first = week.find((day) => day?.endsWith('-01'))
        return first ? <span key={first} style={{ gridColumn: column + 1 }}>{monthName(first.slice(0, 7), 'short')}</span> : null
      })}
    </div>
  )
}

type MonthRow = ReturnType<typeof heatMonths>[number]

/** The grid's text alternative: each month's due days done, and one more figure if given. */
function MonthTable({ days, caption, extra }: { days: HeatDay[]; caption: string; extra?: { label: string; cell: (row: MonthRow) => string } }) {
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

/** An amount's total in each month of the given days. */
function amountExtra(habit: Habit, days: HabitHeatDay[]) {
  const totals = new Map<string, number>()
  for (const { day, value } of days) totals.set(day.slice(0, 7), (totals.get(day.slice(0, 7)) ?? 0) + value)
  return { label: t('Total'), cell: ({ month }: MonthRow) => `${formatHabitAmount(totals.get(month) ?? 0)} ${habit.unit}` }
}

function Legend({ note }: { note?: string }) {
  return (
    <p className="year-legend" aria-hidden="true">
      {note && <span className="year-legend__note">{note}</span>}
      {t('Less')}
      {([0, 1, 2, 3, 4] as const).map((level) => <span key={level} className={`year-cell year-cell--${level}`} />)}
      {t('More')}
    </p>
  )
}

/** "12 days done · 80% of due days", or an amount's total for the year. */
function habitSummary(habit: Habit, days: HabitHeatDay[]) {
  const tally = sumTallies(days.map((item) => item.tally))
  const rate = percent(tally)
  const lead = isNumeric(habit)
    ? `${formatHabitAmount(days.reduce((sum, item) => sum + item.value, 0))} ${habit.unit}`
    : t(tally.done === 1 ? '{count} day done' : '{count} days done', { count: formatNumber(tally.done) })
  return { lead, rate: rate === null ? t('Nothing due') : t('{rate}% of due days', { rate: formatNumber(rate) }) }
}

function HabitYear({ habit, year, today, onShowStats }: { habit: Habit; year: number; today: string; onShowStats: (habit: Habit) => void }) {
  const days = habitHeat(habit, yearDays(year), today)
  const { lead, rate } = habitSummary(habit, days)
  return (
    <li className="year-habit">
      <span className="year-habit__who">
        <button id={statsId(habit)} type="button" className="week__name" onClick={() => onShowStats(habit)}>
          <CategoryMarker category={habit.category} />
          {habit.name}
          <span className="visually-hidden">{t(', show stats')}</span>
        </button>
        <span className="week__schedule">{describeDays(habit.days)}</span>
      </span>
      <YearGrid year={year} days={days} today={today} small />
      <MonthTable days={days} caption={t('{name} by month, {year}', { name: habit.name, year: String(year) })}
        extra={isNumeric(habit) ? amountExtra(habit, days) : undefined} />
      <span className="year-habit__count">
        <span className="year-habit__lead">{lead}</span>
        <span className="label">{rate}</span>
      </span>
    </li>
  )
}

/** Any calendar year from the oldest habit's first to this one; the year is not stored. */
export function YearView({ habits, today, onShowStats }: YearViewProps) {
  const current = Number(today.slice(0, 4))
  const first = firstYear(habits, today)
  const [year, setYear] = useState(current)
  const earlier = useRef<HTMLButtonElement>(null)
  const later = useRef<HTMLButtonElement>(null)
  const all = yearHeat(habits, year, today)

  // As in Week and Month: an arrow that reaches its end hands focus to the other.
  function show(next: number) {
    flushSync(() => setYear(next))
    if (next === first) later.current?.focus()
    if (next === current) earlier.current?.focus()
  }

  return (
    <>
      <TitleRow title={String(year)}>
        {year !== current && <Button onClick={() => show(current)}>{t('This year')}</Button>}
        <IconButton ref={earlier} label={t('Earlier')} icon={<ChevronLeftIcon />} disabled={year <= first} onClick={() => show(year - 1)} />
        <IconButton ref={later} label={t('Later')} icon={<ChevronRightIcon />} disabled={year >= current} onClick={() => show(year + 1)} />
      </TitleRow>
      <section className="year" aria-labelledby="year-all-title">
        <div className="year__header">
          <h2 id="year-all-title" className="year__title">{t('All habits')}</h2>
          <span className="label">{t('Share of due habits done each day')}</span>
        </div>
        <div className="year__map">
          <MonthLabels year={year} />
          <YearGrid year={year} days={all} today={today} />
        </div>
        <MonthTable days={all} caption={t('Due habits done each month, {year}', { year: String(year) })} extra={{ label: t('Days with every habit done'), cell: ({ full }) => formatNumber(full) }} />
        <Legend />
      </section>
      <section className="year" aria-labelledby="year-each-title">
        <h2 id="year-each-title" className="year__title year__title--ruled">{t('Each habit')}</h2>
        <ul className="year-habits">
          {habits.map((habit) => <HabitYear key={habit.id} habit={habit} year={year} today={today} onShowStats={onShowStats} />)}
        </ul>
        {habits.some(isNumeric) && <Legend note={t('For amounts, darker means more logged.')} />}
      </section>
    </>
  )
}
