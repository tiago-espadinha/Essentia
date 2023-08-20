import { SelectBox } from '@essentia/ui'
import { t } from '../../locale'
import { SORT_LABELS, type ListQuery, type SortMode } from '../../domain/habits'

interface FindControlsProps {
  query: ListQuery
  onChange: (query: ListQuery) => void
  /** The sidebar and the phone sheet each hold a copy; the prefix keeps their ids apart. */
  idPrefix?: string
  /** Mark Sort, not the search field, as the place focus starts when its dialog opens. */
  autoFocusSort?: boolean
}

/** Search text and sort order, in the sidebar from 1024 px and in the Filter sheet below. */
export function FindControls({ query, onChange, idPrefix = '', autoFocusSort = false }: FindControlsProps) {
  const set = (patch: Partial<ListQuery>) => onChange({ ...query, ...patch })
  return (
    <div className="find" role="search" aria-label={t('Find habits')}>
      <label className="visually-hidden" htmlFor={`${idPrefix}search`}>{t('Search habits')}</label>
      <input
        id={`${idPrefix}search`}
        type="search"
        className="input"
        value={query.search}
        placeholder={t('Search habits…')}
        autoComplete="off"
        onChange={(event) => set({ search: event.target.value })}
      />
      <label className="visually-hidden" htmlFor={`${idPrefix}sort`}>{t('Sort habits')}</label>
      <SelectBox>
        <select id={`${idPrefix}sort`} data-autofocus={autoFocusSort ? '' : undefined} className="input" value={query.sort} onChange={(event) => set({ sort: event.target.value as SortMode })}>
          {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
            <option key={mode} value={mode}>{t(SORT_LABELS[mode])}</option>
          ))}
        </select>
      </SelectBox>
    </div>
  )
}
