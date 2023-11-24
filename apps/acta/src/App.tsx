import { ClaimDialog, getSupabase, useAuth } from '@essentia/supabase'
import { AppHeader, Button, CreatePill, DeskLayout, ChevronLeftIcon, ChevronRightIcon, FindButton, formatDate, IconButton, PeriodNow, PlusIcon, Search, TitleRow, useLocale, useRecordMotion, weekTitle } from '@essentia/ui'
import { t } from './locale'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Account } from './components/common/Account'
import { AddTask } from './components/tasks/AddTask'
import { CategoryManager } from './components/sidebar/CategoryManager'
import { ActaSidebar } from './components/sidebar/ActaSidebar'
import { FIND_BUTTON_ID, TaskFindSheet } from './components/sidebar/TaskFindSheet'
import { TaskDialog } from './components/tasks/TaskDialog'
import { nameButtonId, PANEL_ID, planButtonId } from './components/tasks/ids'
import { TaskItem, type FocusRequest } from './components/tasks/TaskItem'
import { NoMatch, TaskList } from './components/tasks/TaskList'
import { TaskPanel } from './components/tasks/TaskPanel'
import { WeekSheet } from './components/tasks/WeekSheet'
import { UndoNotice } from './components/common/UndoNotice'
import {
  addDays,
  applyDraft,
  categoriesOf,
  categoryCounts,
  categoryTones,
  chosenTone,
  createTask,
  DEFAULT_CATEGORY,
  inList,
  isOverdue,
  LIST_HINTS,
  LIST_LABELS,
  listOf,
  nextSevenDays,
  openingMonday,
  PRIORITY_NAMES,
  priorityCounts,
  sameCategory,
  TASK_LISTS,
  tasksInView,
  todayFigure,
  todayIso,
  type Priority,
  type Step,
  type Task,
  type TaskDraft,
  type TaskList as List,
  toggleDone,
} from './domain/tasks'
import { SYNC_FAILED, useTasks } from './hooks/useTasks'
import { useWide } from './hooks/useWide'

const client = getSupabase()
const NEW_TASK_ID = 'new-task'
const LATER_WEEK_ID = 'later-week'
const MOVE_NOTES = {
  tomorrow: 'Moved to tomorrow.',
  hidden: 'Saved, but the filter hides it.',
  earlier: 'Moved to an earlier week.',
}
/** Where a task went when it left the view. The id has the same words about another task read out again. */
type MoveNote = { id?: string } & ({ kind: 'added' | 'moved'; list: List } | { kind: keyof typeof MOVE_NOTES })

/** The visible create action: the header button from 768 px; below that the pill on Today, else the view menu that holds New task. */
function focusCreate() {
  for (const selector of [`#${NEW_TASK_ID}`, '.ui-create-pill', '.ui-view-menu__button']) {
    const target = document.querySelector<HTMLElement>(selector)
    target?.focus()
    if (target && document.activeElement === target) return
  }
}

