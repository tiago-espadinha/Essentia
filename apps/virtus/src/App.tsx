import { t } from './locale'
import { AppHeader, Button, CreatePill, DeskLayout, formatDate, formatNumber, PlusIcon, Search, SearchIcon, TitleRow, useLocale, useRecordMotion } from '@essentia/ui'
import { ClaimDialog, getSupabase, useAuth } from '@essentia/supabase'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Account } from './components/common/Account'
import { CategoryToneContext } from './hooks/useCategoryTone'
import { categoryTones } from './domain/category'
import { EditDialog } from './components/habits/EditDialog'
import { HabitRow } from './components/habits/HabitRow'
import { HabitSection } from './components/habits/HabitSection'
import { DETAIL_EDIT_ID, DETAIL_TITLE_ID, HabitDetail } from './components/detail/HabitDetail'
import { NoteDialog } from './components/habits/NoteDialog'
import { TimerDialog } from './components/timer/TimerDialog'
import { TIMER_BAR_ID, TimerBar } from './components/timer/TimerBar'
import { useTimer } from './hooks/useTimer'
import { useReminders } from './hooks/useReminders'
import { FIND_BUTTON_ID, HabitFindSheet } from './components/sidebar/HabitFindSheet'
import { VirtusSidebar } from './components/sidebar/VirtusSidebar'
import { activeFilters, addAmount, categoriesOf, controlId, isDone, isNumeric, MAX_AMOUNT, queryHabits, statsId, stepId, tagsOf, timerId, todayKey, type Habit, type ListQuery } from './domain/habits'
import { Toast, Toasts } from './components/common/Toasts'
import { SYNC_FAILED, useHabits } from './hooks/useHabits'
import { StatsView } from './components/views/StatsView'
import { NewHabitDialog } from './components/habits/NewHabitDialog'
import { rememberView, startView } from './data/startView'
import { readShortcutsOn } from './data/shortcuts'
import type { ShortcutId } from './domain/keys'
import { keyHint, ShortcutsOnContext, useShortcuts } from './hooks/useShortcuts'
import { ShortcutsDialog } from './components/common/ShortcutsDialog'
import { EARLIER_ID, LATER_ID, sectionsFor, VIEW_HINTS, VIEW_LABELS, type View } from './domain/views'
import { WeekView } from './components/views/WeekView'
import { MonthView } from './components/views/MonthView'
import { YearView } from './components/views/YearView'

const NO_FILTER: ListQuery = { search: '', category: null, tag: null, sort: 'newest' }

// Null without a configured project: no sign-in, and habits stay on this device.
const client = getSupabase()
const NEW_HABIT_ID = 'new-habit'
// No element has this id: focus falls back to the current view's tab, or the view menu on phone.
const VIEW_TAB = 'view-tab'

/** "Showing Mind and #morning and “run”", or null with no category, tag or search set. */
function filterSummary(query: ListQuery): string | null {
  const search = query.search.trim()
  const parts = [query.category, query.tag && `#${query.tag}`, search && t('“{search}”', { search })].filter(Boolean)
  return parts.length ? t('Showing {filters}', { filters: parts.join(` ${t('and')} `) }) : null
}

