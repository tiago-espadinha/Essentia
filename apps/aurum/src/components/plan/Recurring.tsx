import { t } from '../../locale'
import { CategoryMarker, MoreMenu } from '@essentia/ui'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { formatMoney, formatSigned } from '../../domain/money'
import { FREQUENCY_LABELS, nextAfter, weekdayOf, type RecurringFields, type RecurringItem } from '../../domain/recurring'
import { matchesFilter, shortDate, todayKey, weekdayDate, weekdayName, type TransactionFilter } from '../../domain/transactions'
import { NothingMatches } from '../common/NothingMatches'
import { usePhone } from '../common/usePhone'
import { RecurringDialog } from './RecurringDialog'

const ADD_ID = 'add-recurring'
const pauseId = (id: string) => `recurring-pause-${id}`
const moreId = (id: string) => `recurring-more-${id}`

interface RecurringProps {
  items: RecurringItem[]
  /** False until the account's recurring items have been read. */
  ready: boolean
  /** The account's own categories, suggested after the built-in ones. */
  categories: string[]
  toneOf: (category: string) => number
  onAdd: (fields: RecurringFields) => void
  onPause: (id: string, paused: boolean) => void
  onRemove: (id: string) => void
  /** Narrows the list by category, search and type. */
  filter: TransactionFilter
  onClearFilters: () => void
}

/** Items that post themselves when due, each time the app syncs: the next to post first, paused ones last. */
export function Recurring({ items, ready, categories, toneOf, onAdd, onPause, onRemove, filter, onClearFilters }: RecurringProps) {
  const [adding, setAdding] = useState(false)
  const [announcement, setAnnouncement] = useState<{ key: string; description: string; date?: string } | null>(null)
  const phone = usePhone()
  const today = todayKey()
  const rows = items
    .filter((item) => matchesFilter(item, filter))
    .map((item) => ({ item, next: item.paused ? null : nextAfter(item, today) }))
    .sort((a, b) => Number(a.item.paused) - Number(b.item.paused)
      || (a.next ?? '').localeCompare(b.next ?? '')
      || a.item.createdAt.localeCompare(b.item.createdAt))

  function add(fields: RecurringFields) {
    onAdd(fields)
    setAdding(false)
    setAnnouncement(
      fields.startOn <= today
        ? { key: '{description} added. What has fallen due posts with the next sync.', description: fields.description }
        : { key: '{description} added, first on {date}.', description: fields.description, date: fields.startOn },
    )
  }

  function pause(item: RecurringItem, control: string) {
    // The row moves as it pauses or resumes, and a menu's item is gone: render, then put focus back.
    flushSync(() => {
      onPause(item.id, !item.paused)
      setAnnouncement({ key: item.paused ? '{description} resumed.' : '{description} paused.', description: item.description })
    })
    document.getElementById(control)?.focus()
  }

  function remove(item: RecurringItem) {
    const index = rows.findIndex((row) => row.item.id === item.id)
    const next = (rows[index + 1] ?? rows[index - 1])?.item.id
    flushSync(() => {
      onRemove(item.id)
      setAnnouncement({ key: '{description} deleted. What it already posted stays.', description: item.description })
    })
    document.getElementById(next ? moreId(next) : ADD_ID)?.focus()
  }

  return (
    <section className="insight recurring" aria-labelledby="recurring-title">
      <div className="budgets__head">
        <h2 id="recurring-title" className="aurum-subtitle">{t('Recurring')}</h2>
        <button id={ADD_ID} type="button" className="budgets__set" aria-label={t('Add a recurring item')} onClick={() => setAdding(true)}>
          {phone ? t('Add') : t('Add a recurring item')}
        </button>
      </div>
      <p className="visually-hidden" role="status">
        {announcement && t(announcement.key, { description: announcement.description, date: announcement.date ? shortDate(announcement.date) : '' })}
      </p>
      {!ready ? (
        <div className="skeleton" role="status" aria-label={t('Loading your recurring items')}>
          <span className="skeleton__line" />
          <span className="skeleton__line" />
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <p className="empty__title">{t('Nothing recurring yet.')}</p>
          <p className="empty__text">{t('Add rent, a salary or a subscription once, and it posts itself each time it falls due.')}</p>
        </div>
      ) : rows.length === 0 ? (
        <NothingMatches text={t('No recurring item fits these filters.')} onClear={() => { onClearFilters(); document.getElementById(ADD_ID)?.focus() }} />
      ) : (
        <ul className="recurring__list">
          {rows.map(({ item, next }) => {
            const income = item.type === 'income'
            const frequency = item.frequency === 'weekly'
              ? t('Weekly, {weekday}', { weekday: weekdayName(weekdayOf(item.startOn)) })
              : t(FREQUENCY_LABELS[item.frequency])
            const toggle = t(item.paused ? 'Resume' : 'Pause')
            return (
              <li key={item.id} className={`recurring-row${item.paused ? ' recurring-row--paused' : ''}`}>
                <div className="recurring-row__body">
                  <p className="recurring-row__description">{item.description}</p>
                  <p className="recurring-row__meta">
                    <CategoryMarker tone={toneOf(item.category)} />
                    <span className="row__category">{item.category}</span>
                    <span> · {frequency} · </span>
                    <span className="recurring-row__next">{next ? t('next {date}', { date: weekdayDate(next) }) : t('paused')}</span>
                  </p>
                </div>
                <p className={`recurring-row__amount amount${income ? ' amount--income' : ''}`}>
                  <span className="visually-hidden">{t(income ? 'Income' : 'Expense')} </span>
                  {income ? formatSigned(item.amount, item.type) : formatMoney(item.amount)}
                </p>
                {!phone && (
                  <button id={pauseId(item.id)} type="button" className="recurring-row__toggle" onClick={() => pause(item, pauseId(item.id))}>
                    {toggle}
                    <span className="visually-hidden"> “{item.description}”</span>
                  </button>
                )}
                <MoreMenu
                  id={moreId(item.id)}
                  label={t('More for {description}', { description: item.description })}
                  menuLabel={t('Actions for {description}', { description: item.description })}
                  items={[
                    ...(phone ? [{ label: toggle, onSelect: () => pause(item, moreId(item.id)) }] : []),
                    { label: t('Delete'), danger: true, onSelect: () => remove(item) },
                  ]}
                />
              </li>
            )
          })}
        </ul>
      )}
      {adding && <RecurringDialog categories={categories} returnFocusId={ADD_ID} onAdd={add} onClose={() => setAdding(false)} />}
    </section>
  )
}
