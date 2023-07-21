import { FilterSheet } from '@essentia/ui'
import { t } from '../locale'
import type { Habit, ListQuery } from '../domain/habits'
import { CategoryList } from './CategoryList'
import { FindControls } from './FindControls'

export const FILTER_BUTTON_ID = 'filter-button'

interface HabitFilterSheetProps {
  habits: Habit[]
  categories: string[]
  query: ListQuery
  onQueryChange: (query: ListQuery) => void
  onClear: () => void
  onClose: () => void
}

/** The sidebar's categories, search and sort, in the shared sheet below 1024 px. */
export function HabitFilterSheet({ habits, categories, query, onQueryChange, onClear, onClose }: HabitFilterSheetProps) {
  return (
    <FilterSheet returnFocusId={FILTER_BUTTON_ID} onClear={onClear} onClose={onClose}>
      {categories.length > 1 && (
        <section className="filter-sheet__group" aria-labelledby="sheet-categories">
          <h3 id="sheet-categories" className="filter-sheet__title">{t('Categories')}</h3>
          <CategoryList habits={habits} categories={categories} category={query.category}
            onChange={(category) => onQueryChange({ ...query, category })} />
        </section>
      )}
      <section className="filter-sheet__group" aria-labelledby="sheet-find">
        <h3 id="sheet-find" className="filter-sheet__title">{t('Search and sort')}</h3>
        <FindControls query={query} onChange={onQueryChange} idPrefix="sheet-" />
      </section>
    </FilterSheet>
  )
}
