import { t } from './locale'
import { AppHeader, Button, CreatePill, DeskLayout, FindButton, formatDate, PlusIcon, Search, TitleRow, Toast, Toasts, useLocale, useRecordMotion, useToday } from '@essentia/ui'
import { useAuth } from '@essentia/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Account } from './components/common/Account'
import { Budgets } from './components/plan/Budgets'
import { focusBudget } from './components/plan/budgetIds'
import { CategoryManager } from './components/overview/CategoryManager'
import { DataTools } from './components/transactions/DataTools'
import { Gate } from './components/common/Gate'
import { InsightsView } from './components/insights/InsightsView'
import { MonthArrows } from './components/common/MonthArrows'
import { MercesSidebar } from './components/overview/MercesSidebar'
import { FIND_BUTTON_ID, MANAGE_BUTTON_ID, MercesFindSheet, SidebarFind } from './components/overview/FindControls'
import { FilterNote } from './components/overview/FilterNote'
import { NothingMatches } from './components/common/NothingMatches'
import { useCategoryTones } from './hooks/useCategoryTones'
import { QuickAdd } from './components/transactions/QuickAdd'
import { Recurring } from './components/plan/Recurring'
import { MonthStrip } from './components/overview/MonthStrip'
import { TransactionDialog } from './components/transactions/TransactionDialog'
import { TransactionList } from './components/transactions/TransactionList'
import type { Budget } from './domain/budgets'
import { categoryUses } from './domain/categories'
import { monthRange } from './domain/month'
import { formOf } from './domain/transactionForm'
import {
  activeFilters,
  dayKey,
  editId,
  filterTransactions,
  matchesCategory,
  monthOf,
  NO_FILTER,
  type Transaction,
  type TransactionFilter,
} from './domain/transactions'
import { SYNC_FAILED, useTransactions } from './hooks/useTransactions'
import { OfflineNotice } from './components/common/OfflineNotice'
import { PlanOverview } from './components/plan/PlanOverview'

type View = 'month' | 'plan' | 'insights'

const VIEW_LABELS: Record<View, string> = { month: 'Month', plan: 'Plan', insights: 'Insights' }
// The phone view menu's line under each name.
const VIEW_HINTS: Record<View, string> = { month: 'What came in and went out', plan: 'Budgets and recurring items', insights: 'Totals over time' }

// The openers of the New transaction dialog: the header button from 768 px; below, the pill on Month and the view menu.
const NEW_ID = 'new-transaction'
const NEW_PILL_ID = 'new-transaction-pill'
const VIEW_MENU_ID = 'view-menu'

