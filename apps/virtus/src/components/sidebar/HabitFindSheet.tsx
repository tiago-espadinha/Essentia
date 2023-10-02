import { FindSheet } from '@essentia/ui'
import { t } from '../../locale'
import { tagsOf, type Habit, type ListQuery } from '../../domain/habits'
import { CategoryList } from './CategoryList'
import { SearchField, SortField } from './FindControls'
import { TagList } from './TagList'

export const FIND_BUTTON_ID = 'find-button'

interface HabitFindSheetProps {
  habits: Habit[]
  categories: string[]
  query: ListQuery
  onQueryChange: (query: ListQuery) => void
  onClear: () => void
  onClose: () => void
}

/** The sidebar's search, categories, tags and sort, in the shared sheet below 1024 px. */
export function HabitFindSheet({ habits, categories, query, onQueryChange, onClear, onClose }: HabitFindSheetProps) {
  // Focus never starts in the search field: it would raise the phone keyboard over the filters.
  const hasCategories = categories.length > 1
  const hasTags = habits.some((habit) => tagsOf(habit).length > 0)
  return (
    <FindSheet returnFocusId={FIND_BUTTON_ID} onClear={onClear} onClose={onClose}>
      {/* Escape in a search field makes the browser erase it and keep the sheet open: close instead, keeping the text. */}
      <div className="find" role="search" aria-label={t('Find habits')} onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
        event.preventDefault()
        onClose()
      }}>
        <SearchField query={query} onChange={onQueryChange} idPrefix="sheet-" />
      </div>
      {hasCategories && (
        <section className="find-sheet__group" aria-labelledby="sheet-categories">
          <h3 id="sheet-categories" className="find-sheet__title">{t('Categories')}</h3>
          <CategoryList habits={habits} categories={categories} category={query.category}
            autoFocusPressed onChange={(category) => onQueryChange({ ...query, category })} />
        </section>
      )}
      {hasTags && (
        <section className="find-sheet__group" aria-labelledby="sheet-tags">
          <h3 id="sheet-tags" className="find-sheet__title">{t('Tags')}</h3>
          <TagList habits={habits} tag={query.tag} autoFocusFirst={!hasCategories} onChange={(tag) => onQueryChange({ ...query, tag })} />
        </section>
      )}
      <section className="find-sheet__group" aria-labelledby="sheet-sort-title">
        <h3 id="sheet-sort-title" className="find-sheet__title">{t('Sort')}</h3>
        <SortField query={query} onChange={onQueryChange} idPrefix="sheet-" autoFocus={!hasCategories && !hasTags} />
      </section>
    </FindSheet>
  )
}
