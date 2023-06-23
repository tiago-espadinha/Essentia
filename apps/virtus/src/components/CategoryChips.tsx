import { Chip } from '@essentia/ui'
import { t } from '../locale'
import { CategoryMarker } from './CategoryMarker'

interface CategoryChipsProps {
  categories: string[]
  category: string | null
  onChange: (category: string | null) => void
}

/** Always shown above Today's list; one category filters nothing, so it shows no chips. */
export function CategoryChips({ categories, category, onChange }: CategoryChipsProps) {
  if (categories.length < 2) return null
  return (
    <div className="virtus-chips" role="group" aria-label={t('Category')}>
      <Chip pressed={category === null} onClick={() => onChange(null)}>{t('All')}</Chip>
      {categories.map((name) => (
        <Chip key={name} pressed={category === name} onClick={() => onChange(category === name ? null : name)}>
          <CategoryMarker category={name} />
          {name}
        </Chip>
      ))}
    </div>
  )
}
