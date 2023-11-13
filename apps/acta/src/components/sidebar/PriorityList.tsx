import { Chip, formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import { PRIORITY_LABELS, type Priority } from '../../domain/tasks'

export interface PriorityListProps {
  priorities: { priority: Priority; count: number }[]
  priority: Priority | null
  onPriority: (priority: Priority | null) => void
}

/** One chip per priority in use with its count; pressing the current one clears it. */
export function PriorityList({ priorities, priority, onPriority, autoFocusFirst = false }: PriorityListProps & { autoFocusFirst?: boolean }) {
  return (
    <ul className="priority-list">
      {priorities.map((use, index) => (
        <li key={use.priority}>
          <Chip pressed={priority === use.priority} data-autofocus={autoFocusFirst && index === 0 ? '' : undefined}
            onClick={() => onPriority(priority === use.priority ? null : use.priority)}>
            {t(PRIORITY_LABELS[use.priority])}
            <span className="visually-hidden">, </span>
            <span className="priority-list__count">{formatNumber(use.count)}</span>
          </Chip>
        </li>
      ))}
    </ul>
  )
}
