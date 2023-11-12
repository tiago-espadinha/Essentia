import { CategoryList as CategoryRows } from '@essentia/ui'
import { t } from '../../locale'
import type { Habit } from '../../domain/habits'
import { CategoryMarker } from '../common/CategoryMarker'

interface CategoryListProps {
  habits: Habit[]
  categories: string[]
  category: string | null
  onChange: (category: string | null) => void
  autoFocusPressed?: boolean
}

/** All habits, then one row per category with its count. */
export function CategoryList({ habits, categories, category, onChange, autoFocusPressed }: CategoryListProps) {
  const rows = [
    { name: null, label: t('All habits'), count: habits.length },
    ...categories.map((name) => ({ name, label: name, count: habits.filter((habit) => habit.category === name).length, marker: <CategoryMarker category={name} /> })),
  ]
  return <CategoryRows rows={rows} selected={category} onChange={onChange} autoFocusPressed={autoFocusPressed} />
}
