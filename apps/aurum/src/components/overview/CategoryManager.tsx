import { Button, CategoryMarker, Dialog, SelectBox } from '@essentia/ui'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { t } from '../../locale'
import { readCategoryName, type CategoryUse } from '../../domain/categories'
import { invalid } from '../../domain/forms'
import { formatMoney } from '../../domain/money'
import { CATEGORIES, DEFAULT_CATEGORY, LIMITS } from '../../domain/transactions'
import { Field } from '../common/Field'

interface CategoryManagerProps {
  uses: CategoryUse[]
  /** False until the account's budgets and recurring items have been read. */
  ready: boolean
  toneOf: (category: string) => number
  /** The control that opened the dialog, which gets focus back. */
  returnFocusId: string
  onMove: (from: string, to: string) => void
  onClose: () => void
}

type Mode = 'rename' | 'remove'

const DONE_ID = 'manage-done'

/** A row's button by category name; an id may hold any character but a space. */
const buttonId = (mode: Mode, name: string) => `category-${mode}-${encodeURIComponent(name)}`

const count = (n: number, one: string, many: string) => t(n === 1 ? one : many, { count: n })

function usesText(use: CategoryUse): string {
  const parts = []
  if (use.transactions) parts.push(count(use.transactions, '{count} transaction', '{count} transactions'))
  if (use.recurring) parts.push(count(use.recurring, '{count} recurring item', '{count} recurring items'))
  if (use.budget) parts.push(t('{amount} budget', { amount: formatMoney(use.budget.amount) }))
  return parts.join(' · ')
}

