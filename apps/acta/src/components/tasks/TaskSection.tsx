import { ChevronDownIcon, formatNumber } from '@essentia/ui'
import { useState, type ReactNode } from 'react'
import { t } from '../../locale'

interface TaskSectionProps {
  id: string
  title: string
  count: number
  /** Below 768 px the group is one "Done · N" row that opens on tap, folded on each visit. */
  foldable?: boolean
  /** Opens the fold while something inside needs to be seen. */
  heldOpen?: boolean
  children: ReactNode
}

/** A titled group of Today's rows; renders nothing when the group is empty. */
export function TaskSection({ id, title, count, foldable = false, heldOpen = false, children }: TaskSectionProps) {
  const [open, setOpen] = useState(false)
  // Kept open afterwards, so the row does not fold away from under the focus.
  if (heldOpen && !open) setOpen(true)
  if (count === 0) {
    // Folded again when the group comes back in the same visit.
    if (open) setOpen(false)
    return null
  }
  const listId = `${id}-list`
  return (
    <section className={foldable ? 'task-group task-group--foldable' : 'task-group'} aria-labelledby={id}>
      <div className="task-group__head">
        <h2 id={id} className="task-group__title">{title}</h2>
        <span className="task-group__count">
          {formatNumber(count)}
          <span className="visually-hidden"> {count === 1 ? t('task') : t('tasks')}</span>
        </span>
      </div>
      {foldable && (
        <button type="button" className="task-group__fold" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          {t('{title} · {count}', { title, count: formatNumber(count) })}
          <ChevronDownIcon />
        </button>
      )}
      <ul id={listId} className={foldable && !open ? 'tasks tasks--folded' : 'tasks'} aria-labelledby={id}>{children}</ul>
    </section>
  )
}
