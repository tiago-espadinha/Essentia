import { FindSheet } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { ActaCategories, type CategoriesProps } from './ActaCategories'
import { PriorityList, type PriorityListProps } from './PriorityList'
import { SearchField, type SearchProps } from './SearchField'

export const FIND_BUTTON_ID = 'find-button'

interface TaskFindSheetProps extends CategoriesProps, PriorityListProps, SearchProps {
  manager: ReactNode
  onClear: () => void
  onClose: () => void
}

/** The sidebar's search, categories (with Manage) and priorities, in the shared sheet below 1024 px. */
export function TaskFindSheet({
  manager, onClear, onClose, priorities, priority, onPriority, search, onSearch, ...categories
}: TaskFindSheetProps) {
  // Focus never starts in the search field: it would raise the phone keyboard over the filters.
  const hasCategoryRows = categories.categories.length > 1
  const hasPriorities = priorities.length > 0
  return (
    <FindSheet returnFocusId={FIND_BUTTON_ID} focusDone={!hasCategoryRows && !hasPriorities} onClear={onClear} onClose={onClose}>
      {/* Escape in a search field makes the browser erase it and keep the sheet open: close instead, keeping the text. */}
      <div className="task-search" role="search" aria-label={t('Find tasks')} onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
        event.preventDefault()
        onClose()
      }}>
        <SearchField search={search} onSearch={onSearch} idPrefix="sheet-" />
      </div>
      <section className="find-sheet__group" aria-labelledby="sheet-categories">
        <div className="find-sheet__head">
          <h3 id="sheet-categories" className="find-sheet__title">{t('Categories')}</h3>
          {manager}
        </div>
        <ActaCategories {...categories} autoFocusPressed />
      </section>
      {hasPriorities && (
        <section className="find-sheet__group" aria-labelledby="sheet-priority">
          <h3 id="sheet-priority" className="find-sheet__title">{t('Priority')}</h3>
          <PriorityList priorities={priorities} priority={priority} onPriority={onPriority} autoFocusFirst={!hasCategoryRows} />
        </section>
      )}
    </FindSheet>
  )
}
