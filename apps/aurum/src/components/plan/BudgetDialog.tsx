import { t } from '../../locale'
import { Button, Dialog } from '@essentia/ui'
import { useState, type FormEvent } from 'react'
import type { Budget } from '../../domain/budgets'
import { invalid } from '../../domain/forms'
import { amountText, parseAmount } from '../../domain/money'
import { cleanCategory, LIMITS } from '../../domain/transactions'
import { Field } from '../common/Field'
import { LIMIT_ERROR } from './LimitField'

interface BudgetDialogProps {
  /** The budget whose limit changes; without it, the dialog sets one for a category that has none. */
  budget?: Budget
  budgets: Budget[]
  suggestions: string[]
  returnFocusId: string
  onSet: (category: string, amount: number) => void
  onRemove: (category: string) => void
  onClose: () => void
}

interface Errors {
  category?: string
  amount?: string
}

export function BudgetDialog({ budget, budgets, suggestions, returnFocusId, onSet, onRemove, onClose }: BudgetDialogProps) {
  const [form, setForm] = useState({ category: budget?.category ?? '', amount: budget ? amountText(budget.amount) : '' })
  const [errors, setErrors] = useState<Errors>({})
  // As it was on opening: a sync's newer limit is not written over by an untouched Save.
  const [opened] = useState(budget?.amount)

  function change(changes: Partial<typeof form>) {
    setForm({ ...form, ...changes })
    setErrors({ ...errors, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    // As in the table, an emptied limit removes the budget.
    if (budget && !form.amount.trim()) return onRemove(budget.category)
    const category = budget ? budget.category : cleanCategory(form.category)
    const amount = parseAmount(form.amount)
    const found: Errors = {
      category: budget ? undefined
        : !form.category.trim() ? 'Name the category this limit is for.'
          : budgets.some((other) => other.category === category) ? 'That category already has a budget.'
            : undefined,
      amount: amount === null ? LIMIT_ERROR : undefined,
    }
    if (found.category || found.amount) {
      setErrors(found)
      document.getElementById(found.category ? 'budget-category' : 'budget-amount')?.focus()
      return
    }
    if (amount === opened) return onClose()
    onSet(category, amount!)
  }

  return (
    <Dialog
      title={budget ? t('Budget for {category}', { category: budget.category }) : t('Set a budget')}
      titleId="budget-title"
      returnFocusId={returnFocusId}
      onClose={onClose}
      footer={<>
        {budget && <Button variant="danger" onClick={() => onRemove(budget.category)}>{t('Remove')}</Button>}
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="primary" type="submit" form="budget-form">{t(budget ? 'Save' : 'Set budget')}</Button>
      </>}
    >
      <form id="budget-form" className="dialog__body transaction-form" onSubmit={submit} noValidate>
        {!budget && (
          <Field id="budget-category" label={t('Category')} error={errors.category}>
            <input
              id="budget-category"
              className="input"
              list="budget-categories"
              value={form.category}
              maxLength={LIMITS.category}
              autoComplete="off"
              onChange={(event) => change({ category: event.target.value })}
              {...invalid('budget-category', errors.category)}
            />
            <datalist id="budget-categories">
              {suggestions.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </Field>
        )}
        <Field id="budget-amount" label={t('Monthly limit (€)')} error={errors.amount}>
          <input
            id="budget-amount"
            className="input"
            inputMode="decimal"
            value={form.amount}
            autoComplete="off"
            onChange={(event) => change({ amount: event.target.value })}
            {...invalid('budget-amount', errors.amount)}
          />
        </Field>
      </form>
    </Dialog>
  )
}
