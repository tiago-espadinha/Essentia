import { t } from '../../locale'
import type { PeriodTotals } from '../../domain/insights'
import { formatMoney } from '../../domain/money'
import { fullDate, monthLabel } from '../../domain/transactions'
import { Section } from './Section'

/** The table's name for a bucket: 'Week of 24 Apr 2023' or 'April 2023'. */
const periodName = (period: string, weekly: boolean) =>
  weekly ? t("Week of {day}", { day: fullDate(period) }) : monthLabel(period)

/** Every number the chart draws, newest first. */
export function PeriodTable({ periods, weekly, caption }: { periods: PeriodTotals[]; weekly: boolean; caption: string }) {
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
