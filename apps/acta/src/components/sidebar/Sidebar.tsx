import { CategoryMarker, currentLocale, formatNumber, OverviewFigure } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { LIST_LABELS, sameCategory, TASK_LISTS, type TaskList } from '../../domain/tasks'

interface SidebarProps {
  figure: { done: number; total: number }
  counts: Record<TaskList, number>
  list: TaskList
  onList: (list: TaskList) => void
  categories: { name: string; count: number }[]
  category: string | null
  /** The hue each category shows, chosen or automatic. */
  toneOf: (category: string) => number
  onCategory: (category: string | null) => void
  /** The rename and remove controls, opened by its own Manage toggle. */
  manager: ReactNode
}

/**
 * Today's figure, the lists and the categories. From 1024 px it is the 320 px
 * column; below that its parts take their own places in the page (the lists
 * become the tab row under the header), so its markup stays in reading order.
 */
export function Sidebar({ figure, counts, list, onList, categories, category, toneOf, onCategory, manager }: SidebarProps) {
  const day = new Date().toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' })
  const numbers = { done: formatNumber(figure.done), total: formatNumber(figure.total) }

  return (
    <aside className="acta-side" aria-label={t('Overview')}>
      <div className="acta-side__figure">
        <OverviewFigure
          label={day}
          value={figure.total ? t('{done} of {total}', numbers) : formatNumber(0)}
          caption={figure.total ? t('done today') : t('due today')}
          progress={figure.total ? figure.done / figure.total : undefined}
        />
      </div>
      <nav className="acta-lists" aria-label={t('Lists')}>
        {TASK_LISTS.map((value) => (
          <button
            key={value}
            type="button"
            className="acta-row acta-lists__item"
            aria-current={value === list ? 'true' : undefined}
            onClick={() => onList(value)}
          >
            <span className="acta-row__name">{t(LIST_LABELS[value])}</span>
            <span className="acta-row__count">{formatNumber(counts[value])}</span>
          </button>
        ))}
      </nav>
      {categories.length > 0 && (
        <section className="acta-categories" aria-labelledby="categories-title">
          <div className="acta-categories__head">
            <h2 id="categories-title" className="acta-categories__title">{t('Categories')}</h2>
            {manager}
          </div>
          {/* One category filters nothing, so its row would only repeat the list. */}
          {categories.length > 1 && (
            <div className="acta-categories__rows" role="group" aria-labelledby="categories-title">
              {categories.map((use) => {
                const pressed = category !== null && sameCategory(category, use.name)
                return (
                  <button
                    key={use.name}
                    type="button"
                    className="acta-row acta-categories__item"
                    aria-pressed={pressed}
                    onClick={() => onCategory(pressed ? null : use.name)}
                  >
                    <CategoryMarker tone={toneOf(use.name)} />
                    <span className="acta-row__name">{use.name}</span>
                    <span className="acta-row__count">{formatNumber(use.count)}</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      )}
    </aside>
  )
}
