import { Select } from '@essentia/ui'
import { t } from '../../locale'
import { SORT_LABELS, type ListQuery, type SortMode } from '../../domain/habits'

interface FieldProps {
  query: ListQuery
  onChange: (query: ListQuery) => void
  /** The sidebar and the Find sheet each hold a copy; the prefix keeps their ids apart. */
  idPrefix?: string
}

/** Search text and sort order together, in the sidebar from 1024 px; the Find sheet places them apart. */
export function FindControls({ query, onChange }: FieldProps) {
  return (
    <div className="find" role="search" aria-label={t('Find habits')}>
      <SearchField query={query} onChange={onChange} />
      <SortField query={query} onChange={onChange} />
    </div>
  )
}

export function SearchField({ query, onChange, idPrefix = '' }: FieldProps) {
  return (
    <>
      <label className="visually-hidden" htmlFor={`${idPrefix}search`}>{t('Search habits')}</label>
      <input
        id={`${idPrefix}search`}
        type="search"
        className="input"
        value={query.search}
        placeholder={t('Search habits…')}
        autoComplete="off"
        onChange={(event) => onChange({ ...query, search: event.target.value })}
      />
    </>
  )
}

/** autoFocus marks it as the place focus starts when its dialog opens. */
export function SortField({ query, onChange, idPrefix = '', autoFocus = false }: FieldProps & { autoFocus?: boolean }) {
  return (
    <>
      <label id={`${idPrefix}sort-label`} className="visually-hidden" htmlFor={`${idPrefix}sort`}>{t('Sort habits')}</label>
      <Select id={`${idPrefix}sort`} labelledBy={`${idPrefix}sort-label`} autoFocus={autoFocus} className="input" value={query.sort}
        options={(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => ({ value: mode, label: t(SORT_LABELS[mode]) }))}
        onChange={(sort) => onChange({ ...query, sort })} />
    </>
  )
}