function subscribeConnection(notify: () => void) {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

/** 'November', or 'November 2022' for a month outside the current year. */
function monthName(month: string, today: string): string {
  const [year, number] = month.split('-').map(Number)
  const sameYear = month.slice(0, 4) === today.slice(0, 4)
  return formatDate(new Date(year, number - 1, 1), sameYear ? { month: 'long' } : { month: 'long', year: 'numeric' })
}

/** Below 768 px the add field is hidden and does not take focus; the New transaction pill stands in. */
function focusAdd(field: HTMLInputElement | null) {
  field?.focus()
  if (document.activeElement !== field) document.getElementById(NEW_PILL_ID)?.focus()
}

export default function App({ client }: { client: SupabaseClient | null }) {
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine)
  const locale = useLocale()
  useEffect(() => { document.title = `Merces · ${t('Your Money')} · Essentia` }, [locale])
  const auth = useAuth(client)
  const {
    transactions,
    budgets,
    planReady,
    ready,
    saveFailed,
    syncState,
    sync,
    backup,
    add,
    addAll,
    update,
    remove,
    putBack,
    setBudget,
    removeBudget,
    recurring,
    addRecurring,
    setRecurringPaused,
    removeRecurring,
    moveCategory,
  } = useTransactions(client)
  // The transaction being edited, by id: a sync can remove it, and the dialog then closes.
  const [editingId, setEditingId] = useState<string | null>(null)
  // The id of whichever control opened New transaction, which gets focus back; null while closed.
  const [creating, setCreating] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<Transaction | null>(null)
  // A removed budget, offered back by a toast.
  const [removed, setRemoved] = useState<Budget | null>(null)
  // The restored budget's category, whose limit takes focus once the table has rendered.
  const focusRestored = useRef<string | null>(null)
  const [filter, setFilter] = useState<TransactionFilter>(NO_FILTER)
  // The Find sheet, which holds the sidebar's filters below 1024 px.
  const [finding, setFinding] = useState(false)
  // The control that gets focus back from the categories dialog; null while closed.
  const [managing, setManaging] = useState<string | null>(null)
  const [view, setView] = useState<View>('month')
  // Renders again at midnight, when rows move between the day groups.
  const today = dayKey(useToday())
  const [month, setMonth] = useState(() => monthOf(today))
  const addRef = useRef<HTMLInputElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const motion = useRecordMotion(mainRef)
  // A row whose button takes focus once the list has rendered; '' or a gone row means the add field.
  const focusAfter = useRef<string | null>(null)
  const signedIn = auth.status === 'signed-in'

  // The arrows reach from the first month with a transaction to this one (or a later one with a transaction).
  // The month on screen stays in reach once emptied, so the view never changes on its own.
  const range = monthRange([...transactions, { date: `${month}-01` }], today)
  const name = monthName(month, today)
  const inMonth = transactions.filter((item) => monthOf(item.date) === month)
  // Every name in use, recurring items and budgets included: suggested and recognised wherever a category is typed.
  const uses = categoryUses({ transactions, recurring, budgets })
  const ownCategories = uses.map((use) => use.name)
  const toneOf = useCategoryTones(transactions)
  // A category filter lapses once nothing in use carries the name, and every filter with no transactions, which hides the controls.
  const activeFilter: TransactionFilter = transactions.length === 0 ? NO_FILTER : {
    ...filter,
    category: filter.category !== null && ownCategories.includes(filter.category) ? filter.category : null,
    month: null,
  }
  const visible = filterTransactions(inMonth, activeFilter)
  // A budget or recurring item names a category before any transaction does, and it can be managed from then.
  const filterable = ownCategories.length > 0
  const clearFilters = () => setFilter(NO_FILTER)

  useEffect(() => {
    const category = focusRestored.current
    if (category === null) return
    focusRestored.current = null
    focusBudget(category)
  })

  useEffect(() => {
    const id = focusAfter.current
    if (id === null) return
    focusAfter.current = null
    const t = visible.find((item) => item.id === id)
    if (t) document.getElementById(editId(t))?.focus()
    else focusAdd(addRef.current)
  })

  const editing = transactions.find((t) => t.id === editingId) ?? null
  if (editingId !== null && !editing) setEditingId(null)
  // An undo belongs to the account that deleted it, even when another signs in straight after.
  const owner = signedIn ? auth.userId : null
  const [undoOwner, setUndoOwner] = useState(owner)
  if (undoOwner !== owner) {
    setUndoOwner(owner)
    setDeleted(null)
    setRemoved(null)
    // So do the month and the filters.
    setMonth(monthOf(today))
    setFilter(NO_FILTER)
    setFinding(false)
    setManaging(null)
  }

  // Set again here, or brought back by a sync: the old limit is no longer offered.
  if (removed && budgets.some((budget) => budget.category === removed.category)) setRemoved(null)

  function undoRemoveBudget() {
    if (!removed) return
    setBudget(removed.category, removed.amount)
    setView('plan')
    // Filters picked since the removal would hide the row.
    if (!matchesCategory(removed.category, activeFilter)) clearFilters()
    focusRestored.current = removed.category
    setRemoved(null)
  }

  /** Shows a transaction's month with nothing filtering it out, then focuses its row. */
  function reveal(item: Pick<Transaction, 'id' | 'date'>) {
    setView('month')
    setFilter(NO_FILTER)
    setMonth(monthOf(item.date))
    focusAfter.current = item.id
  }

  function deleteTransaction(t: Transaction) {
    const position = visible.findIndex((item) => item.id === t.id)
    focusAfter.current = (visible[position + 1] ?? visible[position - 1])?.id ?? ''
    setEditingId(null)
    motion(() => remove(t.id))
    setDeleted(t)
  }

  function undoDelete() {
    if (!deleted) return
    motion(() => putBack(deleted))
    // The toast follows the reader from view to view; the row it brings back is in the month.
    setView('month')
    // Filters picked since the deletion would hide what comes back.
    if (filterTransactions([deleted], filter).length === 0) clearFilters()
    setMonth(monthOf(deleted.date))
    focusAfter.current = deleted.id
    setDeleted(null)
  }

  const searchSession = `${signedIn ? auth.userId : auth.status}:${online}`
  const search = <Search key={searchSession} sessionKey={searchSession} sourceLabel={t('Transactions')}
    sourceState={!online || !signedIn ? 'unavailable' : !ready ? (syncState === 'failed' ? 'unavailable' : 'loading') : 'ready'}
    records={online && signedIn && ready ? transactions.map((item) => ({ id: item.id, title: item.description, text: item.category })) : []}
    onSelect={(id) => {
      const item = transactions.find((t) => t.id === id)
      if (item) reveal(item)
    }} />

  const working = online && signedIn
  const header = (
    <AppHeader
      name={t('Merces')}
      icon="merces"
      tagline={t('Your money')}
      viewMenu
      views={working ? {
        label: t('Views'),
        items: (Object.keys(VIEW_LABELS) as View[]).map((id) => ({ id, label: t(VIEW_LABELS[id]), hint: t(VIEW_HINTS[id]) })),
        current: view,
        onSelect: (id) => setView(id as View),
        menuId: VIEW_MENU_ID,
        action: ready ? { label: t('New transaction'), onSelect: () => setCreating(VIEW_MENU_ID) } : undefined,
      } : undefined}
      create={working && ready && <Button id={NEW_ID} variant="primary" icon={<PlusIcon />} onClick={() => setCreating(NEW_ID)}>{t('New transaction')}</Button>}
      actions={<>
        {working && ready && filterable && <FindButton id={FIND_BUTTON_ID} count={activeFilters(activeFilter)} onClick={() => setFinding(true)} />}
        {search}
      </>}
      account={<Account auth={auth} client={client} syncState={syncState} onSync={sync} />}
    />
  )

  if (!online) return <>{header}<main className="aurum"><OfflineNotice saveFailed={saveFailed} /></main></>

  const notices = (
    <>
      {saveFailed && (
        <p className="notice notice--error" role="alert">
          {t("Couldn’t save on this device. Your latest changes may be lost if you close this page.")}</p>
      )}
      {syncState === 'failed' && (
        <p className="notice notice--error" role="alert">
          {t(SYNC_FAILED)}{' '}
          <button type="button" className="notice__action" onClick={() => void sync()}>
            {t("Try again")}</button>
        </p>
      )}
    </>
  )

  const arrows = <MonthArrows month={month} range={range} onChange={setMonth} />
  const note = (counted: Transaction[]) => transactions.length > 0 && <FilterNote transactions={counted} filter={activeFilter} />

  function monthView() {
    return (
      <>
        <TitleRow title={name.charAt(0).toLocaleUpperCase() + name.slice(1)}>{note(inMonth)}{arrows}</TitleRow>
        {/* Ten empty meters say nothing the empty list does not. */}
        {transactions.length > 0 && <MonthStrip transactions={transactions} today={today} shown={month} first={range.first} onPick={setMonth} />}
        <QuickAdd
          inputRef={addRef}
          categories={ownCategories}
          onAdd={(fields) => {
            motion(() => add(fields))
            setDeleted(null)
            setFilter(NO_FILTER)
            setMonth(monthOf(fields.date))
          }}
        />
        <section className="transactions" aria-labelledby="list-title">
          <h2 id="list-title" className="visually-hidden">
            {t("Transactions")}</h2>
          {transactions.length === 0 ? (
            <div className="empty">
              <p className="empty__title">{t("Nothing recorded yet.")}</p>
              <p className="empty__text">{t("Add what came in or went out today, and the balance follows.")}</p>
            </div>
          ) : inMonth.length === 0 ? (
            <div className="empty">
              <p className="empty__title">{t("Nothing in {month}.", { month: name })}</p>
              <p className="empty__text">{t("Nothing was recorded this month.")}</p>
            </div>
          ) : visible.length === 0 ? (
            <NothingMatches text={t('No transaction fits these filters.')} onClear={() => { clearFilters(); focusAdd(addRef.current) }} />
          ) : (
            <TransactionList
              transactions={visible}
              today={today}
              month={name}
              toneOf={toneOf}
              onOpen={(item) => setEditingId(item.id)}
            />
          )}
        </section>
      </>
    )
  }

  const find = { inMonth, filter: activeFilter, toneOf, onChange: setFilter, searchable: transactions.length > 0 }

  function move(from: string, to: string) {
    moveCategory(from, to)
    setRemoved((current) => (current?.category === from ? null : current))
    // A filter on the old name follows it, rather than lapsing to every category.
    setFilter((current) => (current.category === from ? { ...current, category: to } : current))
  }

  const page = (
    <main className={`aurum aurum--${signedIn && ready ? view : 'gate'}`} ref={mainRef}>
      {!signedIn ? (
        <Gate auth={auth} client={client} />
      ) : !ready ? (
        <div className="workspace">
          {notices}
          <h1 className="visually-hidden">{t("Your money")}</h1>
          <div className="skeleton" role="status" aria-label={t("Loading your transactions")}>
            <span className="skeleton__line" />
            <span className="skeleton__line" />
            <span className="skeleton__line" />
          </div>
        </div>
      ) : (
        <div className="workspace">
          {notices}
          {view === 'plan' ? (
            <>
              <TitleRow title={t('{month} plan', { month: name })}>{note(inMonth)}{arrows}</TitleRow>
              <PlanOverview budgets={budgets} ready={planReady} transactions={transactions} month={month} name={name} />
              <div className="plan-layout">
                <Budgets
                  budgets={budgets}
                  ready={planReady}
                  transactions={transactions}
                  month={month}
                  toneOf={toneOf}
                  onSet={(category, amount) => {
                    setBudget(category, amount)
                    // A new budget clears the filters so its row shows; a new limit on a listed one keeps them.
                    if (!budgets.some((budget) => budget.category === category)) clearFilters()
                  }}
                  onRemove={(category) => {
                    setRemoved(budgets.find((budget) => budget.category === category) ?? null)
                    removeBudget(category)
                  }}
                  filter={activeFilter}
                  onClearFilters={clearFilters}
                />
                <Recurring
                  items={recurring}
                  ready={planReady}
                  categories={ownCategories}
                  toneOf={toneOf}
                  onAdd={(fields) => {
                    addRecurring(fields)
                    clearFilters()
                  }}
                  onPause={setRecurringPaused}
                  onRemove={removeRecurring}
                  filter={activeFilter}
                  onClearFilters={clearFilters}
                />
              </div>
            </>
          ) : view === 'insights' ? (
            <>
              <TitleRow title={t('Insights')}>{note(transactions)}</TitleRow>
              <div className="insights-layout">
                <InsightsView
                  transactions={transactions}
                  budgets={budgets}
                  recurring={recurring}
                  planReady={planReady}
                  filter={activeFilter}
                  onClearFilters={clearFilters}
                  onAdd={() => {
                    focusAfter.current = ''
                    setMonth(monthOf(today))
                    setView('month')
                  }}
                />
                <DataTools transactions={transactions} onExport={backup} onImport={addAll} />
              </div>
            </>
          ) : (
            monthView()
          )}
        </div>
      )}
    </main>
  )

  return (
    <>
      {header}
      {signedIn && ready ? (
        <DeskLayout sidebar={<MercesSidebar transactions={transactions} recurring={recurring} planReady={planReady} month={month} name={name} today={today}
          filters={filterable && <SidebarFind {...find} onManage={() => setManaging(MANAGE_BUTTON_ID)} />} />}>
          {page}
        </DeskLayout>
      ) : page}
      {working && ready && view === 'month' && <CreatePill id={NEW_PILL_ID} label={t('New transaction')} onClick={() => setCreating(NEW_PILL_ID)} />}
      {working && ready && (
        <Toasts>
          {deleted && (
            // Keyed by transaction, so two deletes of same-named ones are both announced.
            <Toast key={deleted.id} text={t('Deleted “{description}”.', { description: deleted.description })} actionLabel={t('Undo')} onAction={undoDelete} onClose={() => setDeleted(null)} />
          )}
          {removed && (
            <Toast key={`${removed.category} ${removed.updatedAt}`} text={t('Budget for {category} removed.', { category: removed.category })} actionLabel={t('Undo')} onAction={undoRemoveBudget} onClose={() => setRemoved(null)} />
          )}
        </Toasts>
      )}
      {working && ready && filterable && finding && (
        <MercesFindSheet
          {...find}
          // The sheet gives way to the dialog, which hands focus back to Find.
          onManage={() => {
            setFinding(false)
            setManaging(FIND_BUTTON_ID)
          }}
          onClose={() => setFinding(false)}
        />
      )}
      {working && ready && managing && (
        <CategoryManager uses={uses} ready={planReady} toneOf={toneOf} returnFocusId={managing} onMove={move} onClose={() => setManaging(null)} />
      )}
      {working && ready && creating && (
        <TransactionDialog
          mode="new"
          initial={{ description: '', amount: '', type: 'expense', category: '', date: today }}
          returnFocusId={creating}
          categories={ownCategories}
          budgets={budgets}
          transactions={transactions}
          onSave={(fields) => {
            motion(() => add(fields))
            setDeleted(null)
            setFilter(NO_FILTER)
            setView('month')
            setMonth(monthOf(fields.date))
            setCreating(null)
          }}
          onClose={() => setCreating(null)}
        />
      )}
      {editing && (
        <TransactionDialog
          key={editing.id}
          mode="edit"
          initial={formOf(editing)}
          editing={editing}
          returnFocusId={editId(editing)}
          categories={ownCategories}
          budgets={budgets}
          transactions={transactions}
          onSave={(fields) => {
            update(editing.id, fields)
            setEditingId(null)
            // The row follows its date to its month; a filter it no longer fits sends focus to the add field.
            setMonth(monthOf(fields.date))
            focusAfter.current = editing.id
          }}
          onDelete={() => deleteTransaction(editing)}
          onClose={() => setEditingId(null)}
        />
      )}
    </>
  )
}
