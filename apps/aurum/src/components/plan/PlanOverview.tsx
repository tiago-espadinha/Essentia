import { t } from '../../locale'
import { formatNumber, StatStrip } from '@essentia/ui'
import type { CSSProperties } from 'react'
import { budgetStatus, type Budget } from '../../domain/budgets'
import { formatMoney } from '../../domain/money'
import { planSummary } from '../../domain/month'
import { matchesCategory, type Transaction, type TransactionFilter } from '../../domain/transactions'

interface PlanOverviewProps {
  budgets: Budget[]
  /** False until the account's budgets have been read. */
  ready: boolean
  transactions: Transaction[]
  month: string
  /** The month's name, for the strip's label. */
  name: string
  /** Narrows the table's rows; the four figures stay for the whole month. */
  filter: TransactionFilter
}

/** The month against its plan: four figures, then each budget's planned and spent. */
export function PlanOverview({ budgets, ready, transactions, month, name, filter }: PlanOverviewProps) {
  const planned = ready && budgets.length > 0
  const summary = planSummary(budgets, transactions, month)
  const none = '—'
  const rows = budgetStatus(budgets, transactions, month).filter((status) => matchesCategory(status.category, filter))
  const figures = [
    { label: t('Planned'), value: planned ? formatMoney(summary.planned) : none },
    { label: t('Spent'), value: formatMoney(summary.spent) },
    {
      label: t(planned && summary.difference < 0 ? 'Over plan' : 'Under plan'),
      value: planned ? formatMoney(Math.abs(summary.difference)) : none,
    },
    { label: t('Categories over'), value: planned ? formatNumber(summary.over) : none },
  ]

  return (
    <div className="plan-overview">
      <StatStrip label={t('{month} against the plan', { month: name })} figures={figures} />
      {ready && !planned && <p className="plan-overview__none">{t('Set a monthly budget below, and the month shows against it here.')}</p>}
      {planned && rows.length > 0 && (
        <section className="by-category" aria-labelledby="by-category-title">
          <h2 id="by-category-title" className="aurum-subtitle">{t('By category')}</h2>
          <table className="by-category__table">
            <thead>
              <tr>
                <th scope="col">{t('Category')}</th>
                <th scope="col">{t('Planned')}</th>
                <th scope="col">{t('Spent')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((status) => {
                const over = status.left < 0
                return (
                  <tr key={status.category} style={{ '--spent': `${Math.min(status.spent / status.amount, 1) * 100}%` } as CSSProperties}
                    className={over ? 'by-category__row by-category__row--over' : 'by-category__row'}>
                    <th scope="row">{status.category}</th>
                    <td className="amount">{formatMoney(status.amount)}</td>
                    <td className="amount">
                      {formatMoney(status.spent)}
                      {over && <span className="by-category__over"> · {t('over')}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
