import type { ReactNode } from 'react'
import { formatNumber } from '../domain/locale'
import '../ui.css'

export interface CategoryRow {
  /** The category the row picks; null for the "All …" row. */
  name: string | null
  label: string
  /** A number of items, or text such as an amount. */
  count: number | string
  /** Read in place of `count` when it says too little on its own, such as an amount's direction. */
  countLabel?: string
  marker?: ReactNode
}

/** The desk sidebar's category rows, each with its count or amount; the chosen one is pressed. */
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
            <span className="category-list__count" aria-hidden={row.countLabel === undefined ? undefined : true}>
              {typeof row.count === 'number' ? formatNumber(row.count) : row.count}
            </span>
            {row.countLabel !== undefined && <span className="visually-hidden">{row.countLabel}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}
