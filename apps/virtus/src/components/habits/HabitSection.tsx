import { t } from '../../locale'
import { formatNumber } from '@essentia/ui'
import type { ReactNode } from 'react'

interface HabitSectionProps {
  id: string
  title: string
  count: number
  children: ReactNode
}

/** A titled group of Today's rows; renders nothing when the group is empty. */
export function HabitSection({ id, title, count, children }: HabitSectionProps) {
  if (count === 0) return null
  return (
    <section className={`habit-group habit-group--${id.replace('section-', '')}`} aria-labelledby={id}>
      <div className="habit-group__head">
        <h2 id={id} className="habit-group__title">{t(title)}</h2>
        <span className="habit-group__count">
          {formatNumber(count)}
          <span className="visually-hidden"> {count === 1 ? t('habit') : t('habits')}</span>
        </span>
      </div>
      <ul className="habits">{children}</ul>
    </section>
  )
}
