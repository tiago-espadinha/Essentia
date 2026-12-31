import { Field, FindSheet, SearchIcon } from '@essentia/ui'
import { t } from '../../locale'
import { FilterFields, type FilterFieldsProps } from './FilterFields'

export const FIND_BUTTON_ID = 'find-button'

interface NoteFindSheetProps extends FilterFieldsProps {
  query: string
  onQueryChange: (query: string) => void
  /** The latest folder change: the page's own announcement is inert behind the sheet. */
  notice: string
  onClearAll: () => void
  onClose: () => void
}

/** Below 1024 px: the search, folders and tags in the shared sheet. */
export function NoteFindSheet({ query, onQueryChange, notice, onClearAll, onClose, ...filters }: NoteFindSheetProps) {
  return (
    <FindSheet returnFocusId={FIND_BUTTON_ID} onClear={onClearAll} onClose={onClose}>
      <div className="find-filters">
        {/* Escape in a search field makes the browser erase it and keep the sheet open: close instead, keeping the text. */}
        <div role="search" onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          event.preventDefault()
          onClose()
        }}>
          <label htmlFor="sheet-search" className="visually-hidden">{t('Search notes')}</label>
          <Field
            id="sheet-search"
            icon={<SearchIcon />}
            type="search"
            placeholder={t('Search notes')}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        {/* Focus starts on the picked folder, so a phone does not raise its keyboard over the filters. */}
        <FilterFields {...filters} heading={t('Folders')} autoFocusPressed />
        <p className="visually-hidden" role="status">{notice}</p>
      </div>
    </FindSheet>
  )
}