export default function App() {
  const locale = useLocale()
  useEffect(() => { document.title = `Virtus · ${t('Your Habits')} · Essentia` }, [locale])
  const auth = useAuth(client)
  const { habits, unclaimed, answer, saveFailed, syncState, sync, add, update, toggle, log, note, remove, restore } = useHabits(client)
  const [editing, setEditing] = useState<Habit | null>(null)
  // By id, so the habit's page shows it as it is now, after a sync or an edit.
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null)
  const detailFor = habits.find((habit) => habit.id === detailHabitId)
  // Checking in on Today asks for a note when the habit wants one; held by id the same way.
  const [notePrompt, setNotePrompt] = useState<{ habitId: string; day: string; returnFocusId: string } | null>(null)
  const noteFor = habits.find((habit) => habit.id === notePrompt?.habitId)
  if (notePrompt !== null && !noteFor) setNotePrompt(null)
  // One timer session; its dialog opens from the row's timer button or Today's bar, and
  // focus goes back to whichever opened it.
  const timer = useTimer(habits)
  useReminders(habits)
  const [timerReturnId, setTimerReturnId] = useState<string | null>(null)
  if (timerReturnId !== null && !timer.habit) setTimerReturnId(null)
  const [view, setView] = useState<View>(startView)
  useEffect(() => rememberView(view), [view])
  const [query, setQuery] = useState(NO_FILTER)
  const [creating, setCreating] = useState(false)
  const [finding, setFinding] = useState(false)
  const [shortcutsOn, setShortcutsOn] = useState(readShortcutsOn)
  // The shortcuts dialog while open, with the element that gets focus back.
  const [shortcutsFrom, setShortcutsFrom] = useState<{ opener: HTMLElement | null } | null>(null)
  const [deleted, setDeleted] = useState<{ habit: Habit; beforeId: string | null } | null>(null)
  // A failed sync toasts once each time it fails, then closes; the account panel keeps the state.
  const [syncToast, setSyncToast] = useState(false)
  const [seenSync, setSeenSync] = useState(syncState)
  if (seenSync !== syncState) {
    setSeenSync(syncState)
    setSyncToast(syncState === 'failed')
  }
  // The control to focus once the list has re-rendered: rows remount when they
  // change section, and a delete or an undo moves focus to another row.
  const focusNext = useRef<string | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const motion = useRecordMotion(mainRef)

  useEffect(() => {
    if (focusNext.current === null) return
    // The target may be gone (an undo in a view with no rows); focus then goes
    // to the current view's header tab, or the view menu on phone.
    const target = document.getElementById(focusNext.current) ?? document.querySelector<HTMLElement>('.ui-view-tab[aria-current]')
    target?.focus()
    // Below 768 px the header's New habit and tabs are hidden: the pill and the view menu take over.
    // The pill is on Today only; elsewhere New habit is in the view menu.
    if (document.activeElement !== target && target?.id === NEW_HABIT_ID) (document.querySelector<HTMLElement>('.ui-create-pill') ?? document.querySelector<HTMLElement>('.ui-view-menu__button'))?.focus()
    // A row that moved into the folded Done group on phone: its fold button.
    if (document.activeElement !== target && target?.closest('.habits--folded')) target.closest('.habit-group')?.querySelector<HTMLElement>('.habit-group__fold')?.focus()
    if (document.activeElement !== target && target?.classList.contains('ui-view-tab')) document.querySelector<HTMLElement>('.ui-view-menu__button')?.focus()
    focusNext.current = null
  })

  const setFocusId = (id: string) => {
    focusNext.current = id
  }

  // A habit removed while its page is open (by a sync or a sign-out elsewhere) closes it for good.
  if (detailHabitId !== null && !detailFor) setDetailHabitId(null)

  function openDetail(habit: Habit) {
    setDetailHabitId(habit.id)
    setFocusId(DETAIL_TITLE_ID)
  }

  // Back to the tab, on the name that opened the page; if a filter now hides it, on the tab.
  function closeDetail(habit: Habit) {
    setDetailHabitId(null)
    setFocusId(statsId(habit))
  }

  const today = todayKey()
  const categories = categoriesOf(habits)
  const tones = useMemo(() => categoryTones(habits), [habits])
  // A category filter lapses once its row is gone: its last habit was removed or
  // recategorized, or only one category is left and the rows are hidden.
  const category = categories.length > 1 && query.category !== null && categories.includes(query.category) ? query.category : null
  // A tag filter lapses once no habit carries the tag.
  const tag = query.tag !== null && habits.some((habit) => tagsOf(habit).includes(query.tag!)) ? query.tag : null
  if (category !== query.category || tag !== query.tag) setQuery({ ...query, category, tag })
  // The filters apply in every tab; Week and Stats read the same habits as Today.
  const filtered = queryHabits(habits, query, today)
  const filterNote = filterSummary(query)
  const filteredOut = habits.length > 0 && filtered.length === 0
  const periodView = view === 'week' || view === 'month' || view === 'year'
  const sections = view === 'today' ? sectionsFor(filtered, today) : []

  function closeNew() {
    setCreating(false)
    setFocusId(NEW_HABIT_ID)
  }

  // From the habit's page, back to Today: focus moves to the row after it there (or the
  // one before, at the end), else to the create action.
  function deleteHabit(habit: Habit) {
    const rows = sectionsFor(filtered, today).flatMap((section) => section.habits)
    const position = rows.findIndex((item) => item.id === habit.id)
    // A sync or an edit can leave the open habit outside the filters, with no neighbour.
    const neighbour = position < 0 ? undefined : (rows[position + 1] ?? rows[position - 1])
    setView('today')
    setDetailHabitId(null)
    motion(() => remove(habit.id))
    setDeleted({ habit, beforeId: habits[habits.indexOf(habit) + 1]?.id ?? null })
    setFocusId(neighbour ? controlId(neighbour) : NEW_HABIT_ID)
  }

  function undoDelete() {
    if (!deleted) return
    motion(() => restore(deleted.habit, deleted.beforeId))
    setDeleted(null)
    // Week, Month and Year have no check-in for the row; its name, which opens the stats, takes focus.
    const rowControl = periodView ? statsId(deleted.habit) : controlId(deleted.habit)
    setFocusId(queryHabits([deleted.habit], query, today).length > 0 ? rowControl : NEW_HABIT_ID)
  }

  // Focus goes back to the control once the list has re-rendered, or, when the day goes from
  // nothing logged to logged on a habit that asks for a note, into the note dialog, which
  // returns it there when it closes. Topping up or clearing a day does not ask.
  function afterCheckIn(habit: Habit, value: number, focusId: string) {
    if (habit.askNote && (habit.log[today] ?? 0) === 0 && value > 0) setNotePrompt({ habitId: habit.id, day: today, returnFocusId: focusId })
    else setFocusId(focusId)
  }

  /** Today's amount with one unit more or less, within 0 and the maximum. */
  const stepped = (habit: Habit, step: 1 | -1) => Math.min(MAX_AMOUNT, Math.max(0, addAmount(habit.log[today] ?? 0, step)))

  /** The habit whose row holds focus on Today. */
  function focusedHabit(rows: Habit[]) {
    const id = document.activeElement?.closest<HTMLElement>('.habit')?.dataset.motionItem
    return rows.find((habit) => habit.id === id)
  }

  // Moves to the next check-in that can take focus: rows in the folded Done group on phone cannot.
  function moveFocus(step: 1 | -1) {
    const rows = sections.flatMap((section) => section.habits)
    const from = focusedHabit(rows)
    let at = from ? rows.indexOf(from) + step : step > 0 ? 0 : rows.length - 1
    for (; at >= 0 && at < rows.length; at += step) {
      const control = document.getElementById(controlId(rows[at]))
      control?.focus()
      if (control && document.activeElement === control) return
    }
  }

  function stepFocused(step: 1 | -1) {
    const habit = focusedHabit(filtered)
    if (!habit || !isNumeric(habit)) return
    const next = stepped(habit, step)
    if (next === (habit.log[today] ?? 0)) return
    log(habit.id, today, next)
    afterCheckIn(habit, next, controlId(habit))
  }

  // Presses the view's own arrow, then keeps focus where it was, or on the arrow when that went with the old period.
  function stepPeriod(id: string) {
    const arrow = document.getElementById(id) as HTMLButtonElement | null
    if (!arrow || arrow.disabled) return
    const focused = document.activeElement as HTMLElement
    arrow.click()
    if (focused.isConnected) focused.focus()
    else arrow.focus()
  }

  // The old view's controls go with it, so focus moves to the new view's tab.
  function openView(next: View) {
    if (next === view && !detailFor) return
    setView(next)
    setDetailHabitId(null)
    setFocusId(VIEW_TAB)
  }

  useShortcuts(shortcutsOn, (id: ShortcutId) => {
    const onToday = view === 'today' && !detailFor
    const onPeriod = periodView && !detailFor
    switch (id) {
      case 'next':
      case 'previous':
        if (onToday) moveFocus(id === 'next' ? 1 : -1)
        return onToday
      case 'more':
      case 'less':
        if (onToday) stepFocused(id === 'more' ? 1 : -1)
        return onToday
      case 'earlier':
      case 'later':
        if (onPeriod) stepPeriod(id === 'earlier' ? EARLIER_ID : LATER_ID)
        return onPeriod
      case 'new': setCreating(true); break
      case 'help': setShortcutsFrom({ opener: document.activeElement as HTMLElement | null }); break
      default: openView(id)
    }
    return true
  })

  function openTimer(habit: Habit) {
    if (!timer.session) timer.start(habit.id)
    setTimerReturnId(timerId(habit))
  }

  // Stop and Discard end the session, so the bar goes too: focus lands on the row's timer
  // button, or Stop's note prompt takes it first.
  function stopTimer(habit: Habit, total: number) {
    log(habit.id, today, total)
    timer.end()
    setTimerReturnId(null)
    afterCheckIn(habit, total, timerId(habit))
  }

  function discardTimer(habit: Habit) {
    timer.end()
    setTimerReturnId(null)
    setFocusId(timerId(habit))
  }

  const row = (habit: Habit) => (
    <HabitRow
      key={habit.id}
      habit={habit}
      today={today}
      onToggle={(habit) => {
        toggle(habit.id, today)
        afterCheckIn(habit, isDone(habit, today) ? 0 : 1, controlId(habit))
      }}
      onLog={(habit, value) => {
        log(habit.id, today, value)
        // Reaching or leaving the goal moves the row to another section, remounting it.
        afterCheckIn(habit, value, controlId(habit))
      }}
      onStep={(habit, step) => {
        const next = stepped(habit, step)
        log(habit.id, today, next)
        // Focus stays on the stepper that was pressed, or on the other one when this one is disabled by running out.
        const ranOut = step < 0 ? next === 0 : next >= MAX_AMOUNT
        afterCheckIn(habit, next, stepId(habit, ranOut ? (-step as 1 | -1) : step))
      }}
      onShowStats={openDetail}
      timing={timer.habit}
      onTimer={openTimer}
    />
  )

  function list() {
    if (filteredOut) return noMatch()
    if (view === 'stats') return <StatsView habits={filtered} today={today} />
    if (habits.length === 0) {
      return (
        <section className="empty" aria-labelledby="empty-title">
          <h2 id="empty-title" className="empty__title">{t("No habits yet.")}</h2>
          <p className="empty__text">
            {t('Add one with New habit, then check it in each day to build a streak.')}
          </p>
        </section>
      )
    }
    if (view === 'year') return <YearView habits={filtered} today={today} onShowStats={openDetail} />
    if (periodView) {
      const Editor = view === 'week' ? WeekView : MonthView
      return (
        <Editor
          habits={filtered}
          today={today}
          onToggle={toggle}
          onLog={log}
          onShowStats={openDetail}
        />
      )
    }
    const [due, done] = sections
    return (
      <>
        {sections.map((section) => (
          <HabitSection key={section.id} id={section.id} title={t(section.title)} count={section.habits.length} foldable={section.id === 'section-done'}>
            {section.habits.map(row)}
          </HabitSection>
        ))}
        {due.habits.length === 0 && done.habits.length > 0 && <p className="all-done">{t('Everything due today is done.')}</p>}
      </>
    )
  }

  function noMatch() {
    return (
      <section className="empty empty--filtered" aria-labelledby="empty-title">
        <h2 id="empty-title" className="empty__title">{t("No habits match.")}</h2>
        <button type="button" className="button-ghost" onClick={clearFilters}>{t("Clear filters")}</button>
      </section>
    )
  }

  const clearFilters = () => setQuery({ ...NO_FILTER, sort: query.sort })

  const searchSession = auth.status === 'signed-in' ? auth.userId : auth.status

  return (
    <CategoryToneContext value={tones}>
    <ShortcutsOnContext value={shortcutsOn}>
      <AppHeader
        name="Virtus"
        icon="virtus"
        tagline={t('Your habits')}
        viewMenu
        back={detailFor ? { label: t('Back to {view}', { view: t(VIEW_LABELS[view]) }), onClick: () => closeDetail(detailFor) } : undefined}
        views={{
          label: t('Views'),
          items: (Object.keys(VIEW_LABELS) as View[]).map((id) => ({ id, label: t(VIEW_LABELS[id]), hint: t(VIEW_HINTS[id]), ...keyHint(shortcutsOn, id, t(VIEW_LABELS[id])) })),
          current: view,
          onSelect: (id) => {
            setView(id as View)
            setDetailHabitId(null)
          },
          action: { label: t('New habit'), onSelect: () => setCreating(true) },
        }}
        create={<Button id={NEW_HABIT_ID} variant="primary" icon={<PlusIcon />} {...keyHint(shortcutsOn, 'new', t('New habit'))} onClick={() => setCreating(true)}>{t('New habit')}</Button>}
        actions={<>
          {habits.length > 0 && <FindButton count={activeFilters(query)} onClick={() => setFinding(true)} />}
          <Search key={searchSession} sessionKey={searchSession}
          sourceLabel={t('Your Habits')}
          sourceState={auth.status === 'loading' ? 'loading' : syncState === 'failed' && habits.length === 0 ? 'unavailable' : 'ready'}
          records={habits.map((habit) => ({ id: habit.id, title: habit.name, text: habit.category }))}
          onSelect={(id) => {
            setQuery(NO_FILTER)
            setView('today')
            setDetailHabitId(null)
            const habit = habits.find((item) => item.id === id)
            if (habit) setFocusId(controlId(habit))
          }} />
        </>}
        account={<Account auth={auth} client={client} syncState={syncState} onSync={sync} onShortcuts={(opener) => setShortcutsFrom({ opener })} />}
      />
      <DeskLayout sidebar={<VirtusSidebar habits={habits} categories={categories} today={today} query={query} onQueryChange={setQuery} />}>
      <main className={`virtus virtus--${detailFor ? 'detail' : view}`} ref={mainRef}>
        <div className={view === 'month' && !detailFor ? 'workspace workspace--month' : 'workspace'}>
          {/* Stats has its own, with the range beside it, Week, Month and Year theirs, with the arrows, and a habit's page its name. */}
          {detailFor ? null : view === 'today'
            ? <TitleRow title={formatDate(new Date(`${today}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })}><p className="title-note">{filterNote ?? t('All habits')}</p></TitleRow>
            : (filteredOut || (periodView && habits.length === 0)) && <TitleRow title={t(VIEW_LABELS[view])} />}
          {saveFailed && (
            <p className="notice" role="alert">{t("Couldn’t save on this device. Your changes last until you close the page.")}</p>
          )}

          {/* Above the list, so it stays when filters hide every habit. */}
          {view === 'today' && !detailFor && habits.length > 0 && timer.habit && timer.session && (
            <TimerBar habit={timer.habit} session={timer.session} onOpen={() => setTimerReturnId(TIMER_BAR_ID)} />
          )}

          {detailFor && (
            <HabitDetail
              key={detailFor.id}
              habit={detailFor}
              today={today}
              onEdit={() => setEditing(detailFor)}
              onDelete={() => deleteHabit(detailFor)}
              onToggle={toggle}
              onLog={log}
              onNote={note}
            />
          )}
          {/* Kept while a habit's page is open, so going back finds the same week, month or year. */}
          <div className="workspace__view" hidden={detailFor !== undefined}>{list()}</div>
        </div>
      </main>
      <Toasts>
        {deleted && (
          // Keyed by habit, so two deletes of same-named habits are both announced.
          <Toast key={deleted.habit.id} text={t('Deleted “{name}” and its history.', { name: deleted.habit.name })} actionLabel={t('Undo')} onAction={undoDelete} onClose={() => setDeleted(null)} />
        )}
        {syncToast && (
          <Toast text={t(SYNC_FAILED)} actionLabel={t('Try again')} onAction={() => void sync()} onClose={() => setSyncToast(false)} />
        )}
      </Toasts>
      </DeskLayout>

      {view === 'today' && !detailFor && <CreatePill label={t('New habit')} onClick={() => setCreating(true)} />}
      {creating && (
        <NewHabitDialog
          categories={categories}
          returnFocusId={NEW_HABIT_ID}
          onAdd={(draft) => {
            motion(() => add(draft))
            closeNew()
          }}
          onClose={closeNew}
        />
      )}

      {finding && (
        <HabitFindSheet habits={habits} categories={categories} query={query} onQueryChange={setQuery}
          onClear={() => setQuery(NO_FILTER)} onClose={() => setFinding(false)} />
      )}

      {unclaimed > 0 && auth.status === 'signed-in' && (
        <ClaimDialog count={unclaimed} noun={[t('habit'), t('habits')]} email={auth.email} onAnswer={answer} />
      )}

      {timer.habit && timer.session && timerReturnId !== null && (
        <TimerDialog
          habit={timer.habit}
          session={timer.session}
          today={today}
          returnFocusId={timerReturnId}
          onPause={timer.pause}
          onResume={timer.resume}
          onStop={(total) => stopTimer(timer.habit!, total)}
          onDiscard={() => discardTimer(timer.habit!)}
          onClose={() => setTimerReturnId(null)}
        />
      )}

      {noteFor && notePrompt && (
        <NoteDialog
          habit={noteFor}
          day={notePrompt.day}
          returnFocusId={notePrompt.returnFocusId}
          onNote={(text) => note(noteFor.id, notePrompt.day, text)}
          onClose={() => setNotePrompt(null)}
        />
      )}

      {editing && (
        <EditDialog
          habit={editing}
          categories={categories}
          returnFocusId={DETAIL_EDIT_ID}
          onSave={(draft) => {
            update(editing.id, draft)
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}

      {shortcutsFrom && (
        <ShortcutsDialog on={shortcutsOn} onChange={setShortcutsOn} opener={shortcutsFrom.opener} onClose={() => setShortcutsFrom(null)} />
      )}
    </ShortcutsOnContext>
    </CategoryToneContext>
  )
}

/** Below 1024 px, where the sidebar's filters and the header's Search are hidden: opens the Find sheet; the badge counts the active filters, search included. */
function FindButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button id={FIND_BUTTON_ID} type="button" className="ui-icon-button ui-header-find" title={t('Find')} aria-haspopup="dialog" onClick={onClick}>
      <SearchIcon />
      <span className="visually-hidden">{t('Find')}</span>
      {count > 0 && (
        <span className="ui-filter-count">
          <span className="visually-hidden">, </span>
          {formatNumber(count)}
          <span className="visually-hidden"> {t('active')}</span>
        </span>
      )}
    </button>
  )
}
