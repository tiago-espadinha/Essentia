import { Button, formatNumber, StatStrip } from '@essentia/ui'
import { t } from '../locale'
import { addDays, daysBetween, describeDays, formatHabitAmount, isNumeric, streaks, weekOf, type Habit } from '../domain/habits'
import { habitHeat, strength, weeklyTrend } from '../domain/stats'
import { CategoryMarker } from './CategoryMarker'
import { HabitHistory } from './HabitHistory'
import { HeatGrid, Legend, MonthTable } from './HeatGrid'
import { amountExtra } from './heatText'
import { TrendChart } from './TrendChart'

export const DETAIL_TITLE_ID = 'habit-detail-title'
export const DETAIL_EDIT_ID = 'habit-detail-edit'
const HEAT_WEEKS = 26

interface HabitDetailProps {
  habit: Habit
  today: string
  /** The tab the page was opened from, which the breadcrumb goes back to. */
  from: string
  onBack: () => void
  onEdit: () => void
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
}

const days = (count: number) => t(count === 1 ? 'day' : 'days')

/** "Health · Every day · 20 pages a day". */
function describe(habit: Habit) {
  const amount = habit.target === null ? habit.unit : t('{amount} {unit} a day', { amount: formatHabitAmount(habit.target), unit: habit.unit })
  return [habit.category, describeDays(habit.days), amount].filter(Boolean).join(' · ')
}

/** Streaks, strength and this week's figure, as the Stats tab shows its four. */
function figures(habit: Habit, today: string, thisWeek: number | null) {
  const { current, longest } = streaks(habit, today)
  const score = strength(habit, today)
  let week = { value: '–', caption: t('Nothing due yet') }
  if (thisWeek !== null) {
    week = isNumeric(habit)
      ? { value: formatHabitAmount(thisWeek), caption: t('{unit} a day', { unit: habit.unit }) }
      : { value: `${formatNumber(thisWeek)}%`, caption: t('of due days done') }
  }
  return [
    { label: t('Current streak'), value: formatNumber(current), caption: days(current) },
    { label: t('Best streak'), value: formatNumber(longest), caption: days(longest) },
    { label: t('Strength'), value: score === null ? '–' : formatNumber(score), caption: score === null ? t('Not enough days yet') : t('out of 100') },
    { label: t('This week'), ...week },
  ]
}

/** The last 26 weeks of one habit, Monday first, as in Year. */
function RecentHeat({ habit, today }: { habit: Habit; today: string }) {
  const first = weekOf(addDays(today, -7 * (HEAT_WEEKS - 1)))[0]
  const keys = daysBetween(first, addDays(first, 7 * HEAT_WEEKS - 1))
  const weeks = Array.from({ length: HEAT_WEEKS }, (_, index) => keys.slice(index * 7, index * 7 + 7))
  const heat = habitHeat(habit, keys, today)
  let note: string | undefined
  if (isNumeric(habit)) {
    note = habit.target === null
      ? t('Darker means more {unit}.', { unit: habit.unit })
      : t('Darker means more {unit}; pale squares are partial days.', { unit: habit.unit })
  }
  return (
    <section className="detail__section" aria-labelledby="heat-title">
      <h2 id="heat-title" className="detail__title detail__head">{t('Last {count} weeks', { count: formatNumber(HEAT_WEEKS) })}</h2>
      <HeatGrid weeks={weeks} days={heat} today={today} />
      <MonthTable days={heat} caption={t('{name} by month, last {count} weeks', { name: habit.name, count: formatNumber(HEAT_WEEKS) })}
        extra={isNumeric(habit) ? amountExtra(habit, heat) : undefined} />
      <Legend note={note} binary={!isNumeric(habit)} />
    </section>
  )
}

/** One habit's page in place of its tab: figures, trend, recent heatmap and editable history. */
export function HabitDetail({ habit, today, from, onBack, onEdit, onToggle, onLog }: HabitDetailProps) {
  const trend = weeklyTrend(habit, today)
  return (
    <article className="detail" aria-labelledby={DETAIL_TITLE_ID}>
      <nav className="detail__crumbs" aria-label={t('Breadcrumb')}>
        <button type="button" className="detail__back" aria-label={t('Back to {view}', { view: from })} onClick={onBack}>{from}</button>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{habit.name}</span>
      </nav>
      <div className="detail__top">
        <div className="detail__who">
          <h1 id={DETAIL_TITLE_ID} className="ui-title-row__title" tabIndex={-1}>{habit.name}</h1>
          <p className="detail__meta"><CategoryMarker category={habit.category} />{describe(habit)}</p>
        </div>
        <Button id={DETAIL_EDIT_ID} onClick={onEdit}>{t('Edit habit')}</Button>
      </div>
      <StatStrip label={t('Summary')} figures={figures(habit, today, trend.at(-1)?.value ?? null)} />
      <TrendChart habit={habit} weeks={trend} />
      <div className="detail__lower">
        <RecentHeat habit={habit} today={today} />
        <HabitHistory habit={habit} today={today} onToggle={onToggle} onLog={onLog} />
      </div>
    </article>
  )
}
