import { t } from '../../locale'
import { formatDate } from '@essentia/ui'
import { formatMoney } from '../../domain/money'
import { sixMonths } from '../../domain/month'
import type { Transaction } from '../../domain/transactions'

const shortMonth = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return formatDate(new Date(year, number - 1, 1), { month: 'short' })
}

/** Spending in the chosen month beside the five before it, the chosen one in the accent. */
export function SixMonths({ transactions, month }: { transactions: Transaction[]; month: string }) {
  const months = sixMonths(transactions, month)
  const most = Math.max(...months.map((m) => m.expenses))
  // Six empty tracks say nothing the empty list does not.
  if (most === 0) return null

  return (
    <section className="six-months" aria-labelledby="six-months-title">
      <h2 id="six-months-title" className="aurum-subtitle">{t('Six months')}</h2>
      <ol className="six-months__bars">
        {months.map((m) => (
          <li key={m.month} className="six-months__month" aria-current={m.month === month ? 'true' : undefined}>
            <span className="six-months__track" aria-hidden="true">
              <span className="six-months__fill" style={{ height: `${most > 0 ? (m.expenses / most) * 100 : 0}%` }} />
            </span>
            <span className="six-months__label">{shortMonth(m.month)}</span>
            <span className="visually-hidden">{t('{amount} out', { amount: formatMoney(m.expenses) })}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
