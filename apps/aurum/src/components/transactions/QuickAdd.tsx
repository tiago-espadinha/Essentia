import { t } from '../../locale'
import { PlusIcon } from '@essentia/ui'
import { useState, type FormEvent, type RefObject } from 'react'
import { parseQuickAdd, QUICK_ADD_HINT } from '../../domain/quickAdd'
import { DEFAULT_CATEGORY, todayKey, type TransactionFields } from '../../domain/transactions'

interface QuickAddProps {
  inputRef: RefObject<HTMLInputElement | null>
  /** The account's own categories, recognised at the end of a line as the built-in ones are. */
  categories: string[]
  onAdd: (fields: TransactionFields) => void
}

/** One line in, one transaction out, dated today; details can be changed afterwards with Edit. */
export function QuickAdd({ inputRef, categories, onAdd }: QuickAddProps) {
  const [input, setInput] = useState('')
  const [error, setError] = useState(false)
  // Counts refused submits; each one remounts the alert so it is announced again.
  const [refusals, setRefusals] = useState(0)
  // Read as it is typed, so income is visible before it is saved.
  const parsed = error ? null : parseQuickAdd(input, categories)
  const income = parsed?.type === 'income'
  const filedUnder = parsed && parsed.category !== DEFAULT_CATEGORY ? parsed.category : null

  function submit(event: FormEvent) {
    event.preventDefault()
    const line = parseQuickAdd(input, categories)
    if (line) {
      onAdd({ ...line, date: todayKey() })
      setInput('')
      setError(false)
    } else {
      setError(true)
      setRefusals(refusals + 1)
    }
    inputRef.current?.focus()
  }

  return (
    <form className="add" onSubmit={submit} noValidate>
      <label className="visually-hidden" htmlFor="add-transaction">
        {t("Quick add")}</label>
      <div className="ui-field add__field">
        <PlusIcon />
        <input
          ref={inputRef}
          id="add-transaction"
          className={income ? 'ui-field__input input--income' : 'ui-field__input'}
          value={input}
          onChange={(event) => {
            setInput(event.target.value)
            setError(false)
          }}
          placeholder={t("Coffee €3.50, or +Salary €2100")}
          autoComplete="off"
          aria-invalid={error}
          aria-describedby="add-transaction-hint"
        />
        <kbd className="add__key" aria-hidden="true">Enter</kbd>
        {/* Enter adds; the button is there for the form, not for the eye. */}
        <button type="submit" hidden>
          {t("Add transaction")}
        </button>
      </div>
      {error ? (
        <p key={refusals} id="add-transaction-hint" className="field-error" role="alert">
          {t(QUICK_ADD_HINT)}
        </p>
      ) : filedUnder ? (
        <p id="add-transaction-hint" className={income ? 'add__hint add__hint--income' : 'add__hint'} aria-live="polite">
          {t(income ? 'Will be added as income under “{category}”.' : 'Will be filed under “{category}”.', { category: filedUnder })}
        </p>
      ) : income ? (
        <p id="add-transaction-hint" className="add__hint add__hint--income" aria-live="polite">
          {t("Will be added as income. End with a category to file it.")}</p>
      ) : (
        <p id="add-transaction-hint" className="add__hint" aria-live="polite">
          {t("A + at the start or on the amount records income. End with a category, like “housing”, to file it.")}</p>
      )}
    </form>
  )
}
