import { t } from '../../locale'
import { useRef, useState } from 'react'
import { invalid } from '../../domain/forms'
import { amountText, parseAmount } from '../../domain/money'
import { limitId } from './budgetIds'

export const LIMIT_ERROR = 'Enter a monthly limit, like 200 or 150.50.'

interface LimitFieldProps {
  category: string
  /** The saved limit, in cents. */
  amount: number
  onSet: (amount: number) => void
  /** `byKey` when Enter removed it, and focus has to go somewhere else. */
  onRemove: (byKey: boolean) => void
}

/** A budget's limit typed in place: Enter or leaving saves it, Escape puts the saved one back, emptying it removes the budget. */
export function LimitField({ category, amount, onSet, onRemove }: LimitFieldProps) {
  // What is being typed; null shows the saved limit.
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  // The same, readable by a blur that follows a save before the next render.
  const pending = useRef<string | null>(null)
  const id = limitId(category)

  function type(value: string | null) {
    pending.current = value
    setDraft(value)
    setError(undefined)
  }

  function commit(byKey: boolean) {
    const text = pending.current
    if (text === null) return
    if (!text.trim()) {
      type(null)
      onRemove(byKey)
      return
    }
    const next = parseAmount(text)
    if (next === null) {
      setError(LIMIT_ERROR)
      return
    }
    type(null)
    if (next !== amount) onSet(next)
  }

  return (
    <span className="budget__field">
      <span className="budget__box">
        <span aria-hidden="true">€</span>
        <input
          id={id}
          className="input"
          inputMode="decimal"
          autoComplete="off"
          aria-label={t('Monthly limit for {category} (€)', { category })}
          value={draft ?? amountText(amount)}
          onChange={(event) => type(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit(true)
            else if (event.key === 'Escape') type(null)
          }}
          // Switching windows blurs a field that keeps focus: nothing is left, so nothing is saved.
          onBlur={(event) => {
            if (document.activeElement !== event.target) commit(false)
          }}
          {...invalid(id, error)}
        />
      </span>
      {error && <span id={`${id}-error`} className="field-error" role="alert">{t(error)}</span>}
    </span>
  )
}
