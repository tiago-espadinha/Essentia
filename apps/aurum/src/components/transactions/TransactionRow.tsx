import { t } from '../../locale'
import { CategoryMarker } from '@essentia/ui'
import { formatMoney, formatSigned } from '../../domain/money'
import { editId, weekdayDate, type Transaction } from '../../domain/transactions'

interface TransactionRowProps {
  transaction: Transaction
  /** Whether the line under the description names the day. */
  dated: boolean
  tone: number
  onOpen: (t: Transaction) => void
}

/** One button: the description over its category and day, and the amount; pressing it opens the transaction. */
export function TransactionRow({ transaction: item, dated, tone, onOpen }: TransactionRowProps) {
  const income = item.type === 'income'
  const day = weekdayDate(item.date)
  return (
    <li className="row row--transaction" data-id={item.id} data-motion-item={item.id}>
      <button
        id={editId(item)}
        type="button"
        className="row__open"
        aria-label={`${item.description}, ${t(income ? 'Income' : 'Expense')} ${formatMoney(item.amount)}, ${item.category}, ${day}`}
        onClick={() => onOpen(item)}
      >
        <span className="row__description">{item.description}</span>
        <span className="row__line">
          <CategoryMarker tone={tone} />
          <span className="row__category">{item.category}</span>
          {dated && <span className="row__date"> · {day}</span>}
        </span>
        {/* Spending is the usual case and goes without a sign; money in is marked. */}
        <span className={`row__amount amount${income ? ' amount--income' : ''}`}>
          {income ? formatSigned(item.amount, item.type) : formatMoney(item.amount)}
        </span>
      </button>
    </li>
  )
}
