import { t } from '../../locale'
import type { spendingByCategory } from '../../domain/insights'
import { formatMoney } from '../../domain/money'
import { NothingMatches } from '../common/NothingMatches'
import { Section } from './Section'

interface CategorySpendingProps {
  title: string
  /** Biggest first. */
  spending: ReturnType<typeof spendingByCategory>
  /** The range holds transactions, but the filters leave none of them. */
  hiddenByFilters: boolean
  /** What to say when there is nothing to list. */
  none: string
  toneOf: (category: string) => number
  onClearFilters: () => void
}

/** What went out in the range, one bar for each category. */
export function CategorySpending({ title, spending, hiddenByFilters, none, toneOf, onClearFilters }: CategorySpendingProps) {
  return (
    <Section id="categories-title" title={title} caption={t('What went out, biggest first')}>
      {hiddenByFilters ? (
        <NothingMatches text={t('No transaction fits these filters.')} onClear={onClearFilters} />
      ) : spending.length === 0 ? (
        <p className="insight__none">{none}</p>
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
  )
}
