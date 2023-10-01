import { t } from '../../locale'
import { ChevronDownIcon, formatNumber } from '@essentia/ui'
import { useState, type ReactNode } from 'react'

interface HabitSectionProps {
  id: string
  title: string
  count: number
  /** Below 768 px the group is one "Done · N" row that opens on tap, folded on each visit. */
  foldable?: boolean
  children: ReactNode
}

/** A titled group of Today's rows; renders nothing when the group is empty. */
export function HabitSection({ id, title, count, foldable = false, children }: HabitSectionProps) {
  const [open, setOpen] = useState(false)
  if (count === 0) {
    // Folded again when the group comes back in the same visit.
    if (open) setOpen(false)
    return null
  }
  const listId = `${id}-list`
  return (
    <section className={`habit-group habit-group--${id.replace('section-', '')}`} aria-labelledby={id}>
      <div className="habit-group__head">
        <h2 id={id} className="habit-group__title">{title}</h2>
        <span className="habit-group__count">
          {formatNumber(count)}
          <span className="visually-hidden"> {count === 1 ? t('habit') : t('habits')}</span>
        </span>
      </div>
      {foldable && (
        <button type="button" className="habit-group__fold" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          {t('{title} · {count}', { title, count: formatNumber(count) })}
          <ChevronDownIcon />
        </button>
      )}
      <ul id={listId} className={foldable && !open ? 'habits habits--folded' : 'habits'}>{children}</ul>
    </section>
  )
}
