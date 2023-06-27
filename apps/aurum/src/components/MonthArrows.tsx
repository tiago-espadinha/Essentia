import { t } from '../locale'
import { ChevronLeftIcon, ChevronRightIcon, IconButton } from '@essentia/ui'
import { addMonths } from '../domain/insights'

interface MonthArrowsProps {
  month: string
  range: { first: string; last: string }
  onChange: (month: string) => void
}

/** Previous and next month, each unavailable at its end of the range. */
export function MonthArrows({ month, range, onChange }: MonthArrowsProps) {
  return (
    <div className="month-arrows">
      <IconButton label={t('Previous month')} icon={<ChevronLeftIcon />} disabled={month <= range.first}
        onClick={() => onChange(addMonths(month, -1))} />
      <IconButton label={t('Next month')} icon={<ChevronRightIcon />} disabled={month >= range.last}
        onClick={() => onChange(addMonths(month, 1))} />
    </div>
  )
}