export default function App() {
  const locale = useLocale()
  useEffect(() => { document.title = `Acta · ${t('Your Tasks')} · Essentia` }, [locale])
  const auth = useAuth(client)
  const {
    tasks, owner, saveFailed, syncState, sync, unclaimed, answer, conflictOf, keepMine, takeTheirs,
    add, toggle, remove, restore, update, patch, moveCategory, recolorCategory,
  } = useTasks(client)
  const [list, setList] = useState<List>('today')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selectedPriority, setSelectedPriority] = useState<Priority | null>(null)
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  // Where the open task shows: beside the list when there was room as it opened.
  const wide = useWide()
  const [inPanel, setInPanel] = useState(false)
  // The rows as they stood when the panel went away holding focus, to move on from.
  const panelLeft = useRef<{ id: string; order: string[] } | null>(null)
  // The new-task dialog: the day it starts on and the button that opened it.
  const [creating, setCreating] = useState<{ due: string; opener: string } | null>(null)
  // The week Upcoming shows, counted from the one it opens on.
  const [weekOffset, setWeekOffset] = useState(0)
  const [finding, setFinding] = useState(false)
  const [moved, setMoved] = useState<MoveNote | null>(null)
  const [focusRequest, setFocusRequest] = useState<FocusRequest>()
  const [deleted, setDeleted] = useState<{ task: Task; beforeId: string | null } | null>(null)
  const addInput = useRef<HTMLInputElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const motion = useRecordMotion(mainRef)
  const clearFocusRequest = useCallback(() => setFocusRequest(undefined), [])
  // Focus that waits for the render to settle: while a dialog is open the page is
  // inert, so the add field can only take focus once the dialog has closed.
  const [pendingFocus, setPendingFocus] = useState<{ run: () => void }>()
  const focusLater = (run: () => void) => setPendingFocus({ run })
  const focusIdLater = (id: string) => focusLater(() => document.getElementById(id)?.focus())
  // The add field is hidden on phones, where the create action stands in for it.
  const focusAdd = () => {
    addInput.current?.focus()
    if (!addInput.current || document.activeElement !== addInput.current) focusCreate()
  }
  const focusAddLater = () => focusLater(focusAdd)
  useEffect(() => { pendingFocus?.run() }, [pendingFocus])
  // Another account's list (or the signed-out one) starts clean: Today, no open editor, undo or filter.
  const [shownOwner, setShownOwner] = useState(owner)
  if (shownOwner !== owner) {
    setShownOwner(owner)
    setList('today')
    setEditingId(null)
    setCreating(null)
    setWeekOffset(0)
    setFinding(false)
    setDeleted(null)
    setMoved(null)
    setFocusRequest(undefined)
    clearFilters()
  }

  const today = todayIso()
  const categories = categoriesOf(tasks)
  const uses = categoryCounts(tasks)
  const toneOf = useMemo(() => categoryTones(tasks), [tasks])
  // A category filter lapses once its row is gone: its last task was removed or
  // recategorized, or only one category is left and the rows are hidden.
  // It matches ignoring case, and reads as the row spells it.
  const category =
    categories.length > 1 && selectedCategory !== null
      ? (categories.find((candidate) => sameCategory(candidate, selectedCategory)) ?? null)
      : null
  if (category === null && selectedCategory !== null) setSelectedCategory(null)
  // A priority filter lapses the same way, once no task has that level.
  const priorities = priorityCounts(tasks)
  const priority = priorities.some((use) => use.priority === selectedPriority) ? selectedPriority : null
  if (priority === null && selectedPriority !== null) setSelectedPriority(null)
  // With no tasks left there is no search field to clear, so the search lapses too.
  if (tasks.length === 0 && search !== '') setSearch('')
  const view = { list, category, priority, search }
  const monday = addDays(openingMonday(today), 7 * weekOffset)
  // Upcoming leaves out the days before the week it shows.
  const inWeeks = (task: Task) => list !== 'upcoming' || task.due >= monday
  const matching = tasksInView(tasks, view, today)
  const visible = matching.filter(inWeeks)
  const shown = (task: Task) => inWeeks(task) && tasksInView([task], view, today).length > 0
  // No longer true once the task is gone (an edit dropped with its account or a delete),
  // or the filter lets it through again.
  if (moved?.id && (!tasks.some((task) => task.id === moved.id) ||
    (moved.kind === 'hidden' && visible.some((task) => task.id === moved.id)))) setMoved(null)
  const editing = tasks.find((task) => task.id === editingId)
  // The panel gives way to the dialog on a narrow window, and closes once its task leaves the view.
  if (inPanel && !wide) setInPanel(false)
  if (inPanel && editingId !== null && !visible.some((task) => task.id === editingId)) setEditingId(null)
  const panelTask = wide && inPanel ? editing : undefined

  useEffect(() => {
    const left = panelLeft.current
    panelLeft.current = null
    // Closed with its task still listed, focus goes back to the row instead. With
    // another task's panel in its place (Search), focus is that panel's.
    if (!left || panelTask || visible.some((task) => task.id === left.id)) return
    const at = left.order.indexOf(left.id)
    const rows = [...left.order.slice(at + 1), ...left.order.slice(0, at).reverse()]
    const next = rows.find((id) => visible.some((task) => task.id === id))
    if (next) setFocusRequest({ id: next })
    else focusAdd()
  }, [visible, panelTask])

  function openTask(id: string, byKeyboard = false) {
    setEditingId(id)
    setInPanel(wide)
    // By keyboard, focus goes to the panel, past the rows in between. A press beside the
    // name focuses nothing, and Escape would have nowhere to start from.
    if (wide) focusIdLater(byKeyboard ? PANEL_ID : nameButtonId(id))
  }

  function closePanel(id: string) {
    setEditingId(null)
    focusIdLater(nameButtonId(id))
  }

  function moveToTomorrow(id: string) {
    motion(() => patch(id, () => ({ due: addDays(today, 1) })))
    setMoved({ kind: 'tomorrow', id })
  }

  // A panel edit that takes its task out of the view closes the panel, so it says what happened.
  function patchInPanel(task: Task, fields: (task: Task) => Partial<TaskDraft>) {
    patch(task.id, fields)
    const edited = applyDraft(task, { ...task, ...fields(task) })
    if (!edited || !shown(task) || shown(edited)) return
    const { id } = task
    if (!inList(edited, list, today)) setMoved({ kind: 'moved', list: listOf(edited, today), id })
    else setMoved({ kind: inWeeks(edited) ? 'hidden' : 'earlier', id })
  }

  // The dialog hands focus back to the row's name button, or, when the saved task
  // no longer fits the view, focus goes to the add field.
  function closeEditor(edited?: Task) {
    if (edited && !shown(edited)) focusAddLater()
    setEditingId(null)
  }

  function save(id: string, draft: TaskDraft) {
    const task = tasks.find((candidate) => candidate.id === id)!
    update(id, draft)
    closeEditor(applyDraft(task, draft) ?? task)
  }

  // A task that lands outside the view (another list, or hidden by a filter) says where it went.
  function addTask(text: string, due: string, priority: Priority, category: string, steps?: Step[], time = '') {
    motion(() => add(text, due, priority, category, steps, time))
    const added = createTask(text, 'new', due, priority, category)
    setMoved(shown(added) ? null : { kind: 'added', list: listOf(added, today) })
  }

  // Ticking a task in Upcoming or Someday sends it to Done (and back): its row goes, so the
  // move is announced and focus moves on as it does after a delete. In Today the row only
  // changes group, and focus goes with it.
  function toggleTask(id: string, fromPanel = false) {
    const task = visible.find((candidate) => candidate.id === id)!
    const toggled = toggleDone(task, today)
    motion(() => toggle(id))
    if (shown(toggled)) {
      if (list === 'today' && !fromPanel) setFocusRequest({ id })
      return
    }
    // A task ticked today is in Today too, but Done is where one that left the view is found.
    setMoved({ kind: 'moved', list: toggled.completed ? 'done' : listOf(toggled, today), id })
    focusAfterLeaving(id)
  }

  const newTask = () => setCreating({ due: list === 'today' ? today : '', opener: NEW_TASK_ID })

  // Back to the button that opened it. A day's button goes once a task is saved on it.
  function closeNew(saved = false) {
    const opener = creating!.opener
    setCreating(null)
    if (opener === NEW_TASK_ID) focusLater(focusCreate)
    else if (saved) focusAddLater()
    else focusIdLater(opener)
  }

  // Focus moves to the next row (or the previous one at the end), else to the add field.
  function focusAfterLeaving(id: string) {
    const position = visible.findIndex((task) => task.id === id)
    const neighbour = visible[position + 1] ?? visible[position - 1]
    if (neighbour) setFocusRequest({ id: neighbour.id })
    else focusAddLater()
  }

  // From the task's dialog, where it may have left the view meanwhile
  // (midnight, or a sync from another device).
  function deleteTask(id: string) {
    const task = tasks.find((candidate) => candidate.id === id)!
    motion(() => remove(id))
    setDeleted({ task, beforeId: tasks[tasks.indexOf(task) + 1]?.id ?? null })
    focusAfterLeaving(id)
  }

  function undoDelete() {
    if (!deleted) return
    motion(() => restore(deleted.task, deleted.beforeId))
    setDeleted(null)
    if (shown(deleted.task)) setFocusRequest({ id: deleted.task.id })
    else focusAdd()
  }

  // A filter on the moved category follows it to its new name; one on a removed category lapses.
  function moveTasks(from: string, to: string) {
    motion(() => moveCategory(from, to))
    if (category !== null && sameCategory(category, from)) setSelectedCategory(to === DEFAULT_CATEGORY ? null : to)
  }

  function clearFilters() {
    setSelectedCategory(null)
    setSelectedPriority(null)
    setSearch('')
  }

  function chooseList(next: List) {
    setList(next)
    setWeekOffset(0)
    setMoved(null)
  }

  // Back on the opening week, Earlier and the return button can no longer hold focus.
  function showWeek(offset: number) {
    setMoved(null)
    // Committed first, so Later is in place to take focus.
    flushSync(() => setWeekOffset(offset))
    if (offset === 0) document.getElementById(LATER_WEEK_ID)?.focus()
  }

  const figure = { ...todayFigure(tasks, today), overdue: tasks.filter((task) => isOverdue(task, today)).length }
  const term = search.trim()
  const activeFilters = [
    category,
    priority && priority !== 'none' && t(PRIORITY_NAMES[priority]),
    term && t('“{search}”', { search: term }),
  ].filter(Boolean)
  const filterNote = activeFilters.length ? t('Showing {filters}', { filters: activeFilters.join(` ${t('and')} `) }) : null
  const onToday = list === 'today'
  const title = onToday
    ? formatDate(new Date(`${today}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })
    : list === 'upcoming' ? weekTitle(monday) : t(LIST_LABELS[list])
  const note = filterNote ?? (onToday ? t('All tasks') : null)
  const filterProps = {
    categories: uses, total: tasks.length, category, toneOf, onCategory: setSelectedCategory,
    priorities, priority, onPriority: setSelectedPriority, search, onSearch: setSearch,
  }
  // The button goes with the empty state, so focus moves to the add field.
  const clearFromEmpty = () => {
    clearFilters()
    focusAddLater()
  }
  const renderTask = (task: Task, showDay: boolean) => (
    <TaskItem
      key={task.id}
      task={task}
      today={today}
      tone={toneOf(task.category)}
      showDay={showDay}
      focusRequest={focusRequest?.id === task.id ? focusRequest : undefined}
      // Open in the panel, the task offers its choice there alone.
      conflict={panelTask?.id === task.id ? null : conflictOf(task.id)}
      open={panelTask?.id === task.id}
      popup={!wide}
      onResolve={(id, mine) => (mine ? keepMine(id) : takeTheirs(id))}
      onToggle={toggleTask}
      onFocused={clearFocusRequest}
      onEdit={openTask}
    />
  )
  const manager = (idPrefix?: string) => (
    <CategoryManager
      idPrefix={idPrefix}
      uses={uses}
      toneOf={toneOf}
      chosenOf={(name) => chosenTone(tasks, name)}
      onMove={moveTasks}
      onRecolor={recolorCategory}
    />
  )

  return (
    <>
      <AppHeader
        name="Acta"
        icon="acta"
        tagline={t('Your tasks')}
        viewMenu
        views={{
          label: t('Views'),
          items: TASK_LISTS.map((id) => ({ id, label: t(LIST_LABELS[id]), hint: t(LIST_HINTS[id]) })),
          current: list,
          onSelect: (id) => chooseList(id as List),
          action: { label: t('New task'), onSelect: newTask },
        }}
        create={<Button id={NEW_TASK_ID} variant="primary" icon={<PlusIcon />} onClick={newTask}>{t('New task')}</Button>}
        actions={<>
          {tasks.length > 0 && <FindButton id={FIND_BUTTON_ID} count={activeFilters.length} onClick={() => setFinding(true)} />}
          <Search key={owner ?? 'device'} sourceLabel={t('Your Tasks')}
          records={tasks.map((task) => ({ id: task.id, title: task.text, text: task.category }))}
          onSelect={(id) => {
            clearFilters()
            chooseList(listOf(tasks.find((task) => task.id === id)!, today))
            openTask(id)
            // The dialog takes focus as it opens; one already open for this task gets it back.
            focusIdLater(`edit-${id}-text`)
          }} />
        </>}
        account={<Account auth={auth} client={client} syncState={syncState} onSync={sync} />}
      />
      <DeskLayout sidebar={<ActaSidebar {...filterProps} today={today} figure={figure} days={nextSevenDays(tasks, today)} manager={manager()} />}>
        <main
          className={`acta acta--${list}${panelTask ? ' acta--split' : ''}`}
          ref={mainRef}
          onKeyDown={(event) => {
            // Fields take Escape first, to restore what was typed; the add field is its own.
            if (event.key !== 'Escape' || event.defaultPrevented || !panelTask) return
            if (!(event.target as Element).closest('.add')) closePanel(panelTask.id)
          }}
        >
          <TitleRow title={<span id="list-title">{title}</span>}>
            {note && <p className="title-note">{note}</p>}
            {list === 'upcoming' && <>
              {/* On a Sunday the opening week is the next one. */}
              <PeriodNow compact label={openingMonday(today) > today ? t('Next week') : t('This week')} hidden={weekOffset === 0} onClick={() => showWeek(0)} />
              <IconButton label={t('Earlier week')} icon={<ChevronLeftIcon />} disabled={weekOffset === 0} onClick={() => showWeek(weekOffset - 1)} />
              <IconButton id={LATER_WEEK_ID} label={t('Later week')} icon={<ChevronRightIcon />} onClick={() => showWeek(weekOffset + 1)} />
            </>}
          </TitleRow>
          <div className="acta__list">
            <AddTask
              inputRef={addInput}
              categories={categories}
              defaultDue={list === 'today' ? today : ''}
              placeholder={list === 'today' ? t('Add a task for today') : t('Add a task')}
              onAdd={(text, due, priority, category, time) => addTask(text, due, priority, category, undefined, time)}
            />
            <p className="acta-added" role="status">
              {moved && (
                <span key={moved.id}>
                  {'list' in moved
                    ? t(moved.kind === 'added' ? 'Added to {list}.' : 'Moved to {list}.', { list: t(LIST_LABELS[moved.list]) })
                    : t(MOVE_NOTES[moved.kind])}
                </span>
              )}
            </p>
            <UndoNotice deleted={deleted?.task ?? null} onUndo={undoDelete} />
            {syncState === 'failed' && (
              <div className="sync-notice" role="status">
                <span className="sync-notice__text">{t(SYNC_FAILED)}</span>
                <button type="button" className="undo__button" onClick={() => void sync()}>{t("Try again")}</button>
              </div>
            )}

            {saveFailed && (
              <p className="notice" role="alert">
                {t("Couldn’t save on this device. Your changes last until you close the page.")}
              </p>
            )}

            {list === 'upcoming' ? (
              // Filtered out of every week, not only the shown one.
              matching.length === 0 && activeFilters.length > 0 ? (
                <NoMatch onClearFilters={clearFromEmpty} />
              ) : (
                <WeekSheet
                  tasks={visible}
                  planned={new Set(tasks.filter((task) => inList(task, 'upcoming', today)).map((task) => task.due))}
                  today={today}
                  monday={monday}
                  onPlan={(due) => setCreating({ due, opener: planButtonId(due) })}
                  renderTask={renderTask}
                />
              )
            ) : tasks.length === 0 ? (
              <section className="empty" aria-labelledby="empty-title">
                <h2 id="empty-title" className="empty__title">
                  {t("Nothing on the list.")}
                </h2>
                <p className="empty__text">{t('Add the first thing you want to get done.')}</p>
              </section>
            ) : (
              <TaskList
                list={list}
                tasks={visible}
                today={today}
                narrowed={activeFilters.length > 0}
                holdsOpen={(id) => id === editingId || conflictOf(id) !== null}
                onClearFilters={clearFromEmpty}
                renderTask={(task) => renderTask(task, !(list === 'today' && task.due === today))}
              />
            )}
          </div>
          {panelTask && (
            <TaskPanel
              key={panelTask.id}
              task={panelTask}
              today={today}
              categories={categories}
              conflict={conflictOf(panelTask.id)}
              onResolve={(mine) => (mine ? keepMine(panelTask.id) : takeTheirs(panelTask.id))}
              onPatch={(fields) => patchInPanel(panelTask, fields)}
              onToggle={() => toggleTask(panelTask.id, true)}
              onTomorrow={() => moveToTomorrow(panelTask.id)}
              onDelete={() => {
                setEditingId(null)
                deleteTask(panelTask.id)
              }}
              onClose={() => closePanel(panelTask.id)}
              onLostFocus={() => {
                panelLeft.current = { id: panelTask.id, order: visible.map((task) => task.id) }
              }}
            />
          )}
        </main>
      </DeskLayout>
      {list === 'today' && <CreatePill label={t('New task')} onClick={newTask} />}
      {finding && (
        <TaskFindSheet {...filterProps} manager={manager('sheet-')} onClear={clearFilters} onClose={() => setFinding(false)} />
      )}
      {creating && (
        <TaskDialog
          today={today}
          initialDue={creating.due}
          categories={categories}
          returnFocusId={creating.opener}
          onSave={(draft) => {
            addTask(draft.text, draft.due, draft.priority, draft.category, draft.steps, draft.time)
            closeNew(true)
          }}
          onClose={() => closeNew()}
        />
      )}
      {editing && !panelTask && (
        <TaskDialog
          key={editing.id}
          task={editing}
          today={today}
          categories={categories}
          returnFocusId={nameButtonId(editing.id)}
          onSave={(draft) => save(editing.id, draft)}
          onDelete={() => {
            setEditingId(null)
            deleteTask(editing.id)
          }}
          onClose={() => closeEditor()}
        />
      )}
      {unclaimed > 0 && auth.status === 'signed-in' && (
        <ClaimDialog count={unclaimed} noun={[t('task'), t('tasks')]} email={auth.email} decline="keep" onAnswer={answer} />
      )}
    </>
  )
}
