import { ChevronLeftIcon, ChevronRightIcon, formatNumber, IconButton, TitleRow } from '@essentia/ui'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { t } from '../../locale'
import { useKeyHint } from '../../hooks/useShortcuts'
import { EARLIER_ID, LATER_ID } from '../../domain/views'
import { describeSchedule, formatHabitAmount, isNumeric, statsId, type Habit } from '../../domain/habits'
import { firstYear, habitHeat, percent, tally as habitTally, yearDays, yearHeat, yearWeeks, type HabitHeatDay } from '../../domain/stats'
import { CategoryMarker } from '../common/CategoryMarker'
import { openFromRow } from '../common/rowOpen'
import { UnitLine } from '../common/UnitText'
import { HeatGrid, Legend, MonthTable } from './HeatGrid'
import { amountExtra, monthName } from './heatText'
import { PeriodNow } from './PeriodNow'

interface YearViewProps {
  habits: Habit[]
  today: string
  onShowStats: (habit: Habit) => void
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

/** "12 days done · 80% of due days", or an amount's total for the year. */
function habitSummary(habit: Habit, days: HabitHeatDay[], year: number, today: string) {
  const tally = habitTally(habit, `${year}-01-01`, today, `${year}-12-31`)
  const rate = percent(tally)
  const lead = isNumeric(habit)
    ? <UnitLine figure={formatHabitAmount(days.reduce((sum, item) => sum + item.value, 0))} unit={habit.unit} />
    : t(tally.done === 1 ? '{count} day done' : '{count} days done', { count: formatNumber(tally.done) })
  return { lead, rate: rate === null ? t('Nothing due') : t('{rate}% of due days', { rate: formatNumber(rate) }) }
}

function HabitYear({ habit, year, today, onShowStats }: { habit: Habit; year: number; today: string; onShowStats: (habit: Habit) => void }) {
  const days = habitHeat(habit, yearDays(year), today)
  const { lead, rate } = habitSummary(habit, days, year, today)
  return (
    <li className="year-habit" onClick={(event) => openFromRow(event, () => onShowStats(habit))}>
      <span className="year-habit__who">
        <button id={statsId(habit)} type="button" className="week__name" onClick={() => onShowStats(habit)}>
          <CategoryMarker category={habit.category} />
          {habit.name}
          <span className="visually-hidden">{t(', open its page')}</span>
        </button>
        <span className="week__schedule">{describeSchedule(habit)}</span>
      </span>
      <HeatGrid weeks={yearWeeks(year)} days={days} today={today} small />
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
  const hint = useKeyHint()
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
        <PeriodNow label={t('This year')} hidden={year === current} onClick={() => show(current)} />
        <IconButton ref={earlier} id={EARLIER_ID} label={t('Earlier')} {...hint('earlier', t('Earlier'))} icon={<ChevronLeftIcon />} disabled={year <= first} onClick={() => show(year - 1)} />
        <IconButton ref={later} id={LATER_ID} label={t('Later')} {...hint('later', t('Later'))} icon={<ChevronRightIcon />} disabled={year >= current} onClick={() => show(year + 1)} />
      </TitleRow>
      <section className="year" aria-labelledby="year-all-title">
        <div className="year__header">
          <h2 id="year-all-title" className="year__title">{t('All habits')}</h2>
          <span className="label">{t('Share of due habits done each day')}</span>
        </div>
        <div className="year__map">
          <MonthLabels year={year} />
          <HeatGrid weeks={yearWeeks(year)} days={all} today={today} />
        </div>
        <MonthTable days={all} caption={t('Due habits done each month, {year}', { year: String(year) })} extra={{ label: t('Days with every habit done'), cell: ({ full }) => formatNumber(full) }} />
        <Legend />
      </section>
      <section className="year" aria-labelledby="year-each-title">
        <h2 id="year-each-title" className="year__title year__title--ruled">{t('Each habit')}</h2>
        <ul className="year-habits">
          {habits.map((habit) => <HabitYear key={habit.id} habit={habit} year={year} today={today} onShowStats={onShowStats} />)}
        </ul>
        {habits.length > 0 && <Legend binary={!habits.some(isNumeric)} />}
      </section>
    </>
  )
}
