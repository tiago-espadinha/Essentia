import { t } from '../../locale'
import { formatSigned } from '../../domain/money'
import { editId, shortDate, type Transaction } from '../../domain/transactions'

interface TransactionRowProps {
  transaction: Transaction
  onEdit: (t: Transaction) => void
  onDelete: (t: Transaction) => void
}

/** Date, description, category and amount across from 768 px; on phone the description over "category · date". */
export function TransactionRow({ transaction: item, onEdit, onDelete }: TransactionRowProps) {
  return (
    <li className="row row--transaction" data-id={item.id} data-motion-item={item.id}>
      <p className="row__description">{item.description}</p>
      <p className="row__line">
        <span className="row__category">{item.category}</span>
        <span className="row__separator" aria-hidden="true"> · </span>
        <span className="row__date">{shortDate(item.date)}</span>
      </p>
      <p className={`row__amount amount${item.type === 'income' ? ' amount--income' : ''}`}>
        <span className="visually-hidden">{t(item.type === 'income' ? 'Income' : 'Expense')} </span>
        {formatSigned(item.amount, item.type)}
      </p>
      <div className="row__actions">
        <button id={editId(item)} type="button" className="row__action" onClick={() => onEdit(item)}>
          {t("Edit")}<span className="visually-hidden"> “{item.description}”</span>
        </button>
        <button type="button" className="row__action" onClick={() => onDelete(item)}>
          {t("Delete")}<span className="visually-hidden"> “{item.description}”</span>
        </button>
      </div>
    </li>
  )
}
