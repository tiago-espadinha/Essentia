import { DeskSection, DeskSidebar, formatDate, formatNumber, OverviewFigure } from '@essentia/ui'
import { t } from '../../locale'
import { tagsOf, type Habit, type ListQuery } from '../../domain/habits'
import { todayOverview } from '../../domain/stats'
import { CategoryList } from './CategoryList'
import { FindControls } from './FindControls'
import { Heatmap } from '../views/Heatmap'
import { TagList } from './TagList'

interface VirtusSidebarProps {
  habits: Habit[]
  categories: string[]
  today: string
  query: ListQuery
  onQueryChange: (query: ListQuery) => void
}

/** The phone band's handwritten line: "1/5 done today", or "Nothing due today". */
function overviewLine({ done, due }: { done: number; due: number }): string {
  return due ? t('{done}/{due} done today', { done: formatNumber(done), due: formatNumber(due) }) : t('Nothing due today')
}

/**
 * Today's figure, the three longest streaks and the last 15 weeks, then the
 * filters: categories, tags, search and sort. It stays mounted across tabs.
 */
export function VirtusSidebar({ habits, categories, today, query, onQueryChange }: VirtusSidebarProps) {
  const overview = todayOverview(habits, today)
  const day = formatDate(new Date(`${today}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })
  const caption = overview.partial > 0
    ? t('daily habits done, {count} under way', { count: formatNumber(overview.partial) })
    : t('daily habits done')

  return (
    <DeskSidebar
      label={t('Overview and filters')}
      summary={
        <>
          <OverviewFigure
            label={t('Today, {day}', { day })}
            value={formatNumber(overview.due ? overview.done : 0)}
            total={overview.due ? formatNumber(overview.due) : undefined}
            caption={overview.due ? caption : t('due today')}
            progress={overview.due ? overview.done / overview.due : undefined}
            line={overviewLine(overview)}
          />
          {habits.length > 0 && (
            <DeskSection id="side-streaks" title={t('Streaks')}>
              {overview.streaks.length === 0 ? (
                <p className="side-note">{t('No streaks yet.')}</p>
              ) : (
                <ol className="side-streaks">
                  {overview.streaks.map(({ habit, days }) => (
                    <li key={habit.id} className="side-streaks__row">
                      <span className="side-streaks__name">{habit.name}</span>
                      <span className="side-streaks__days">
                        {t(days === 1 ? '{count} day' : '{count} days', { count: formatNumber(days) })}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </DeskSection>
          )}
          {habits.length > 0 && (
            <DeskSection id="side-weeks" title={t('Last 15 weeks')} note={t('daily habits')}>
              <Heatmap habits={habits} today={today} weeks={15} compact />
            </DeskSection>
          )}
        </>
      }
      filters={
        habits.length > 0 && (
          <>
            {categories.length > 1 && (
              <DeskSection id="side-categories" title={t('Categories')}>
                <CategoryList habits={habits} categories={categories} category={query.category}
                  onChange={(category) => onQueryChange({ ...query, category })} />
              </DeskSection>
            )}
            {habits.some((habit) => tagsOf(habit).length > 0) && (
              <DeskSection id="side-tags" title={t('Tags')}>
                <TagList habits={habits} tag={query.tag} onChange={(tag) => onQueryChange({ ...query, tag })} />
              </DeskSection>
            )}
            <DeskSection id="side-find" title={t('Search and sort')}>
              <FindControls query={query} onChange={onQueryChange} />
            </DeskSection>
          </>
        )
      }
    />
  )
}
