import { t } from '../../locale'

export interface SearchProps {
  search: string
  onSearch: (search: string) => void
}

/** The task search, in the sidebar from 1024 px and in the Find sheet below; the prefix keeps their ids apart. */
export function SearchField({ search, onSearch, idPrefix = '' }: SearchProps & { idPrefix?: string }) {
  return (
    <>
      <label className="visually-hidden" htmlFor={`${idPrefix}task-search`}>{t('Search tasks')}</label>
      <input
        id={`${idPrefix}task-search`}
        type="search"
        className="input"
        value={search}
        placeholder={t('Search tasks…')}
        autoComplete="off"
        onChange={(event) => onSearch(event.target.value)}
      />
    </>
  )
}
