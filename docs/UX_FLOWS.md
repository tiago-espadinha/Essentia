# UX Flows and Screen Inventory

The inventory below describes the current implementation: four apps, with Dictum now part of Folio. The revised
four-app destination is specified separately below; it is not yet delivered.

## Current primary journey
**User goal:** do one everyday thing (a task, a note, a habit check-in, some writing, a transaction) quickly, in a calm interface.

1. Entry point: the hub at `/`, or an app URL directly (`/acta/`, `/folio/`, `/virtus/`, `/merces/`; former `/aurum/` links still work, and `/dictum/` points to Folio).
2. Action: the app opens on its main view with the primary action visible (add task, new note, check in, new document, add transaction).
3. System feedback: the item appears immediately; saved locally, and synced when signed in (Folio, Acta, Virtus, Merces).
4. Next decision: continue in the app, or go back to the hub from the header.
5. Success state: the item persists after reload and, when signed in, on another device.
6. Recovery if something fails: inline error with retry; local data is never discarded on a sync failure.

## Secondary journeys
- Sign in from the hub or a synced app (Supabase) and stay signed in across
  Folio, Acta, Virtus and Merces (shared session on one origin). The account button
  in the hub and in every app opens the same Account panel in every state, which
  shows account loading or unavailability explicitly. In an app, signed in, the
  panel shows that app's sync with Try again; Sign out sends the latest changes
  first and, when it cannot (failed or offline), warns and offers Sign out anyway.
  In the hub, signed in, the panel links to each app to
  check sync before sign-out. The hub's Sign out first shows a discard warning in
  the sheet with Sign out and discard and Cancel; Cancel or Escape keeps the session
  and work. Confirming clears account-owned device copies, including unsynced
  changes and saved note versions, while preserving work made signed out and other
  devices’ sessions. Pending feedback prevents repeated requests; failure keeps the
  sheet open with retry. Change password and Sign in open inside the sheet with Back.
- Choose Accent in any account panel (Cobalt, Terracotta or Violet); it applies to every app and open same-origin tab and survives reload when browser storage is available. If saving fails, inline feedback explains the current-page-only choice.
- Choose Theme (Light, Dark or Match system) under On this device in any account panel; the choice applies to every app and open tab (`essentia-theme`), and Match system follows the operating system.
- Folio: share a note and open the link at `/folio/shared/<id>` while signed out; older `/dictum/shared/<id>` links open the same view.
- Merces: recurring items post when the app syncs, catching up any missed periods.
- Merces: a weekly item names its weekday and first payment; a first payment on another weekday is refused, with the next matching day offered, and the form previews the first dates it will post.
- Merces: Plan lists every category in use with what uses it. Renaming one changes it on every transaction, recurring item and budget; renaming into an existing name merges the two, keeping that category's budget; removing one moves its uses to a chosen category. Nothing is deleted, and the dialog says what will move before it does. Quick-add files a line under any category the account uses and says which before it is added. Insights ends with eight badges for keeping records and planning: entries counted (1, 50, 250), months in a row with something recorded (3, 12), a first budget, a first recurring item and a finished month with more coming in than going out. They are read from the account as it is now, so imports count at once, deleting the records behind one takes it away, and no badge rewards spending more. Locked counted badges show how far along they are.
- Virtus: install as a PWA and check in offline.

