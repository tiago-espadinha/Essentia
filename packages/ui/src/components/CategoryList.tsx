import type { ReactNode } from 'react'
import { formatNumber } from '../domain/locale'
import '../ui.css'

export interface CategoryRow {
  /** The category the row picks; null for the "All …" row. */
  name: string | null
  label: string
  count: number
  marker?: ReactNode
}

/** The desk sidebar's category rows, each with its count; the chosen one is pressed. */
export function CategoryList({ rows, selected, onChange, autoFocusPressed = false }: {
  rows: CategoryRow[]
  selected: string | null
  onChange: (name: string | null) => void
  /** Mark the pressed row as the place focus starts when its dialog opens. */
  autoFocusPressed?: boolean
}) {
  return (
    <ul className="category-list">
      {rows.map((row) => (
        <li key={row.name ?? ''}>
          <button type="button" className="category-list__row" aria-pressed={selected === row.name}
            data-autofocus={autoFocusPressed && selected === row.name ? '' : undefined} onClick={() => onChange(row.name)}>
            {row.marker ?? <span className="category-list__spacer" />}
            <span className="category-list__name">{row.label}</span>
            <span className="visually-hidden">, </span>
            <span className="category-list__count">{formatNumber(row.count)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
