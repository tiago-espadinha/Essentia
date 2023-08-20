import { t } from '../../locale'
import { Chip, Field, formatNumber, SearchIcon, SelectBox } from '@essentia/ui'
import { useRef } from 'react'
import type { TransactionFilter, TransactionType } from '../../domain/transactions'

const TYPES: { value: TransactionType | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
]

const TOGGLE_ID = 'filters-toggle'
const PANEL_ID = 'filters-panel'

interface FiltersProps {
  filter: TransactionFilter
  categories: string[]
  /** Held by the app, so the panel stays as it was across months and views. */
  open: boolean
  onOpenChange: (open: boolean) => void
  onChange: (filter: TransactionFilter) => void
}

/** The search field, always shown, then type and category behind a toggle. The month is the page's. */
export function Filters({ filter, categories, open, onOpenChange, onChange }: FiltersProps) {
  const set = (patch: Partial<TransactionFilter>) => onChange({ ...filter, ...patch })
  const toggle = useRef<HTMLButtonElement>(null)
  const active = Number(filter.type !== null) + Number(filter.category !== null)

  return (
    <div className="filters" role="search" aria-label={t("Find transactions")}>
      <div className="filters__bar">
        <label className="visually-hidden" htmlFor="search">
          {t("Search transactions")}</label>
        <Field
          id="search"
          type="search"
          className="filters__search"
          icon={<SearchIcon />}
          value={filter.query}
          placeholder={t("Search transactions")}
          autoComplete="off"
          onChange={(event) => set({ query: event.target.value })}
        />
        <button
          ref={toggle}
          id={TOGGLE_ID}
          type="button"
          className="filters__toggle"
          aria-expanded={open}
          aria-controls={PANEL_ID}
          onClick={() => onOpenChange(!open)}
        >
          {t("Filter")}
          {active > 0 && (
            <span className="filters__count">
              <span className="visually-hidden">, </span>
              {t("{count} active", { count: formatNumber(active) })}
            </span>
          )}
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div
        id={PANEL_ID}
        className="filters__panel"
        hidden={!open}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          event.preventDefault()
          onOpenChange(false)
          toggle.current?.focus()
        }}
      >
        <div className="filters__types" role="group" aria-label={t("Type")}>
          {TYPES.map(({ value, label }) => (
            <Chip key={label} pressed={filter.type === value} onClick={() => set({ type: value })}>
              {t(label)}
            </Chip>
          ))}
        </div>
        <div className="field">
          <label className="label" htmlFor="filter-category">
            {t("Category")}</label>
          <SelectBox>
            <select
              id="filter-category"
              className="input"
              value={filter.category ?? ''}
              onChange={(event) => set({ category: event.target.value || null })}
            >
              <option value="">{t("Any category")}</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </SelectBox>
        </div>
      </div>
    </div>
  )
}
