import { t } from '../../locale'
import { useLayoutEffect, useRef } from 'react'
import { groupByDay, type TransactionGroup } from '../../domain/groups'
import { formatMoney } from '../../domain/money'
import { shortDate, type Transaction } from '../../domain/transactions'
import { TransactionRow } from './TransactionRow'

interface TransactionListProps {
  /** One month's transactions, newest first. */
  transactions: Transaction[]
  today: string
  /** The month's name, for what came before last week. */
  month: string
  toneOf: (category: string) => number
  onOpen: (t: Transaction) => void
}

function heading({ kind, from, to }: TransactionGroup, month: string): string {
  if (kind === 'week') return from === to ? shortDate(from!) : `${shortDate(from!)} – ${shortDate(to!)}`
  if (kind === 'earlier') return t('Earlier in {month}', { month })
  return t({ later: 'Coming later', today: 'Today', yesterday: 'Yesterday', thisWeek: 'Earlier this week', lastWeek: 'Last week' }[kind])
}

/** What a group's rows add up to, in the directions it has. */
function sums({ income, expenses }: TransactionGroup): string {
  return [
    income > 0 && t('{amount} in', { amount: `+${formatMoney(income)}` }),
    expenses > 0 && t('{amount} out', { amount: formatMoney(expenses) }),
  ].filter(Boolean).join(' · ')
}

/** The month by when things happened, each group with its own heading and totals. */
export function TransactionList({ transactions, today, month, toneOf, onOpen }: TransactionListProps) {
  // At midnight or after a sync a row can move to another group, which remounts it: a focused one takes focus back.
  const focused = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (focused.current && document.activeElement === document.body) {
      document.getElementById(focused.current)?.focus({ preventScroll: true })
    }
  })

  return (
    // React ignores the blur of a row it is removing, so only the reader's own moves clear this.
    <div onFocus={(event) => { focused.current = event.target.id }} onBlur={() => { focused.current = null }}>
      {groupByDay(transactions, today).map((group) => (
        <section key={group.key} className="transaction-group" aria-labelledby={`group-${group.key}`}>
          <div className="transaction-group__head">
            <h3 id={`group-${group.key}`} className="transaction-group__title">{heading(group, month)}</h3>
            <p className="transaction-group__totals">{sums(group)}</p>
          </div>
          <ul className="rows">
            {group.items.map((item) => (
              <TransactionRow
                key={item.id}
                transaction={item}
                // Under Today and Yesterday the heading already says the day.
                dated={group.kind !== 'today' && group.kind !== 'yesterday'}
                tone={toneOf(item.category)}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
