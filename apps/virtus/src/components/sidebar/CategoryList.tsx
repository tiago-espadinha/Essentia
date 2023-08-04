import { formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import type { Habit } from '../../domain/habits'
import { CategoryMarker } from '../common/CategoryMarker'

interface CategoryListProps {
  habits: Habit[]
  categories: string[]
  category: string | null
  onChange: (category: string | null) => void
  /** Mark the pressed row as the place focus starts when its dialog opens. */
  autoFocusPressed?: boolean
}

/** All habits, then one row per category with its count; the current one is pressed. */
export function CategoryList({ habits, categories, category, onChange, autoFocusPressed = false }: CategoryListProps) {
  const rows = [
    { name: null, label: t('All habits'), count: habits.length },
    ...categories.map((name) => ({ name, label: name, count: habits.filter((habit) => habit.category === name).length })),
  ]
  return (
    <ul className="category-list">
      {rows.map((row) => (
        <li key={row.name ?? ''}>
          <button type="button" className="category-list__row" aria-pressed={category === row.name}
            data-autofocus={autoFocusPressed && category === row.name ? '' : undefined} onClick={() => onChange(row.name)}>
            {row.name === null ? <span className="category-list__spacer" /> : <CategoryMarker category={row.name} />}
            <span className="category-list__name">{row.label}</span>
            <span className="visually-hidden">, </span>
            <span className="category-list__count">{formatNumber(row.count)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
