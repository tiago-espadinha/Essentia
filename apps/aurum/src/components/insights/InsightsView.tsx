import { t } from '../../locale'
import { formatNumber, Select, StatStrip, TitleRow } from '@essentia/ui'
import type { ReactNode } from 'react'
import { biggestOut, inRange, INTERVALS, periodTotals, spendingByCategory, type Interval, type PeriodTotals } from '../../domain/insights'
import { MonthChart } from './MonthChart'
import { BadgeShelf } from './BadgeShelf'
import type { Budget } from '../../domain/budgets'
import { monthName } from '../../domain/month'
import type { RecurringItem } from '../../domain/recurring'
import { formatMoney } from '../../domain/money'
import { filterTransactions, fullDate, isFiltered, monthLabel, shortDate, todayKey, totals, type Transaction, type TransactionFilter } from '../../domain/transactions'
import { NothingMatches } from '../common/NothingMatches'

const RANGE_ID = 'insights-range'

const RANGE_TEXT: Record<Interval, {
  option: string
  caption: string
  categories: string
  table: string
  none: string
  noneMatching: string
  empty: string
}> = {
  weeks: {
    option: 'Last 12 weeks',
    caption: 'last 12 weeks',
    categories: 'By category, last 12 weeks',
    table: 'Income, expenses and net for each of the last 12 weeks',
    none: 'No expenses in the last 12 weeks.',
    noneMatching: 'No matching expenses in the last 12 weeks.',
    empty: 'Nothing recorded in the last 12 weeks.',
  },
  months: {
    option: 'Last 6 months',
    caption: 'last 6 months',
    categories: 'By category, last 6 months',
    table: 'Income, expenses and net for each of the last 6 months',
    none: 'No expenses in the last 6 months.',
    noneMatching: 'No matching expenses in the last 6 months.',
    empty: 'Nothing recorded in the last 6 months.',
  },
  year: {
    option: 'Last 12 months',
    caption: 'last 12 months',
    categories: 'By category, last 12 months',
    table: 'Income, expenses and net for each of the last 12 months',
    none: 'No expenses in the last 12 months.',
    noneMatching: 'No matching expenses in the last 12 months.',
    empty: 'Nothing recorded in the last 12 months.',
  },
}

interface InsightsViewProps {
  transactions: Transaction[]
  budgets: Budget[]
  recurring: RecurringItem[]
  /** False until budgets and recurring items are read, when badges could still change. */
  planReady: boolean
  /** The one range every figure, bar and table counts. */
  range: Interval
  onRangeChange: (range: Interval) => void
  /** The empty view's one action: leads to Month, at the add field or, on phones, the New transaction pill. */
  onAdd: () => void
  /** Narrows the figures, categories, chart and table; badges use everything. */
  filter: TransactionFilter
  onClearFilters: () => void
  /** The category's marker colour, the same as in every view. */
  toneOf: (category: string) => number
  /** The title row's filter note for the transactions the range holds. */
  note: (counted: Transaction[]) => ReactNode
  /** The last section: export and import, there on an empty account too. */
  children: ReactNode
}