/** Every category in use, each renamed or merged into another, or removed by moving its uses elsewhere. */
export function CategoryManager({ uses, ready, toneOf, returnFocusId, onMove, onClose }: CategoryManagerProps) {
  const [changing, setChanging] = useState<{ mode: Mode; name: string } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  // What takes focus once the rows have rendered: a row's editor replaces its buttons.
  const focusAfter = useRef<string | null>(null)

  useEffect(() => {
    // A sync can take away the row that had focus, which would leave it outside the dialog.
    const lost = focusAfter.current === null && document.activeElement === document.body
    const id = lost ? DONE_ID : focusAfter.current
    if (id === null) return
    document.getElementById(id)?.focus({ preventScroll: lost })
    focusAfter.current = null
  })

  // Nor is its editor offered again if the category comes back.
  if (changing && !uses.some((use) => use.name === changing.name)) setChanging(null)

  function open(mode: Mode, name: string) {
    setChanging({ mode, name })
    focusAfter.current = mode === 'rename' ? 'category-name' : 'category-target'
  }

  function cancel(mode: Mode, name: string) {
    setChanging(null)
    focusAfter.current = buttonId(mode, name)
  }

  function move(from: string, to: string) {
    onMove(from, to)
    setChanging(null)
    // The category everything now sits under.
    focusAfter.current = buttonId('rename', to)
    setAnnouncement(t('Everything filed under “{from}” is now under “{to}”.', { from, to }))
  }

  return (
    <Dialog
      title={t('Categories')}
      titleId="manage-title"
      returnFocusId={returnFocusId}
      onClose={onClose}
      footer={<Button id={DONE_ID} variant="primary" onClick={onClose}>{t('Done')}</Button>}
    >
      <div className="dialog__body manage">
        <p className="manage__intro">
          {t('Renaming a category changes it everywhere it is used; removing one moves its uses to another. Nothing is deleted.')}
        </p>
        <p className="visually-hidden" role="status">{announcement}</p>
        {!ready ? (
          <div className="skeleton" role="status" aria-label={t('Loading your categories')}>
            <span className="skeleton__line" />
            <span className="skeleton__line" />
          </div>
        ) : (
          <ul className="manage__list">
            {uses.map((use) => (
              <li key={use.name} className="manage__row">
                <CategoryMarker tone={toneOf(use.name)} />
                {changing?.name === use.name ? (
                  <CategoryEditor
                    mode={changing.mode}
                    use={use}
                    uses={uses}
                    onMove={move}
                    onCancel={() => cancel(changing.mode, use.name)}
                  />
                ) : (
                  <>
                    <div className="manage__text">
                      <p className="manage__name">{use.name}</p>
                      <p className="manage__uses">{usesText(use)}</p>
                    </div>
                    <div className="manage__actions">
                      {(['rename', 'remove'] as const).map((mode) => (
                        <button key={mode} id={buttonId(mode, use.name)} type="button" className="row__action" onClick={() => open(mode, use.name)}>
                          {t(mode === 'rename' ? 'Rename' : 'Remove')}
                          <span className="visually-hidden"> “{use.name}”</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  )
}

interface CategoryEditorProps {
  mode: Mode
  use: CategoryUse
  uses: CategoryUse[]
  onMove: (from: string, to: string) => void
  onCancel: () => void
}

function CategoryEditor({ mode, use, uses, onMove, onCancel }: CategoryEditorProps) {
  const others = uses.filter((other) => other.name !== use.name)
  const targets = [...new Set([...CATEGORIES.expense, ...CATEGORIES.income, ...others.map((other) => other.name)])]
    .filter((name) => name !== use.name)
    .sort((a, b) => a.localeCompare(b))
  const [value, setValue] = useState(mode === 'rename' ? use.name : use.name === DEFAULT_CATEGORY ? targets[0] : DEFAULT_CATEGORY)
  const [error, setError] = useState<string>()
  const read = mode === 'rename' ? readCategoryName(value, use.name) : { name: value }
  const to = read.name
  const target = others.find((other) => other.name === to)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (to === undefined) {
      setError(read.error)
      document.getElementById('category-name')?.focus()
      return
    }
    onMove(use.name, to)
  }

  // Esc leaves the row's editor, not the whole dialog.
  function escape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
    event.preventDefault()
    onCancel()
  }

  return (
    <form className="manage__editor" onSubmit={submit} onKeyDown={escape} noValidate>
      {mode === 'rename' ? (
        <Field id="category-name" label={t('New name for “{name}”', { name: use.name })} error={error}>
          <input
            id="category-name"
            className="input"
            list="category-names"
            value={value}
            maxLength={LIMITS.category}
            autoComplete="off"
            onChange={(event) => {
              setValue(event.target.value)
              setError(undefined)
            }}
            {...invalid('category-name', error, 'category-outcome')}
          />
          <datalist id="category-names">
            {others.map((other) => (
              <option key={other.name} value={other.name} />
            ))}
          </datalist>
        </Field>
      ) : (
        <Field id="category-target" label={t('Move the uses of “{name}” to', { name: use.name })}>
          <SelectBox>
            <select id="category-target" className="input" value={value} onChange={(event) => setValue(event.target.value)} aria-describedby="category-outcome">
              {targets.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </SelectBox>
        </Field>
      )}
      <p id="category-outcome" className="manage__outcome" aria-live={mode === 'remove' ? 'polite' : undefined}>
        {to !== undefined && outcome(use, to, target)}
      </p>
      <div className="manage__confirm">
        <button type="button" className="button-ghost" onClick={onCancel}>
          {t('Cancel')}
        </button>
        <button type="submit" className="button-primary" aria-describedby="category-outcome">
          {t(mode === 'remove' ? 'Move and remove' : target ? 'Merge' : 'Rename')}
        </button>
      </div>
    </form>
  )
}

/** What confirming will do, said before it is done. */
function outcome(use: CategoryUse, to: string, target: CategoryUse | undefined): string {
  const lines = [t('Moves to “{to}”: {uses}.', { to, uses: usesText(use) })]
  if (target) lines.push(t('“{to}” already exists, so the two become one category.', { to }))
  if (target?.budget && use.budget) {
    lines.push(t('“{to}” keeps its {amount} budget; the {old} budget of “{from}” goes.', {
      to,
      amount: formatMoney(target.budget.amount),
      old: formatMoney(use.budget.amount),
      from: use.name,
    }))
  }
  return lines.join(' ')
}
