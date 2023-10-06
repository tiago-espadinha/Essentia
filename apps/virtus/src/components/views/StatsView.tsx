import { formatNumber, Select, StatStrip, TitleRow } from '@essentia/ui'
import { t } from '../../locale'
import { useState, type ReactNode } from 'react'
import { BadgeShelf } from './BadgeShelf'
import { addDays, type Habit } from '../../domain/habits'
import { useCategoryTone } from '../../hooks/useCategoryTone'
import { Heatmap } from './Heatmap'
import { bestStreaks, categoryTallies, checkInsSince, percent, sumTallies, tally, type Tally } from '../../domain/stats'
import { WeeklyChart } from './WeeklyChart'

const RANGES = [7, 30, 90] as const
type Range = (typeof RANGES)[number]

interface StatsViewProps {
  habits: Habit[]
  today: string
}

function rateText(value: Tally) {
  const rate = percent(value)
  return rate === null ? '—' : `${formatNumber(rate)}%`
}

export function StatsView({ habits, today }: StatsViewProps) {
  const [range, setRange] = useState<Range>(30)
  const tone = useCategoryTone()

  if (habits.length === 0) {
    return (
      <>
        <TitleRow title={t('Stats')} />
        <section className="empty" aria-labelledby="empty-title">
          <h2 id="empty-title" className="empty__title">{t("Not enough data yet.")}</h2>
          <p className="empty__text">{t("Add a habit in Today and check it in to see your progress here.")}</p>
        </section>
      </>
    )
  }

  const from = addDays(today, -(range - 1))
  const overall = sumTallies(habits.map((habit) => tally(habit, from, today)))
  const best = bestStreaks(habits, today)
  const figures = [
    { label: t('Completion'), value: rateText(overall), caption: t('{done} of {due} due days', { done: formatNumber(overall.done), due: formatNumber(overall.due) }) },
    { label: t('Check-ins'), value: formatNumber(checkInsSince(habits, from, today)), caption: t('last {count} days', { count: range }) },
    { label: t('Current best'), value: `${formatNumber(best.current!.days)}d`, caption: best.current!.days > 0 ? best.current!.habit.name : t('no streak yet') },
    { label: t('Best ever'), value: `${formatNumber(best.longest!.days)}d`, caption: best.longest!.days > 0 ? best.longest!.habit.name : t('no streak yet') },
  ]

  return (
    <div className="stats">
      <TitleRow title={t('Stats')}>
        <label id="stats-range-label" className="visually-hidden" htmlFor="stats-range">{t('Range')}</label>
        <Select id="stats-range" labelledBy="stats-range-label" className="input stats__range" value={String(range)}
          options={RANGES.map((days) => ({ value: String(days), label: t('Last {count} days', { count: days }) }))}
          onChange={(days) => setRange(Number(days) as Range)} />
      </TitleRow>

      <StatStrip label={t('Last {count} days', { count: range })} figures={figures} />

      <div className="stats__grid">
        <StatsSection id="stats-categories" title={t('By category, last {count} days', { count: range })} caption={t('Share of due days done in each category')}>
          <ul className="categories">
            {categoryTallies(habits, from, today).map(({ category, tally: value }) => (
              <li key={category} className="categories__row" data-category-tone={tone(category)}>
                <span className="categories__name">{category}</span>
                <span className="categories__track" aria-hidden="true">
                  <span className="categories__fill" style={{ width: `${percent(value) ?? 0}%` }} />
                </span>
                <span className="label categories__value">{rateText(value)}</span>
              </li>
            ))}
          </ul>
        </StatsSection>

        <StatsSection id="stats-week" title={t("Last 7 days")} caption={t('Habits done out of due, each day')}>
          <WeeklyChart habits={habits} today={today} />
        </StatsSection>

        <StatsSection id="stats-heatmap" className="stats__section--heatmap" title={t("Last 12 weeks")} caption={t('Share of due habits done each day, one column per week')}>
          <Heatmap habits={habits} today={today} />
        </StatsSection>

        <BadgeShelf habits={habits} today={today} />
      </div>
    </div>
  )
}

/** A chart's section: the title names the group of marks below it, the caption describes it. */
function StatsSection({ id, title, caption, className = '', children }: { id: string; title: string; caption: string; className?: string; children: ReactNode }) {
  return (
    <section className={`stats__section ${className}`.trim()} aria-labelledby={id}>
      <div className="section-row">
        <h2 id={id} className="label">
          {title}
        </h2>
        <span className="section-row__rule" />
      </div>
      <p id={`${id}-caption`} className="stats__caption">{caption}</p>
      <div role="group" aria-labelledby={id} aria-describedby={`${id}-caption`}>
        {children}
      </div>
    </section>
  )
}