/** One range for the whole page: four figures, spending by category, weeks or months side by side, then the badges. */
export function InsightsView({ transactions, budgets, recurring, planReady, range, onRangeChange, onAdd, filter, onClearFilters, toneOf, note, children }: InsightsViewProps) {
  const today = todayKey()
  const text = RANGE_TEXT[range]
  const weekly = INTERVALS[range].unit === 'week'
  const empty = transactions.length === 0
  const filtered = isFiltered(filter)
  const held = inRange(transactions, range, today)
  const matching = filterTransactions(held, filter)
  const periods = periodTotals(matching, range, today)
  const { income, expenses, balance } = totals(matching)
  const biggest = biggestOut(periods)
  const spending = spendingByCategory(matching)
  const chartTitle = t(weekly ? 'Week by week' : 'Month by month')

  const figures = [
    { label: t('In'), value: formatMoney(income), caption: t(text.caption) },
    { label: t('Out'), value: formatMoney(expenses), caption: t(text.caption) },
    {
      label: t('Net'),
      value: `${balance > 0 ? '+' : ''}${formatMoney(balance)}`,
      caption: income > 0 && balance >= 0 && t('{share} of what came in', { share: formatNumber(balance / income, { style: 'percent', maximumFractionDigits: 0 }) }),
    },
    {
      label: t(weekly ? 'Biggest week out' : 'Biggest month out'),
      value: biggest ? formatMoney(biggest.expenses) : '—',
      caption: biggest && (weekly ? t('Week of {day}', { day: shortDate(biggest.period) }) : monthName(biggest.period, today)),
    },
  ]

  // One tree for the empty and the filled page: an import into an empty account must not remount `children` and lose its outcome.
  return (
    <div className={`insights${balance < 0 ? ' insights--overspent' : ''}`}>
      <TitleRow title={t('Insights')}>
        {!empty && (
          <>
            {note(held)}
            <label id={`${RANGE_ID}-label`} className="visually-hidden" htmlFor={RANGE_ID}>{t('Range')}</label>
            <Select
              id={RANGE_ID}
              labelledBy={`${RANGE_ID}-label`}
              className="input insights__range"
              value={range}
              options={(Object.keys(INTERVALS) as Interval[]).map((value) => ({ value, label: t(RANGE_TEXT[value].option) }))}
              onChange={onRangeChange}
            />
          </>
        )}
      </TitleRow>

      {empty ? (
        <div className="empty">
          <p className="empty__title">{t("Not enough data yet.")}</p>
          <p className="empty__text">{t("Add a transaction and its month shows up here.")}</p>
          <button type="button" className="button-primary empty__action" onClick={onAdd}>
            {t("Add a transaction")}</button>
        </div>
      ) : (
        <StatStrip label={t(text.option)} figures={figures} />
      )}

      <div className="insights-layout">
        {!empty && (
          <>
            <Section id="categories-title" title={t(text.categories)} caption={t('What went out, biggest first')}>
              {held.length > 0 && matching.length === 0 ? (
                <NothingMatches
                  text={t('No transaction fits these filters.')}
                  onClear={() => {
                    onClearFilters()
                    document.getElementById(RANGE_ID)?.focus()
                  }}
                />
              ) : spending.length === 0 ? (
                <p className="insight__none">{t(filtered && held.length > 0 ? text.noneMatching : text.none)}</p>
              ) : (
                <ul className="spend">
                  {spending.map(({ category, amount }) => (
                    <li key={category} className="spend__item" data-category-tone={toneOf(category)}>
                      <span className="spend__name">{category}</span>
                      <span className="spend__track" aria-hidden="true">
                        {/* Against the largest, which the list starts with. */}
                        <span className="spend__fill" style={{ width: `${(amount / spending[0].amount) * 100}%` }} />
                      </span>
                      <span className="amount spend__amount">{formatMoney(amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section id="chart-title" title={chartTitle} caption={t('What came in beside what went out')}>
              {matching.length === 0 ? (
                <p className="insight__none">{t(held.length > 0 ? 'Nothing matches in this period.' : text.empty)}</p>
              ) : (
                <>
              <p className="visually-hidden">{t('The table below holds the same figures.')}</p>
              <MonthChart periods={periods} weekly={weekly} />
            </>
              )}
            </Section>

            <PeriodTable periods={periods} weekly={weekly} caption={t(text.table)} />
            {planReady && <BadgeShelf transactions={transactions} budgets={budgets} recurring={recurring} />}
          </>
        )}
        {children}
      </div>
    </div>
  )
}

function Section({ id, title, caption, className = '', children }: { id: string; title: string; caption?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`insight ${className}`.trim()} aria-labelledby={id}>
      <div className="section-row">
        <h2 id={id} className="label">{title}</h2>
        <span className="section-row__rule" />
      </div>
      {caption && <p className="insight__caption">{caption}</p>}
      {children}
    </section>
  )
}

/** The table's name for a bucket: 'Week of 24 Apr 2023' or 'April 2023'. */
const periodName = (period: string, weekly: boolean) =>
  weekly ? t("Week of {day}", { day: fullDate(period) }) : monthLabel(period)

/** Every number the chart draws, newest first. */
function PeriodTable({ periods, weekly, caption }: { periods: PeriodTotals[]; weekly: boolean; caption: string }) {
  return (
    <Section id="periods-title" className="insight--wide" title={t(weekly ? 'Week by week, in figures' : 'Month by month, in figures')}>
      <div className="months-scroll" role="region" aria-label={t(weekly ? "Weekly totals" : "Monthly totals")} tabIndex={0}>
        <table className="months">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="label">
                {t(weekly ? "Week" : "Month")}</th>
              <th scope="col" className="label">
                {t("In")}</th>
              <th scope="col" className="label">
                {t("Out")}</th>
              <th scope="col" className="label">
                {t("Net")}</th>
            </tr>
          </thead>
          <tbody>
            {[...periods].reverse().map(({ period, income, expenses, balance }) => (
              <tr key={period}>
                <th scope="row">{periodName(period, weekly)}</th>
                <td className="amount amount--income">{formatMoney(income)}</td>
                <td className="amount">{formatMoney(expenses)}</td>
                <td className={`amount${balance < 0 ? ' amount--negative' : ''}`}>{formatMoney(balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}
