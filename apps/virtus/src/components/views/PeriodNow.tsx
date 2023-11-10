import { Button, ReturnIcon } from '@essentia/ui'

/** The way back to the current week, month or year. While hidden it keeps its place, so the title row never changes height. */
export function PeriodNow({ label, hidden, onClick }: { label: string; hidden: boolean; onClick: () => void }) {
  return (
    <Button className="period-now" icon={<span className="period-now__icon"><ReturnIcon /></span>} hidden={hidden} onClick={onClick}>
      <span className="period-now__label">{label}</span>
    </Button>
  )
}
