import { CategoryList, CategoryMarker } from '@essentia/ui'
import { t } from '../../locale'

export interface CategoriesProps {
  categories: { name: string; count: number }[]
  /** Every task, for the "All tasks" row. */
  total: number
  category: string | null
  /** The hue each category shows, chosen or automatic. */
  toneOf: (category: string) => number
  onCategory: (category: string | null) => void
}

/** All tasks, then one row per category. One category filters nothing, so its rows would only repeat the list. */
export function ActaCategories({ categories, total, category, toneOf, onCategory, autoFocusPressed }: CategoriesProps & { autoFocusPressed?: boolean }) {
  if (categories.length < 2) return null
  const rows = [
    { name: null, label: t('All tasks'), count: total },
    ...categories.map((use) => ({ name: use.name, label: use.name, count: use.count, marker: <CategoryMarker tone={toneOf(use.name)} /> })),
  ]
  // Pressing the chosen category again clears it.
  return <CategoryList rows={rows} selected={category} onChange={(name) => onCategory(name === category ? null : name)} autoFocusPressed={autoFocusPressed} />
}
