import { t } from '../../locale'
import { formatNumber, StatStrip } from '@essentia/ui'
import type { Budget } from '../../domain/budgets'
import { formatMoney } from '../../domain/money'
import { planSummary } from '../../domain/month'
import type { Transaction } from '../../domain/transactions'

interface PlanOverviewProps {
  budgets: Budget[]
  /** False until the account's budgets have been read. */
  ready: boolean
  transactions: Transaction[]
  month: string
  /** The month's name, for the strip's label. */
  name: string
}

/** The month against its plan, in four figures for the whole month, whatever is filtered. */
export function PlanOverview({ budgets, ready, transactions, month, name }: PlanOverviewProps) {
  const planned = ready && budgets.length > 0
  const summary = planSummary(budgets, transactions, month)
  const none = '—'
  const over = planned && summary.difference < 0
  const figures = [
    {
      label: t('Planned'),
      value: planned ? formatMoney(summary.planned) : none,
      caption: planned ? (budgets.length === 1 ? t('1 budget') : t('{count} budgets', { count: budgets.length })) : undefined,
    },
    {
      label: t('Spent'),
      value: formatMoney(summary.spent),
      caption: !planned || summary.spent === 0 ? undefined : summary.unbudgeted > 0 ? t('{amount} without a budget', { amount: formatMoney(summary.unbudgeted) }) : t('all of it budgeted'),
    },
    {
      label: t(over ? 'Over plan' : 'Under plan'),
      value: planned ? formatMoney(Math.abs(summary.difference)) : none,
      caption: planned ? t('everything counted') : undefined,
    },
    {
      label: t('Categories over'),
      value: planned ? formatNumber(summary.over.length) : none,
      caption: planned && summary.over.length > 0 ? summary.over.join(', ') : undefined,
    },
  ]
  const classes = ['plan-overview', over && 'plan-overview--over-plan', planned && summary.over.length > 0 && 'plan-overview--over-categories']

  return (
    <div className={classes.filter(Boolean).join(' ')}>
      <StatStrip label={t('{month} against the plan', { month: name })} figures={figures} />
      {ready && !planned && <p className="plan-overview__none">{t('Set a monthly budget below, and the month shows against it here.')}</p>}
    </div>
  )
}
