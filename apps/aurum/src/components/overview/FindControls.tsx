import { CategoryList, CategoryMarker, Chip, DeskSection, FindSheet, formatNumber } from '@essentia/ui'
import { categoryTotals } from '../../domain/categoryTotals'
import { formatMoney } from '../../domain/money'
import { NO_FILTER, type Transaction, type TransactionFilter, type TransactionType } from '../../domain/transactions'
import { t } from '../../locale'

export const FIND_BUTTON_ID = 'find-button'
/** The sidebar's Manage; the sheet's hands focus back to Find instead. */
export const MANAGE_BUTTON_ID = 'manage-categories'

export interface FindProps {
  /** The shown month's transactions, unfiltered: what the categories and types count. */
  inMonth: Transaction[]
  filter: TransactionFilter
  toneOf: (category: string) => number
  onChange: (filter: TransactionFilter) => void
  /** False with no transaction at all: only the categories' Manage has a use. */
  searchable: boolean
  onManage: () => void
}

function Manage({ id, onManage }: { id?: string; onManage: () => void }) {
  return (
    <button id={id} type="button" className="aurum-find__manage" onClick={onManage}>
      {t('Manage')}
      <span className="visually-hidden"> {t('categories')}</span>
    </button>
  )
}

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
]

/** All categories with the month's count, then each with its dot and what it came to. */
function Categories({ inMonth, filter, toneOf, onChange, autoFocusPressed }: FindProps & { autoFocusPressed?: boolean }) {
  const totals = categoryTotals(inMonth)
  // A picked category the month has none of stays in the list, so it can be seen and unpicked.
  if (filter.category !== null && !totals.some((total) => total.category === filter.category)) {
    totals.push({ category: filter.category, income: 0, expenses: 0 })
  }
  const rows = totals.map(({ category, income, expenses }) => {
    const amounts = [
      ...(income > 0 ? [{ shown: `+${formatMoney(income)}`, said: `${t('Income')} ${formatMoney(income)}` }] : []),
      ...(expenses > 0 ? [{ shown: formatMoney(expenses), said: `${t('Expenses')} ${formatMoney(expenses)}` }] : []),
    ]
    return {
      name: category,
      label: category,
      count: amounts.map((amount) => amount.shown).join(' · ') || formatMoney(0),
      countLabel: amounts.map((amount) => amount.said).join(', ') || formatMoney(0),
      marker: <CategoryMarker tone={toneOf(category)} />,
    }
  })
  return (
    <CategoryList
      rows={[{ name: null, label: t('All categories'), count: inMonth.length }, ...rows]}
      selected={filter.category}
      onChange={(category) => onChange({ ...filter, category })}
      autoFocusPressed={autoFocusPressed}
    />
  )
}

/** Income or expenses alone; pressing the chosen one again shows both. */
function Types({ inMonth, filter, onChange }: FindProps) {
  return (
    <div className="aurum-find__types">
      {TYPES.map(({ value, label }) => (
        <Chip key={value} pressed={filter.type === value} onClick={() => onChange({ ...filter, type: filter.type === value ? null : value })}>
          {t(label)}
          <span className="visually-hidden">, </span>
          <span className="aurum-find__count">{formatNumber(inMonth.filter((item) => item.type === value).length)}</span>
        </Chip>
      ))}
    </div>
  )
}

/** The sidebar and the Find sheet each hold a copy; the prefix keeps their ids apart. */
function SearchField({ filter, onChange, idPrefix = '' }: FindProps & { idPrefix?: string }) {
  return (
    <>
      <label className="visually-hidden" htmlFor={`${idPrefix}search`}>{t('Search transactions')}</label>
      <input
        id={`${idPrefix}search`}
        type="search"
        className="input aurum-find__search"
        value={filter.query}
        placeholder={t('Search transactions…')}
        autoComplete="off"
        onChange={(event) => onChange({ ...filter, query: event.target.value })}
      />
    </>
  )
}

/** The sidebar's categories, types and search, from 1024 px. */
export function SidebarFind(props: FindProps) {
  return (
    <>
      <DeskSection id="side-categories" title={t('Categories')} action={<Manage id={MANAGE_BUTTON_ID} onManage={props.onManage} />}>
        {props.searchable && <Categories {...props} />}
      </DeskSection>
      {props.searchable && (
        <>
          <DeskSection id="side-type" title={t('Type')}><Types {...props} /></DeskSection>
          <DeskSection id="side-search" title={t('Search')}>
            <div role="search" aria-label={t('Find transactions')}><SearchField {...props} /></div>
          </DeskSection>
        </>
      )}
    </>
  )
}

/** The same controls in the shared sheet below 1024 px. */
export function MercesFindSheet({ onClose, ...props }: FindProps & { onClose: () => void }) {
  return (
    <FindSheet returnFocusId={FIND_BUTTON_ID} onClear={() => props.onChange(NO_FILTER)} onClose={onClose}>
      {props.searchable && (
        // Escape in a search field makes the browser erase it and keep the sheet open: close instead, keeping the text.
        <div role="search" aria-label={t('Find transactions')} onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          event.preventDefault()
          onClose()
        }}>
          <SearchField {...props} idPrefix="sheet-" />
        </div>
      )}
      {/* Focus never starts in the search field: it would raise the phone keyboard over the filters. */}
      <section className="find-sheet__group" aria-labelledby="sheet-categories">
        <div className="aurum-find__head">
          <h3 id="sheet-categories" className="find-sheet__title">{t('Categories')}</h3>
          <Manage onManage={props.onManage} />
        </div>
        {props.searchable && <Categories {...props} autoFocusPressed />}
      </section>
      {props.searchable && (
        <section className="find-sheet__group" aria-labelledby="sheet-type">
          <h3 id="sheet-type" className="find-sheet__title">{t('Type')}</h3>
          <Types {...props} />
        </section>
      )}
    </FindSheet>
  )
}
