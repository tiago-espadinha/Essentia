import { t } from '../../locale'
import { Button, Chip, Dialog } from '@essentia/ui'
import { useEffect, useState, type FormEvent } from 'react'
import { Field } from '../common/Field'
import type { Budget } from '../../domain/budgets'
import { invalid } from '../../domain/forms'
import { formatMoney } from '../../domain/money'
import { overPlanBy } from '../../domain/month'
import { readForm, type FormErrors, type TransactionForm } from '../../domain/transactionForm'
import { suggestionsFor } from '../../domain/categories'
import { cleanCategory, LIMITS, type Transaction, type TransactionFields } from '../../domain/transactions'

interface TransactionDialogProps {
  /** 'new' adds; 'edit' changes `editing`. Also the prefix of every field id. */
  mode: 'new' | 'edit'
  initial: TransactionForm
  /** The transaction being edited, whose old amount the budget hint leaves out. */
  editing?: Transaction
  returnFocusId: string
  /** The account's own categories, suggested after the built-in ones. */
  categories: string[]
  budgets: Budget[]
  transactions: Transaction[]
  onSave: (fields: TransactionFields) => void
  /** Given when editing: the footer then offers Delete. */
  onDelete?: () => void
  onClose: () => void
}

/**
 * New and Edit transaction: Expense or Income, the amount, what it was, its category
 * and day. While the fields hold a valid expense, it says whether it would take its
 * category over this month's budget.
 */
export function TransactionDialog({ mode, initial, editing, returnFocusId, categories, budgets, transactions, onSave, onDelete, onClose }: TransactionDialogProps) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const id = (field: string) => `${mode}-${field}`

  // Runs after the Dialog's own focus, which lands on the first radio: the amount is where both start.
  useEffect(() => {
    document.getElementById(`${mode}-amount`)?.focus()
  }, [mode])

  function change(changes: Partial<TransactionForm>) {
    setForm({ ...form, ...changes })
    setErrors({ ...errors, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = readForm(form)
    if (result.errors) {
      setErrors(result.errors)
      const first = (['amount', 'description', 'category', 'date'] as const).find((key) => result.errors[key])
      document.getElementById(id(first!))?.focus()
      return
    }
    onSave(result.fields)
  }

  const draft = readForm(form)
  const valid = draft.errors ? null : draft.fields
  const over = valid ? overPlanBy(budgets, transactions, valid, editing?.id) : null
  // How far over the category already is without this expense, which the hint then says first.
  const already = over !== null ? overPlanBy(budgets, transactions, { ...valid!, amount: 0 }, editing?.id) : null
  const suggestions = suggestionsFor(form.type, categories)
  const picked = form.category.trim() ? cleanCategory(form.category) : null

  function hint(): string {
    if (over === null) return ''
    const { category } = valid!
    if (already === null) return t('This puts {category} {amount} over plan.', { category, amount: formatMoney(over) })
    return t('{category} is already {already} over its {budget} budget. This makes it {amount} over.', {
      category: category.charAt(0).toLocaleUpperCase() + category.slice(1),
      already: formatMoney(already),
      budget: formatMoney(budgets.find((budget) => budget.category === category)!.amount),
      amount: formatMoney(over),
    })
  }

  return (
    <Dialog
      title={t(mode === 'new' ? 'New transaction' : 'Edit transaction')}
      titleId={id('title')}
      returnFocusId={returnFocusId}
      onClose={onClose}
      footer={<>
        {onDelete && <Button variant="danger" onClick={onDelete}>{t("Delete")}</Button>}
        <Button onClick={onClose}>{t("Cancel")}</Button>
        <Button variant="primary" type="submit" form={id('form')}>{t(mode === 'new' ? 'Add transaction' : 'Save')}</Button>
      </>}
    >
      <form id={id('form')} className="dialog__body transaction-form" onSubmit={submit} noValidate>
        <fieldset className="field">
          <legend className="visually-hidden">{t("Type")}</legend>
          <div className="segmented segmented--tabs">
            {(['expense', 'income'] as const).map((type) => (
              <label key={type} className="segmented__option">
                <input
                  type="radio"
                  name={id('type')}
                  value={type}
                  checked={form.type === type}
                  onChange={() => change({ type })}
                />
                <span>{t(type === 'expense' ? 'Expense' : 'Income')}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field id={id('amount')} label={t("Amount (€)")} error={errors.amount}>
          <div className="amount-field">
            <span className="amount-field__currency" aria-hidden="true">€</span>
            <input
              id={id('amount')}
              className="amount-field__input"
              inputMode="decimal"
              value={form.amount}
              placeholder="0.00"
              autoComplete="off"
              onChange={(event) => change({ amount: event.target.value })}
              {...invalid(id('amount'), errors.amount)}
            />
          </div>
        </Field>
        <Field id={id('description')} label={t("Description")} error={errors.description}>
          <input
            id={id('description')}
            className="input"
            value={form.description}
            maxLength={LIMITS.description}
            autoComplete="off"
            onChange={(event) => change({ description: event.target.value })}
            {...invalid(id('description'), errors.description)}
          />
        </Field>
        <div className="category-chips" role="group" aria-label={t('Suggested categories')}>
          {suggestions.map((category) => (
            <Chip key={category} pressed={picked === category} onClick={() => change({ category })}>
              <span className="category-chips__name">{category}</span>
            </Chip>
          ))}
        </div>
        <div className="field-row">
          <Field id={id('category')} label={t("Category")} error={errors.category}>
            <input
              id={id('category')}
              className="input"
              list={id('categories')}
              value={form.category}
              maxLength={LIMITS.category}
              autoComplete="off"
              onChange={(event) => change({ category: event.target.value })}
              {...invalid(id('category'), errors.category)}
            />
            <datalist id={id('categories')}>
              {suggestions.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </Field>
          <Field id={id('date')} label={t("Date")} error={errors.date}>
            <input
              id={id('date')}
              className="input"
              type="date"
              value={form.date}
              onChange={(event) => change({ date: event.target.value })}
              {...invalid(id('date'), errors.date)}
            />
          </Field>
        </div>
        <p className="dialog__hint" aria-live="polite">
          {hint()}
        </p>
      </form>
    </Dialog>
  )
}