## Current screen inventory
| Screen / route | User goal | Primary action | Key states | Responsive notes |
|---|---|---|---|---|
| Hub `/` | Pick an app | Open an app | Populated; empty registry | Four app cards: two by two below 768 px, two columns from 768 px, four from 1280 px; the whole card opens the app |
| Acta `/acta/` | Manage tasks | Add task (quick add; the header "New task" opens the full editor) | Empty, each list empty (Today, Upcoming, Someday, Done), filtered (none match), completed, added or ticked into another list ("Added to …", "Moved to …"); signed in: sync error with retry, keep-or-add question, a task changed on another device (Keep mine / Use theirs) | 320 px sidebar (today's figure, lists, categories) beside the list from 1024 px; below that the lists are a tab row under the header and categories follow the list |
| Folio `/folio/` | Write and find notes | New note | Empty library, list, editor (rich text, or markdown edited as source), search no results, empty folder, folder name refused, delete-folder confirmation, save failed, read-only with Export all when notes can't be stored | Library (folders and tags), list and editor from 1024 px, the library hideable; list + editor from 768 px (library folds into a filter bar); one pane below 768 px |
| Virtus `/virtus/` | Track habits | Check in today with the row's 24 px drawn checkbox; on an amount habit it fills to the goal (one unit without one) or clears, and partly fills as today's amount nears the goal; one less / one more steppers of one unit sit around today's handwritten "20 / 30 min", which opens a log dialog that adds to today's total (point or comma, up to 2 decimals) or clears it; the habit's name opens its page, Edit and Delete stay as quiet row actions; "New habit" at the right of the tab bar (the create pill on phone) opens a dialog with the name (#category), Repeats, Log as, and Category beside Tags; a habit's tags follow its schedule in the row and page metadata ("#morning #focus"); a habit with a weekly or monthly goal shows its progress in the period ("1 of 3 this week", "2 of 4 this month", "12 of 20 this week" for a weekly amount) | Empty (points to New habit), habits grouped To do, Done and Not due today (dimmed; a weekly or monthly goal stays in To do until the period's goal is met, then is not due for the rest of it), "Everything due today is done." when nothing is left to do, streak milestone, offline; one less disabled at nothing logged; the streak figure ("12d", or "3wk" and "2mo" for weekly and monthly goals, which count periods met) is empty at 0 | 280 px sidebar (today's figure, Streaks, Last 15 weeks, then Categories, Tags and Search and sort) beside the pane from 1024 px; below that the figure, streaks and weeks sit in a band above the pane (the phone keeping only the figure) and the filters open from the tab bar's Filter button in a sheet |
| Virtus Week, Month, Year and Stats views and the habit page | See progress; correct any week or day | Week opens on this week; Earlier, Later, This week or a chip of the last ten weeks picks another (not stored); a yes/no cell toggles, an amount cell takes a typed number (point or comma) saved on Enter or leaving the cell, Escape puts the saved one back, empty clears it, and Tab moves along the week; days before a habit's start can be logged and move its start back; later days are read only; Month opens on this month with today picked (an earlier month opens on its last day), Earlier goes back to the oldest habit's first month, picking a past or current day opens its editor with Week's cells, and the strip below shows each habit's due days done; Year opens on this year, Earlier goes back to the oldest habit's first year, and shows one heatmap for all habits then a strip per habit; a habit's name in any view opens its page in place of the tab, with a breadcrumb back to that tab (focus returns to the name), its figures, trend, 26-week heatmap and its due or logged days by month in Week's cells (Show older reveals 60 more); Stats picks the last 7, 30 or 90 days in its title row (30 by default, not stored) | Not enough data; a habit with no check-ins says so; Week with no habits shows the same empty state as Today (points to New habit); an amount that cannot be read keeps the saved one and says so; a log on a day not scheduled is drawn dashed and earns no streak or rate | In the same pane beside the same sidebar, filtered by its category and search; Stats shows four figures as a stat strip (two by two on phone), then its sections in two columns from 768 px |
| Dictum `/dictum/` | Find where Dictum went | Open Folio | Says Dictum is now part of Folio; documents on the device stay until Folio takes them in | Reading column |
| Shared note `/folio/shared/<id>`, also `/dictum/shared/<id>` | Read a shared note | Read | Loading, not shared any more, couldn't load; rich notes cleaned, markdown never renders HTML | Reading column |
| Merces `/merces/` (also `/aurum/`) signed out | Get access | Sign in / sign up | Validation, auth error, not set up (no Supabase project in this build) | 520 px column |
| Merces Month | Track money | Read what is left of the month's income; step between months with the arrows (from the first month with a transaction to this one); add from the quick add (Enter; `+` and a trailing category as before) or the header "New transaction" (the create pill on phone), whose dialog takes Expense or Income, amount, description, category and day and says when an expense would take its category over the month's budget; search the month's transactions, with type and category behind Filter | Empty account, empty month, over month (more out than in), no income, filtered, nothing matches, loading, sync error | 320 px overview column (the figure, In and Out, where it went) beside six months of spending and the month's transactions as a table from 1024 px; above them below that, the phone keeping only the figure and its arrows, rows on two lines |
| Merces Plan | Plan the month | Read the month against its budgets (planned, spent, under or over plan, categories over) and each budget's planned and spent; step months with the same arrows; set budget / add recurring / rename category | No budgets (dashes, points to the form), over budget, paused item, weekday mismatch, blank or unchanged category name, merge with budget kept | Full width without the overview column; stat strip two by two on phone |
| Merces Insights (badges, CSV export and import) | Review | Compare 12 weeks, 6 months or 12 months / see badges and their progress / export or import CSV | Empty, nothing in the chosen interval, badges waiting for budgets and recurring items, import errors, export unreachable (no file) or empty account | Full width; charts reflow at 375 |

## Interactions
| Interaction | Expected behavior | Keyboard / a11y | Failure and recovery |
|---|---|---|---|
| Add item (any app) | Appears at once, input clears and keeps focus | Enter submits; labelled input | Inline validation; nothing lost |
| Delete item | Removed at once with an Undo notice (Acta, Folio, Virtus, Merces); in Folio, Undo reopens the note, a shared note asks first because its link stops working, and its Undo says the link works again and offers Stop sharing; in Acta, deletion and Undo are each synced as a new version | Undo notice is a status region, so the deletion is announced | Save failure shown as an alert; the change lasts until the page closes |
| Theme | Light, Dark or Match system in the account panel; switches all apps and tabs | Segmented radio group with named options | Falls back to system preference |
| Sign in | One form, session shared across apps | Labelled fields, errors announced | Plain error, retry; local mode still usable (except Merces) |
| Sync | Background; status in the account panel | Status text, not only colour | Notice with Try again on the page; local copy kept |
| Share (Folio) | Generates link, copy button, stop sharing | Copy confirmed in a status region | Error with retry; if copying fails the link is selected for Ctrl+C |

## Empty, error, and no-permission content
- Empty: a serif one-liner ("Nothing on the list."), one muted sentence, and the primary action.
- Error: what happened and what to do ("Couldn’t sync with your account. Your changes are kept on this device.", with Try again beside it).
- No permission / not found: Shared links that are revoked, or whose note is deleted, show "This note isn’t shared any more." with a link to the hub. Any other unknown path outside Dictum shows the suite's 404 page, "Nothing lives at this address.", with a link to the hub.

## UX checks for every UI change
- [ ] The primary journey can be completed without guessing.
- [ ] Actions give clear feedback.
- [ ] Errors explain how to recover.
- [ ] Focus order and keyboard behavior are coherent.
- [ ] Layouts keep task priority across widths.


## Revised destination journeys

1. Open the hub and choose Folio · Your Notes, Acta · Your Tasks, Virtus · Your
   Habits or Merces · Your Money. Each is a card with a small sample of the app;
   clicking or tapping anywhere on it opens the app.
2. Open the primary working view: unified Folio writing with an explicit mode
   control, tasks, habit check-ins or finance. Current account/local-use boundaries
   continue until separately reviewed sync work is delivered.
3. Use the shared header for account access, appearance and search. It has the same
   parts in the same order everywhere: back to the hub, the app name, the app's views,
   one "New …" action and the account button, which holds Theme, Language and Accent. On phone the views
   become a tab row under the header and "New …" a pill at the bottom right of list
   screens. Ctrl+K/Cmd+K
   is recommended for navigation/actions and active-app records. The visible
   search control must offer the same entry; results must respect account access.
   Cross-app private-content search is deferred.
4. Reload or follow a legacy app/share URL. Existing content, access restrictions,
   revocation and available version history must survive the reviewed transition.
   A failed migration must leave recoverable originals and offer retry/recovery.

### Target screen and interaction changes

| Surface | Agreed direction | Remaining decision |
| --- | --- | --- |
| Hub | Four app cards with a sample, name and catchphrase, each opening its app; the shared header with Search and the account button; Theme, Language and Accent in the account panel | Implemented on the shared header. Dictum left the hub and `/dictum/` points to Folio; custom app creation excluded |
| Shared header and controls | One header, button set, icon field, chip, checkbox, overview figure, stat strip, title row and dialog for every app; dialogs are bottom sheets on phone; Acta keeps quick add beside its header "New task", which opens the full editor | Each app adopts them with its own layout; until then app headers keep their current layout |
| Folio | Dictum writing/preview patterns; collapsible library aside with single-level folders above the tag filter; explicit rich-text/markdown control | Syncing folders and notes to the account |
| Acta, Virtus, Merces | Use wide desktop space with comfortable reading regions, 24–32 px outer gutters and meaningful list/detail or summary areas; collapse on mobile | Exact density, pane arrangement and breakpoints require rendered review |
| Virtus habit settings and list filters | The add options and edit dialog label recurrence "Repeats" with six options: Every day, On chosen days (weekday toggles), A number of times a week (1 to 6, any days of a Monday-first week), Every few days (every 2 to 365 days from a start date, today when left empty), A weekly amount (a total a week; picking it switches Log as to An amount, whose goal becomes the Weekly goal) and Monthly (a number of times a month, or on day 1 to 31, the last day in a shorter month); each habit's metadata names its schedule ("3 times a week", "Every 2 days", "150 min a week", "Monthly on day 15") and check-ins "Log as" (Done or not / An amount); the sidebar lists All habits, then each category with its count (shown with two or more categories), then Tags (one `#tag` chip per tag in use with its count, A to Z, shown once a habit has a tag), then Search and sort; below 1024 px the same controls sit in the Filter sheet (Clear all, Done) | Filters apply on Today, Week, Month, Year and Stats and stay set across tabs; a category and a tag combine with each other and with the search, which also matches tags; a "Showing …" chip in the tab bar names them ("Showing Mind and #morning") and "Clear filters" clears them in one press (hidden on phone, where the Filter button's badge counts them); Clear all in the sheet also resets the sort and keeps the sheet open; Done, Escape or the backdrop close it back to the Filter button |
| Virtus tags | A Tags field beside Category in the add and edit dialogs takes tags separated by commas or spaces ("morning, focus" or "#morning #focus"); they are kept lowercase without the `#` | Letters (accents included), digits, `-` and `_`, 1 to 30 characters, up to 10 per habit; repeats are dropped; a broken rule names itself under the field ("Use up to 10 tags.") and blocks saving; one tag filter at a time, pressing its chip again clears it, and it lapses once no habit carries the tag; habits from before tags have none |
| Virtus notes | Each day of a habit can carry a short note, edited in the habit page's history rows (it saves when the field is left or on Enter; Escape puts the stored note back). "Ask for a note when I check in" in the add and edit dialogs opens a "Note for “name”" dialog when the habit's day goes from nothing logged to logged on Today (its check or the Log dialog's Add), starting with the day's note; Save keeps it and Skip leaves the note as it was | Up to 280 characters on one line; spaces are trimmed and runs of them folded; a longer note says "Keep the note to 280 characters." and is not saved; an empty note clears the day's note; clearing a check-in keeps its note; Week, Month, steppers and topping up an amount do not ask; habits from before notes have none and do not ask |
| Virtus categories | A small color dot leads each habit row and sits before the name in the category chips, and the Stats "By category" bar takes the same color; the default "General" category shows a neutral ring | Colors are automatic and nothing is stored: categories in use take one of six colors in the order they were created, starting at the color their name prefers, so up to six never share one and adding a habit never recolors an existing category (deleting a category or moving its oldest habit can shift later ones); names differing only in case share a color; the accent preference leaves them unchanged |
| Virtus view tabs | Today, Week, Month, Year and Stats, in the pane's tab bar (the current one marked with aria-current); the Streaks view is gone. Rows keep the current streak, each habit's page keeps current and best streak and its history, Stats keeps Current best and Best ever, the sidebar lists the three longest streaks, and Today can still sort by streak | The app opens on Today; the chosen tab is not stored; switching tabs (or leaving a habit's page) keeps the sidebar, its scroll and its filters |
| Virtus habit strength | Each habit's page shows Strength among its four figures, a 0–100 read of how the habit has gone lately ("N / 100"): due days only, newer days weigh more (half-life of 14 due days), a numeric habit short of its target earns its share of it, bonus days and an open today count for nothing; a weekly or monthly goal reads its periods instead, each earning its share of the goal (half-life of 4 periods), the open period and a part first one counting only once met | Shown from 7 due days (4 periods for a weekly or monthly goal), "Not enough days yet" before; derived from the log, nothing stored; not used in rows, the Stats view, the overview column, sorting or badges; editing a schedule or target re-reads the whole history, as streaks do |
| Acta lists | Today (due today, done or not, plus open overdue), Upcoming (open, due later, under a heading per day of the coming week, then Later), Someday (open, undated) and Done (completed), each with its count; the app opens on Today. The figure reads "N of M done today" over the Today list. Quick add in Today files the task as due today; elsewhere it stays undated unless a date is chosen. Today lists open overdue tasks first, then the day's timed tasks by time, then the rest; Upcoming orders each day the same way, timed before untimed. Ticking a task out of the open list moves focus to the next row and says where it went. Today rows due today show no day, only a time when they have one; overdue rows keep theirs. New task and Edit open one centred dialog (bottom sheet on phone) with Delete, Cancel and Save. From 768 px a row shows Edit and Delete on hover or focus (always on touch tablets); below it a tap on the row opens Edit and Delete waits in the dialog | Derived from the due day and done state; nothing new is stored for the lists; no category colours |
| Acta steps | The task editor lists the task's steps under a "Steps" label, each with a tick, its own text field, Move up, Move down and Delete, then an "Add a step" field with an Add step button. Enter in Add a step adds the step and keeps focus there; Enter in a step goes on to Add a step instead of saving. Alt+Up and Alt+Down in a step move it, and focus follows it; a move button keeps focus until the step reaches an end, then focus goes to the step's field. After Delete, focus goes to the next step, else the previous, else Add a step. Moves, adds and deletes are announced politely. Steps save with the task (Cancel discards them); blank ones are dropped; at most 50, of up to 200 characters, and the 51st is refused under the field. Rows with steps show "2/5" in mono in the meta line (read as "2 of 5 steps done"); rows without steps show nothing extra. Ticking the task leaves its steps alone | No nested steps, dates or priorities on steps, ticking steps from the row, or turning a step into a task; a steps edit on two devices is one task's conflict, not merged |
| Acta due dates | An "Add due date" toggle under the add field opens a labelled date field with Clear date; once set, the closed toggle reads "Due 28 May" and the next task starts undated. The task editor has the same field and Clear date. A partly typed date is refused with "Enter a full date, or clear it."; past dates are allowed and show as overdue. Once there is a day (in Today's quick add, today counts), a labelled Time field (24-hour) appears under the date with Clear time; the closed toggle then reads "Due 28 May 09:30", and rows show the time after the day in mono (Today rows due today show the time alone). Clear date clears the time too; a partly typed time is refused with "Enter a full time, or clear it.". Overdue still goes by the day: a task due today stays due all day, whatever its time | No date shortcuts (Today, Tomorrow), reminders, notifications, time zones other than the device's, or recurrence; a time without a day |
| Acta priority | A "Priority" select beside the due-date toggle offers None, Low, Medium and High and starts at None; the task editor has the same select, where None clears it. Rows show "Low priority", "Medium priority" or "High priority" in words (High in ink); the select is tinted while a level is chosen. None shows nothing. Tasks from before load as None. A "High priority" chip beside All and Open narrows the open list to high-priority tasks | No sorting or scoring by priority |
| Acta categories | Each task has one category. A "Category" field beside Priority in the add form (placeholder General) and in the task editor suggests the categories in use; names are trimmed with inner spaces collapsed, blank means General, and a name matching one in use ignoring case takes that category's spelling. Sidebar category rows (with their task count; shown with two or more categories) list each category once, filter the open list and match ignoring case; pressed again they clear. A "Manage" button beside the Categories label opens every category with its task count: Rename changes it on all its tasks (renaming into an existing name says the two become one and how many tasks move, then shows Merge), Remove says how many tasks move to General first. Each category's name has an 8 px colour dot before it in the sidebar rows, pills, task rows and Manage (General a neutral ring); in Manage a Colour select per category offers Auto (the name's automatic colour) or one of six named colours, applied to every task in it, kept on reload and synced; a rename keeps the colour, a merge takes the other category's. General has no actions; a blank or unchanged name is refused under the field; a filter on a renamed category follows it | No tags, free colour picking, sorting or grouping by category; the filter still resets on reload; stored spellings are not rewritten until a category is changed |
| Acta/Virtus `#` categories | In the Acta add-task and Virtus add-habit fields, a whole word `#name` files the new item under that category: `#` at the start or after a space, then letters (accents included), digits, `-` or `_` up to the next space or the end; `_` reads as a space. The tag leaves the saved title, wins over the Category control and takes the spelling of a category in use that matches ignoring case. With several tags the last wins and the earlier ones stay in the title as typed; `\#` saves a literal `#`. `C#`, `a#b`, `#work,`, a lone `#` and a tag longer than the category limit (100 characters in Acta, 50 in Virtus) are plain text. A text that is only a tag is refused like an empty one. Examples: `Buy milk #errands` → "Buy milk" in errands; `Read #deep_work` → "Read" in Deep work when that is in use; `Fix C# bug #work` → "Fix C# bug" in work; `Pay \#3 invoice` → "Pay #3 invoice" in the Category control's choice; `A #x #y` → "A #x" in y. While a tag is typed, a list of categories in use that complete it opens under the field (the input is a combobox): Up and Down move, Enter or Tab picks, Escape closes, a tap picks (44 px rows); names a tag cannot spell (with `_` or symbols such as `&`) are not offered. A line under the field reads "Category: Work" while a tag is present and is announced politely | Only the category: priority, due dates and schedules keep their controls; edit dialogs do not read tags; nothing new is stored |
| Locale selection | Language selector in the hub account panel: English (UK) default/fallback and Português (Portugal); device-local across all current apps and open tabs | Regional display only; EUR, Monday-first weeks, stored content and existing input/CSV rules retained |

### Migration acceptance before retiring entry points

- Inventory both note stores, legacy keys, stable IDs, timestamps, local versions,
  tags/folders, ownership and deletion records. Do not conflate matching titles.
- Preserve `/dictum/shared/<id>` while signed out, including read-only rendering,
  revoked/not-found/error states, retry behavior and `noindex`. Canonical path `/folio/shared/<id>`.
- Keep `/dictum/` and `/aurum/` entry compatibility. `/merces/` remains proposed;
  route rewrites and internal renames need review before changing built assets.
- Preserve available Dictum versions and restore behavior; current versions are
  device-local, not synced, and cleared on sign-out. Already-cleared versions cannot
  be recovered by migration. Changing history retention/sync needs separate review.
- Test local-only and signed-in content, account isolation, repeat/interrupted
  imports, collisions, share revocation, history restore and rollback before
  removing source storage (the separate Dictum hub entry is gone).
- Keep rich text and markdown originals recoverable; review conversion and
  identity mappings before switching editor modes or merging stores.

### States and accessibility for subsequent delivery

Each new surface needs loading, empty, error/retry, success, disabled and validation
states, or a documented reason a state does not apply. Search needs empty-query,
no-results and unavailable-source states. Mode changes must explain any conversion
and preserve content on cancellation/failure. Mobile pane changes must retain a
clear back action; dialogs restore focus, Escape closes them, and color is never
the only indication. Theme and item transitions must not delay navigation or undo. Record-create/delete
motion covers tasks, notes, habits, documents and transactions; state and focus
update immediately while entering rows, remaining row positions and empty/Undo
feedback provide visual continuity. Hub-entry management is outside this change.
