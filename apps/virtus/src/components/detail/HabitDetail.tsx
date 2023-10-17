import { BackIcon, Button, formatNumber, StatStrip } from '@essentia/ui'
import { t } from '../../locale'
import { addDays, dailyTarget, daysBetween, describeSchedule, describeTags, formatAverage, formatHabitAmount, isNumeric, periodOf, scheduleOf, streaks, streakUnit, weekOf, type Habit } from '../../domain/habits'
import { habitHeat, strength, weeklyTrend } from '../../domain/stats'
import { useState } from 'react'
import { useNarrow } from '../../hooks/useNarrow'
import { CategoryMarker } from '../common/CategoryMarker'
import { MoreMenu } from '../common/MoreMenu'
import { HabitHistory } from './HabitHistory'
import { UnitSentence } from '../common/UnitText'
import { HeatGrid, Legend, MonthTable } from '../views/HeatGrid'
import { amountExtra } from '../views/heatText'
import { TrendChart } from './TrendChart'

export const DETAIL_TITLE_ID = 'habit-detail-title'
export const DETAIL_EDIT_ID = 'habit-detail-edit'
const HEAT_WEEKS = 26

interface HabitDetailProps {
  habit: Habit
  today: string
  /** The tab the page was opened from, which the back link returns to. */
  from: string
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onNote: (id: string, day: string, text: string) => void
}

const STREAK_CAPTIONS = { d: ['day', 'days'], wk: ['week', 'weeks'], mo: ['month', 'months'] } as const

/** "Health · Every day · 20 pages a day · #morning"; a weekly amount names its goal in the schedule. */
function describe(habit: Habit) {
  const target = dailyTarget(habit)
  let amount = target === null ? habit.unit : t('{amount} {unit} a day', { amount: formatHabitAmount(target), unit: habit.unit })
  if (scheduleOf(habit).kind === 'amount_week') amount = ''
  return [habit.category, describeSchedule(habit), amount, describeTags(habit)].filter(Boolean).join(' · ')
}

/** This week's figure: a weekly amount's total, an amount's average a day, or a share done. */
function weekFigure(habit: Habit, value: number) {
  if (scheduleOf(habit).kind === 'amount_week') return { value: formatHabitAmount(value), caption: <UnitSentence template="{unit} this week" unit={habit.unit} /> }
  if (isNumeric(habit)) return { value: formatAverage(value), caption: <UnitSentence template="{unit} a day" unit={habit.unit} /> }
  const caption = periodOf(habit) === 'day' ? t('of due days done') : t('of the goal reached')
  return { value: `${formatNumber(value)}%`, caption }
}

/** Streaks, strength and this week's figure, as the Stats tab shows its four. */
function figures(habit: Habit, today: string, thisWeek: number | null) {
  const { current, longest } = streaks(habit, today)
  const score = strength(habit, today)
  const week = thisWeek === null ? { value: '–', caption: t('Nothing due yet') } : weekFigure(habit, thisWeek)
  const [one, many] = STREAK_CAPTIONS[streakUnit(habit)]
  const caption = (count: number) => t(count === 1 ? one : many)
  return [
    { label: t('Current streak'), value: formatNumber(current), caption: caption(current) },
    { label: t('Best streak'), value: formatNumber(longest), caption: caption(longest) },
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
  return (
    <section className="detail__section detail__heat" aria-labelledby="heat-title">
      <h2 id="heat-title" className="detail__title detail__head">{t('Last {count} weeks', { count: formatNumber(HEAT_WEEKS) })}</h2>
      <HeatGrid weeks={weeks} days={heat} today={today} markToday />
      <MonthTable days={heat} caption={t('{name} by month, last {count} weeks', { name: habit.name, count: formatNumber(HEAT_WEEKS) })}
        extra={isNumeric(habit) ? amountExtra(habit, heat) : undefined} />
      <Legend binary={!isNumeric(habit)} />
    </section>
  )
}

/** One habit's page in place of its tab: figures, trend, recent heatmap and editable history. */
export function HabitDetail({ habit, today, from, onBack, onEdit, onDelete, onToggle, onLog, onNote }: HabitDetailProps) {
  const trend = weeklyTrend(habit, today)
  const narrow = useNarrow()
  // A phone opens on the last 7 days; All history adds the heatmap and the full list.
  const [all, setAll] = useState(false)
  return (
    <article className="detail" aria-labelledby={DETAIL_TITLE_ID}>
      <button type="button" className="detail__back" aria-label={t('Back to {view}', { view: from })} onClick={onBack}><BackIcon />{from}</button>
      <div className="detail__top">
        <div className="detail__who">
          <h1 id={DETAIL_TITLE_ID} className="ui-title-row__title" tabIndex={-1}>{habit.name}</h1>
          <p className="detail__meta"><CategoryMarker category={habit.category} />{describe(habit)}</p>
        </div>
        <div className="detail__actions">
          {narrow ? (
            <MoreMenu id={DETAIL_EDIT_ID} label={t('More actions')}
              items={[{ label: t('Edit habit'), onSelect: onEdit }, { label: t('Delete'), danger: true, onSelect: onDelete }]} />
          ) : (
            <>
              <Button id={DETAIL_EDIT_ID} onClick={onEdit}>{t('Edit habit')}</Button>
              <Button variant="danger-outline" onClick={onDelete}>{t('Delete')}</Button>
            </>
          )}
        </div>
      </div>
      <StatStrip label={t('Summary')} figures={figures(habit, today, trend.at(-1)?.value ?? null)} />
      <TrendChart habit={habit} weeks={trend} />
      <div className="detail__lower">
        {(!narrow || all) && <RecentHeat habit={habit} today={today} />}
        <HabitHistory habit={habit} today={today} onToggle={onToggle} onLog={onLog} onNote={onNote} narrow={narrow} all={all} onAll={setAll} />
      </div>
    </article>
  )
}
