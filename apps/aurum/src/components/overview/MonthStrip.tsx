import { formatDate, formatNumber } from '@essentia/ui'
import { useEffect, useRef } from 'react'
import { stripMonths } from '../../domain/month'
import { formatMoney } from '../../domain/money'
import { monthLabel, monthOf, type Transaction } from '../../domain/transactions'
import { t } from '../../locale'

const METER = 'M3 5.4C40 4.3 78 6.1 118 4.9C150 4.1 176 5.7 197 4.7'

const shortMonth = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return formatDate(new Date(year, number - 1, 1), { month: 'short' })
}

/** Whole euros: the chip is narrow, and its name carries the cents. */
const roundMoney = (cents: number) => formatNumber(cents / 100, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

interface MonthStripProps {
  transactions: Transaction[]
  today: string
  shown: string
  /** The earliest month within reach, as for the arrows. */
  first: string
  onPick: (month: string) => void
}

/** The last ten months, each with its spending against the most expensive of them; the shown one is pressed. */
export function MonthStrip({ transactions, today, shown, first, onPick }: MonthStripProps) {
  const months = stripMonths(transactions, today)
  const most = Math.max(...months.map((m) => m.expenses))
  const strip = useRef<HTMLDivElement>(null)

  // Bring the shown month's chip into view, scrolling the strip only and never the page.
  useEffect(() => {
    const chip = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip.current || !chip) return
    const { scrollLeft, clientWidth } = strip.current
    if (chip.offsetLeft < scrollLeft) strip.current.scrollLeft = chip.offsetLeft
    else if (chip.offsetLeft + chip.offsetWidth > scrollLeft + clientWidth) strip.current.scrollLeft = chip.offsetLeft + chip.offsetWidth - clientWidth
  }, [shown])

  return (
    <div ref={strip} className="month-strip" role="group" aria-label={t('Recent months, what went out')}>
      {months.map(({ month, expenses }) => (
        <button key={month} type="button" className="month-strip__chip" aria-pressed={month === shown} disabled={month < first}
          aria-label={t(month === monthOf(today) ? '{month}, this month, {amount} out' : '{month}, {amount} out', { month: monthLabel(month), amount: formatMoney(expenses) })} onClick={() => onPick(month)}>
          <span className="month-strip__label">
            {month === monthOf(today)
              ? <><span className="month-strip__wide">{t('This month')}</span><span className="month-strip__narrow">{shortMonth(month)}</span></>
              : shortMonth(month)}
          </span>
          <svg className="month-strip__meter" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
            <path d={METER} className="month-strip__track" />
            {expenses > 0 && <path d={METER} pathLength={100} strokeDasharray={`${(expenses / most) * 100} 100`} className="month-strip__fill" />}
          </svg>
          <span className="month-strip__amount">{roundMoney(expenses)}</span>
        </button>
      ))}
    </div>
  )
}
