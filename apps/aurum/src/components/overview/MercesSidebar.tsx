import { t } from '../../locale'
import { DeskSection, DeskSidebar, formatDate, OverviewFigure } from '@essentia/ui'
import { spendingByCategory } from '../../domain/insights'
import { formatMoney } from '../../domain/money'
import { monthOverview } from '../../domain/month'
import { comingUp, type RecurringItem } from '../../domain/recurring'
import type { Transaction } from '../../domain/transactions'

interface MercesSidebarProps {
  transactions: Transaction[]
  recurring: RecurringItem[]
  /** False until the account's recurring items have been read. */
  planReady: boolean
  month: string
  /** The month's name as the title row shows it. */
  name: string
  today: string
}

/** The longest amount the sidebar writes at full size, such as "€12,345.00". */
const LONG = 10

const shortDay = (day: string) => formatDate(new Date(`${day}T12:00:00`), { day: 'numeric', month: 'short' })
const signed = (amount: number, income: boolean) => `${income && amount > 0 ? '+' : ''}${formatMoney(amount)}`

/**
 * What is left of the month's income, what came in and went out, what posts next
 * and where the month's money went. It stays mounted across views; a phone keeps
 * only the figure, as one line with its meter.
 */
export function MercesSidebar({ transactions, recurring, planReady, month, name, today }: MercesSidebarProps) {
  const overview = monthOverview(transactions, month)
  const spending = spendingByCategory(transactions, month)
  const next = planReady ? comingUp(recurring, today) : []
  const over = overview.balance < 0
  const balance = formatMoney(Math.abs(overview.balance))

  return (
    <DeskSidebar
      label={t('Overview')}
      summary={
        <>
          <div className={balance.length > LONG ? 'aurum-side__figure aurum-side__figure--long' : 'aurum-side__figure'}>
            <OverviewFigure
              label={t(over ? 'Over in {month}' : 'Left in {month}', { month: name })}
              value={balance}
              caption={
                overview.income > 0
                  ? t(over ? 'beyond {amount} in' : 'of {amount} in', { amount: formatMoney(overview.income) })
                  : t(over ? 'with nothing in' : 'Nothing in yet')
              }
              progress={overview.share ?? undefined}
              line={t(over ? '{amount} over' : '{amount} left', { amount: balance })}
            />
          </div>
          <dl className="aurum-facts">
            <div className="aurum-facts__row">
              <dt>{t('In')}</dt>
              <dd className="amount aurum-facts__value">{signed(overview.income, true)}</dd>
            </div>
            <div className="aurum-facts__row">
              <dt>{t('Out')}</dt>
              <dd className="amount aurum-facts__value amount--out">{formatMoney(overview.expenses)}</dd>
            </div>
          </dl>
          {next.length > 0 && (
            <DeskSection id="side-coming" title={t('Coming up')} note={t('recurring')}>
              <ul className="coming">
                {next.map(({ item, date }) => (
                  <li key={item.id} className="coming__row">
                    <span className="coming__date">{shortDay(date)}</span>
                    <span className="coming__name">{item.description}</span>
                    <span className={item.type === 'income' ? 'amount coming__amount' : 'amount coming__amount amount--out'}>{signed(item.amount, item.type === 'income')}</span>
                  </li>
                ))}
              </ul>
            </DeskSection>
          )}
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
        </>
      }
    />
  )
}
