import { t } from '../../locale'
import { ChevronLeftIcon, ChevronRightIcon, IconButton } from '@essentia/ui'
import type { MouseEvent } from 'react'
import { addMonths } from '../../domain/insights'

interface MonthArrowsProps {
  month: string
  range: { first: string; last: string }
  onChange: (month: string) => void
}

/**
 * Previous and next month, each unavailable at its end of the range. An arrow that
 * reaches its end hands focus to the other, so the keyboard is not dropped.
 */
export function MonthArrows({ month, range, onChange }: MonthArrowsProps) {
  function step(by: -1 | 1, event: MouseEvent<HTMLButtonElement>) {
    const next = addMonths(month, by)
    onChange(next)
    if (next === (by < 0 ? range.first : range.last)) {
      const other = event.currentTarget.parentElement?.querySelectorAll('button')[by < 0 ? 1 : 0]
      other?.focus()
    }
  }
  return (
    <div className="month-arrows">
      <IconButton label={t('Previous month')} icon={<ChevronLeftIcon />} disabled={month <= range.first}
        onClick={(event) => step(-1, event)} />
      <IconButton label={t('Next month')} icon={<ChevronRightIcon />} disabled={month >= range.last}
        onClick={(event) => step(1, event)} />
    </div>
  )
}
