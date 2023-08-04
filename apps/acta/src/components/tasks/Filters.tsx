import { Chip } from '@essentia/ui'
import { t } from '../../locale'
import { FILTER_LABELS, TASK_FILTERS, type TaskFilter } from '../../domain/tasks'

interface FiltersProps {
  filter: TaskFilter
  onChange: (filter: TaskFilter) => void
}

export function Filters({ filter, onChange }: FiltersProps) {
  return (
    <div className="filters" role="group" aria-label={t('Filter tasks')}>
      {TASK_FILTERS.map((value) => (
        <Chip key={value} pressed={filter === value} onClick={() => onChange(value)}>
          {t(FILTER_LABELS[value])}
        </Chip>
      ))}
    </div>
  )
}
