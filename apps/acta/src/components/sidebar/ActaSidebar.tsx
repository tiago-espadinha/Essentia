import { DeskSection, DeskSidebar, formatDate, formatNumber, OverviewFigure } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { ActaCategories, type CategoriesProps } from './ActaCategories'
import { NextDays } from './NextDays'

interface ActaSidebarProps extends CategoriesProps {
  today: string
  figure: { done: number; total: number; overdue: number }
  days: { due: string; count: number }[]
  /** The rename and remove controls, opened by their own Manage toggle. */
  manager: ReactNode
}

/** Today's figure and the next seven days, then the categories. It stays mounted across views. */
export function ActaSidebar({ today, figure, days, manager, ...categories }: ActaSidebarProps) {
  const day = formatDate(new Date(`${today}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })
  const numbers = { done: formatNumber(figure.done), total: formatNumber(figure.total) }
  const caption = figure.overdue ? t('done today, {count} overdue', { count: formatNumber(figure.overdue) }) : t('done today')

  return (
    <DeskSidebar
      label={t('Overview and filters')}
      summary={
        <>
          <OverviewFigure
            label={t('Today, {day}', { day })}
            value={numbers.done}
            total={figure.total ? numbers.total : undefined}
            caption={figure.total ? caption : t('due today')}
            progress={figure.total ? figure.done / figure.total : undefined}
            line={figure.total ? t('{done}/{total} done today', numbers) : t('Nothing due today')}
          />
          {categories.total > 0 && (
            <DeskSection id="side-next" title={t('Next seven days')}>
              <NextDays days={days} />
            </DeskSection>
          )}
        </>
      }
      filters={
        categories.categories.length > 0 && (
          <DeskSection id="side-categories" title={t('Categories')} action={manager}>
            <ActaCategories {...categories} />
          </DeskSection>
        )
      }
    />
  )
}
