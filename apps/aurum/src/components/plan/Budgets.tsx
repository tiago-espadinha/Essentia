import { t } from '../../locale'
import { CategoryMarker } from '@essentia/ui'
import { useEffect, useRef, useState } from 'react'
import { budgetStatus, type Budget } from '../../domain/budgets'
import { formatMoney } from '../../domain/money'
import { categoriesOf, CATEGORIES, matchesCategory, monthOf, todayKey, type Transaction, type TransactionFilter } from '../../domain/transactions'
import { NothingMatches } from '../common/NothingMatches'
import { BudgetDialog } from './BudgetDialog'
import { budgetButtonId, focusBudget } from './budgetIds'
import { LimitField } from './LimitField'

const SET_ID = 'set-budget'

interface BudgetsProps {
  budgets: Budget[]
  /** False until the account's budgets have been read. */
  ready: boolean
  transactions: Transaction[]
  /** The month the table sets against each limit (YYYY-MM): the one Plan shows. */
  month?: string
  toneOf: (category: string) => number
  onSet: (category: string, amount: number) => void
  onRemove: (category: string) => void
  /** Narrows the table by category and search. */
  filter: TransactionFilter
  onClearFilters: () => void
}

/** One table: each budget's spending in the month against its limit, which is typed in place. */
export function Budgets({ budgets, ready, transactions, month = monthOf(todayKey()), toneOf, onSet, onRemove, filter, onClearFilters }: BudgetsProps) {
  // The dialog: null while closed, '' to set a new budget, else the category whose limit it changes.
  const [open, setOpen] = useState<string | null>(null)
  // Said once after each limit is set; the table itself shows the result.
  const [set, setSet] = useState<{ category: string; amount: number } | null>(null)
  // A category whose control takes focus once the dialog has closed; '' means "Set a budget".
  const focusAfter = useRef<string | null>(null)
  const expenses = transactions.filter((t) => t.type === 'expense')
  // The dialog only sets a budget where there is none.
  const suggestions = [...new Set([...CATEGORIES.expense, ...categoriesOf(expenses)])]
    .filter((category) => !budgets.some((budget) => budget.category === category))
  const rows = budgetStatus(budgets, transactions, month).filter((status) => matchesCategory(status.category, filter))
  const changing = open ? budgets.find((budget) => budget.category === open) : undefined
  // A sync can remove the budget being changed, and the dialog then closes.
  if (open && !changing) setOpen(null)

  useEffect(() => {
    const category = focusAfter.current
    if (category === null || open !== null) return
    focusAfter.current = null
    if (!category || !focusBudget(category)) document.getElementById(SET_ID)?.focus()
  })

  function setLimit(category: string, amount: number) {
    onSet(category, amount)
    setSet({ category, amount })
  }

  function remove(category: string) {
    onRemove(category)
    setSet(null)
  }

  /** The row after a category's, else the one before: where focus goes when it is removed. */
  function neighbour(category: string): string | undefined {
    const index = rows.findIndex((row) => row.category === category)
    return (rows[index + 1] ?? rows[index - 1])?.category
  }

  /** Focus for the row that goes: the next one's field, the one before's, or "Set a budget". */
  function leaveRow(category: string) {
    const next = neighbour(category)
    if (!next || !focusBudget(next)) document.getElementById(SET_ID)?.focus()
  }

  return (
    <section className="insight budgets" aria-labelledby="budgets-title">
      <div className="budgets__head">
        <h2 id="budgets-title" className="aurum-subtitle">{t('Budgets')}</h2>
        <button id={SET_ID} type="button" className="budgets__set" onClick={() => setOpen('')}>{t('Set a budget')}</button>
      </div>
      <p className="budgets__note">{t('A limit applies to every month, past ones too.')}</p>
      <p className="visually-hidden" role="status">
        {set && t('Budget for {category} set to {amount} a month.', { category: set.category, amount: formatMoney(set.amount) })}
      </p>
      {!ready ? (
        <div className="skeleton" role="status" aria-label={t('Loading your budgets')}>
          <span className="skeleton__line" />
          <span className="skeleton__line" />
        </div>
      ) : budgets.length === 0 ? (
        <div className="empty">
          <p className="empty__title">{t('No budgets yet.')}</p>
          <p className="empty__text">{t('Set a monthly limit for a category, and this month’s spending shows against it.')}</p>
        </div>
      ) : rows.length === 0 ? (
        <NothingMatches text={t('No budget fits these filters.')} onClear={() => { onClearFilters(); document.getElementById(SET_ID)?.focus() }} />
      ) : (
        // The roles are restated because phones lay the rows out as grids, which drops the table's own.
        <table className="budgets__table" role="table" aria-labelledby="budgets-title">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{t('Category')}</th>
              <th role="columnheader" scope="col">{t('Spent so far')}</th>
              <th role="columnheader" scope="col">{t('Spent')}</th>
              <th role="columnheader" scope="col">{t('Limit')}</th>
              <th role="columnheader" scope="col">{t('Left')}</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((status) => {
              const over = status.left < 0
              const spent = formatMoney(status.spent)
              const limit = formatMoney(status.amount)
              const left = over ? t('{amount} over', { amount: formatMoney(-status.left) }) : t('{amount} left', { amount: formatMoney(status.left) })
              return (
                <tr key={status.category} role="row" className={over ? 'budget budget--over' : 'budget'}>
                  <th role="rowheader" scope="row" className="budget__category">
                    <CategoryMarker tone={toneOf(status.category)} />
                    <span className="budget__name">{status.category}</span>
                  </th>
                  <td role="cell" className="budget__meter">
                    <span className="spend__track" aria-hidden="true">
                      <span className="spend__fill" style={{ width: `${Math.min(status.spent / status.amount, 1) * 100}%` }} />
                    </span>
                  </td>
                  <td role="cell" className="budget__spent amount">{spent}</td>
                  <td role="cell" className="budget__limit">
                    <span className="budget__of">{t('of {amount}', { amount: limit })}</span>
                    <LimitField
                      category={status.category}
                      amount={status.amount}
                      onSet={(amount) => setLimit(status.category, amount)}
                      onRemove={(byKey) => {
                        remove(status.category)
                        if (byKey) leaveRow(status.category)
                      }}
                    />
                  </td>
                  <td role="cell" className="budget__left">
                    {left}
                    {/* On a phone the whole row is this button, which opens the limit to change or remove. */}
                    <button
                      id={budgetButtonId(status.category)}
                      type="button"
                      className="budget__open"
                      aria-label={t('{category}: {spent} of {limit}, {left}. Change the limit', { category: status.category, spent, limit, left })}
                      onClick={() => setOpen(status.category)}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {open !== null && (
        <BudgetDialog
          budget={changing}
          budgets={budgets}
          suggestions={suggestions}
          returnFocusId={changing ? budgetButtonId(changing.category) : SET_ID}
          onSet={(category, amount) => {
            setLimit(category, amount)
            setOpen(null)
          }}
          onRemove={(category) => {
            focusAfter.current = neighbour(category) ?? ''
            remove(category)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  )
}
