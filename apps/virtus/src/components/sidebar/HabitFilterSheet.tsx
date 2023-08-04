import { FilterSheet } from '@essentia/ui'
import { t } from '../../locale'
import { tagsOf, type Habit, type ListQuery } from '../../domain/habits'
import { CategoryList } from './CategoryList'
import { FindControls } from './FindControls'
import { TagList } from './TagList'

export const FILTER_BUTTON_ID = 'filter-button'

interface HabitFilterSheetProps {
  habits: Habit[]
  categories: string[]
  query: ListQuery
  onQueryChange: (query: ListQuery) => void
  onClear: () => void
  onClose: () => void
}

/** The sidebar's categories, tags, search and sort, in the shared sheet below 1024 px. */
export function HabitFilterSheet({ habits, categories, query, onQueryChange, onClear, onClose }: HabitFilterSheetProps) {
  // Never the search field: focusing it raises the phone keyboard over the sheet.
  const hasCategories = categories.length > 1
  const hasTags = habits.some((habit) => tagsOf(habit).length > 0)
  return (
    <FilterSheet returnFocusId={FILTER_BUTTON_ID} onClear={onClear} onClose={onClose}>
      {hasCategories && (
        <section className="filter-sheet__group" aria-labelledby="sheet-categories">
          <h3 id="sheet-categories" className="filter-sheet__title">{t('Categories')}</h3>
          <CategoryList habits={habits} categories={categories} category={query.category}
            autoFocusPressed onChange={(category) => onQueryChange({ ...query, category })} />
        </section>
      )}
      {hasTags && (
        <section className="filter-sheet__group" aria-labelledby="sheet-tags">
          <h3 id="sheet-tags" className="filter-sheet__title">{t('Tags')}</h3>
          <TagList habits={habits} tag={query.tag} autoFocusFirst={!hasCategories} onChange={(tag) => onQueryChange({ ...query, tag })} />
        </section>
      )}
      <section className="filter-sheet__group" aria-labelledby="sheet-find">
        <h3 id="sheet-find" className="filter-sheet__title">{t('Search and sort')}</h3>
        <FindControls query={query} onChange={onQueryChange} idPrefix="sheet-" autoFocusSort={!hasCategories && !hasTags} />
      </section>
    </FilterSheet>
  )
}
