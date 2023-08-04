import { t } from '../../locale'
import { OverviewFigure } from '@essentia/ui'
import type { ReactNode } from 'react'
import { spendingByCategory } from '../../domain/insights'
import { formatMoney } from '../../domain/money'
import { monthOverview } from '../../domain/month'
import type { Transaction } from '../../domain/transactions'

interface MonthOverviewProps {
  transactions: Transaction[]
  month: string
  /** The month's name as the title row shows it. */
  name: string
  /** The month arrows, shown here on phone, where the title row is hidden. */
  arrows: ReactNode
}

/**
 * What is left of the month's income, then what came in and went out and where it
 * went. The 320 px column from 1024 px; above the list below that, where the phone
 * keeps only the figure and its arrows.
 */
export function MonthOverview({ transactions, month, name, arrows }: MonthOverviewProps) {
  const overview = monthOverview(transactions, month)
  const spending = spendingByCategory(transactions, month)
  const over = overview.balance < 0

  return (
    <aside className="aurum-side" aria-label={t('Overview')}>
      <div className="aurum-side__figure">
        <OverviewFigure
          label={t(over ? 'Over in {month}' : 'Left in {month}', { month: name })}
          value={formatMoney(Math.abs(overview.balance))}
          caption={
            overview.income > 0
              ? t(over ? 'beyond {amount} in' : 'of {amount} in', { amount: formatMoney(overview.income) })
              : t(over ? 'with nothing in' : 'Nothing in yet')
          }
          progress={overview.share ?? undefined}
        />
        <div className="aurum-side__arrows">{arrows}</div>
      </div>
      <dl className="aurum-facts">
        <div className="aurum-facts__row">
          <dt>{t('In')}</dt>
          <dd className="amount amount--income">{formatMoney(overview.income)}</dd>
        </div>
        <div className="aurum-facts__row">
          <dt>{t('Out')}</dt>
          <dd className="amount">{formatMoney(overview.expenses)}</dd>
        </div>
      </dl>
      {spending.length > 0 && (
        <section className="aurum-side__spend" aria-labelledby="where-title">
          {/* Not a heading: the column comes before the page's h1. */}
          <p id="where-title" className="ui-overview__label">{t('Where it went')}</p>
          <ul className="went">
            {spending.map(({ category, amount, share }) => (
              <li key={category} className="went__item">
                <span className="went__name">{category}</span>
                <span className="amount">{formatMoney(amount)}</span>
                <span className="went__track" aria-hidden="true">
                  <span className="went__fill" style={{ width: `${share * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  )
}
