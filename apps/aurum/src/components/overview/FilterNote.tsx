import { formatNumber } from '@essentia/ui'
import { formatMoney } from '../../domain/money'
import { filterTransactions, isFiltered, totals, type Transaction, type TransactionFilter } from '../../domain/transactions'
import { t } from '../../locale'

/** The title row's line: all of the view's transactions, or how many the filters leave and what they came to. */
export function FilterNote({ transactions, filter }: { transactions: Transaction[]; filter: TransactionFilter }) {
  let note = t('All transactions')
  if (isFiltered(filter)) {
    const shown = filterTransactions(transactions, filter)
    const { income, expenses } = totals(shown)
    note = [
      t('{shown} of {total} shown', { shown: formatNumber(shown.length), total: formatNumber(transactions.length) }),
      ...(income > 0 ? [t('{amount} in', { amount: `+${formatMoney(income)}` })] : []),
      ...(expenses > 0 ? [t('{amount} out', { amount: formatMoney(expenses) })] : []),
    ].join(' · ')
  }
  return <p className="title-note" role="status">{note}</p>
}
