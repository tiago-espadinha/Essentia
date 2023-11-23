import { Button } from './Button'
import { ReturnIcon } from './icons'

interface PeriodNowProps {
  label: string
  hidden: boolean
  onClick: () => void
  /** Only the icon on phones, the label left to screen readers. */
  compact?: boolean
}

/** The way back to the current period. While hidden it keeps its place, so the title row never changes height. */
export function PeriodNow({ label, hidden, onClick, compact = false }: PeriodNowProps) {
  return (
    <Button className={compact ? 'period-now period-now--compact' : 'period-now'} icon={<span className="period-now__icon"><ReturnIcon /></span>} hidden={hidden} onClick={onClick}>
      <span className="period-now__label">{label}</span>
    </Button>
  )
}
