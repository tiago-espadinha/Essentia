import { formatDate, formatNumber, OverviewFigure } from '@essentia/ui'
import { t } from '../locale'
import type { Habit } from '../domain/habits'
import { percent, todayOverview, type Tally } from '../domain/stats'
import { WeeklyChart } from './WeeklyChart'

function rateText(value: Tally) {
  const rate = percent(value)
  return rate === null ? '—' : `${formatNumber(rate)}%`
}

/**
 * Today's figure, the longest current streak, this week and last week, and the
 * last seven days. The 320 px column from 1024 px; above the list below that,
 * where the phone keeps only the figure.
 */
export function TodayOverview({ habits, today }: { habits: Habit[]; today: string }) {
  const overview = todayOverview(habits, today)
  const day = formatDate(new Date(`${today}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })
  const numbers = { done: formatNumber(overview.done), total: formatNumber(overview.due) }
  const streak = overview.streak && overview.streak.days > 0 ? overview.streak : null

  return (
    <aside className="virtus-side" aria-label={t('Overview')}>
      <OverviewFigure
        label={day}
        value={overview.due ? t('{done} of {total}', numbers) : formatNumber(0)}
        caption={overview.due ? t('done today') : t('due today')}
        progress={overview.due ? overview.done / overview.due : undefined}
      />
      {habits.length > 0 && (
        <>
          <dl className="virtus-facts">
            <div className="virtus-facts__row">
              <dt>{t('Longest streak')}</dt>
              <dd>
                {streak
                  ? `${streak.habit.name} · ${t(streak.days === 1 ? '{count} day' : '{count} days', { count: formatNumber(streak.days) })}`
                  : '—'}
              </dd>
            </div>
            <div className="virtus-facts__row">
              <dt>{t('This week')}</dt>
              <dd>{rateText(overview.thisWeek)}</dd>
            </div>
            <div className="virtus-facts__row">
              <dt>{t('Last week')}</dt>
              <dd>{rateText(overview.lastWeek)}</dd>
            </div>
          </dl>
          <section className="virtus-side__week" aria-labelledby="overview-week">
            {/* Not a heading: the column comes before the page's h1. */}
            <p id="overview-week" className="ui-overview__label">{t('Last 7 days')}</p>
            <WeeklyChart habits={habits} today={today} />
          </section>
        </>
      )}
    </aside>
  )
}
