import { Chip, formatNumber } from '@essentia/ui'
import type { Habit } from '../domain/habits'
import { tagCounts } from '../domain/habits'

interface TagListProps {
  habits: Habit[]
  tag: string | null
  onChange: (tag: string | null) => void
}

/** One chip per tag in use with its count; pressing the current one clears it. */
export function TagList({ habits, tag, onChange }: TagListProps) {
  return (
    <ul className="tag-list">
      {tagCounts(habits).map(({ tag: name, count }) => (
        <li key={name}>
          <Chip pressed={tag === name} onClick={() => onChange(tag === name ? null : name)}>
            #{name}
            <span className="visually-hidden">, </span>
            <span className="tag-list__count">{formatNumber(count)}</span>
          </Chip>
        </li>
      ))}
    </ul>
  )
}
