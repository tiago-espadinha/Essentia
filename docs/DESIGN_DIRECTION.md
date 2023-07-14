# UX/UI Design Direction

Status: Approved
Tokens file: packages/tokens/tokens.css
Approved by: tiago-espadinha
Revised destination approved: 2026-11-06; direction D (dense workspace) approved 2026-12-06.
Implementation status: the tokens file and the apps still show the previous editorial look (Instrument fonts, warm sand, terracotta, 6/10/14 px radii). Direction D lands app by app; until a part is rebuilt, its current rules below still describe it. Where the two disagree, direction D is the target.

## Design thesis
A dense, quiet workspace: four tools that show a lot at once without shouting. A persistent sidebar holds the live summary and the filters, the right pane holds the work, and serif figures carry the numbers. The interface steps back so the content (tasks, notes, habits, money) is what you see.

## Fit
The suite is for daily personal use, so it has to be calm enough to open many times a day, and it is shown to portfolio reviewers, so it has to look deliberate rather than templated. One editorial language across the destination apps makes the suite read as one product, while each app keeps the layout its content needs.

## Choice and alternatives
- Chosen (2026-12-06): direction D, dense workspace. IBM Plex Sans for the interface, IBM Plex Serif for titles and figures, cobalt accent, 3 px radius, sentence-case labels, white working surface beside a light grey sidebar. Virtus is the first app drawn in it; the other apps follow through the shared sidebar shell. Dictum folds into Folio; Aurum becomes Merces through separately reviewed compatibility work.
- Alternatives considered (four directions on the same Virtus Today screen): A editorial ledger (Newsreader and Source Sans 3, ink blue); B Swiss archive (Inter Tight and Inter, red); C refined stationery (Libre Caslon Text and Public Sans, terracotta); D dense workspace (chosen). Earlier: a redesign (`create` mode) and per-app accent colours.
- Accent: Cobalt is the default; Terracotta and Violet stay as alternatives in the account panel. The palette previously called Blue becomes Cobalt. The preference stays on the device under `essentia-accent`, shared across apps and open tabs on the same origin. Account sync is excluded. Arbitrary color selection is not included.
- Trade-offs: apps are told apart by name, serif title and icon, not colour. The denser layout asks more of hierarchy, so weight, hairlines and serif figures do the work that whitespace did before.

## References
`design/refs/` is empty. The references are the existing apps and the original mockups in `docs/specs/` (`todo-design-6.html`, `design-1-editorial.html`, `habit_tracker_ui.html`, `markdown_editor_ui.html`, `personal_finance_ui.html`): borrow the serif display titles, hairline rules and generous whitespace; revise essential labels for readability.

## Principles
1. Content first: chrome is quiet, flat, and uses hairlines rather than boxes and shadows.
2. One suite: same tokens, theme, type and controls in every app; layouts differ only where the content needs it.
3. Readable by everyone: WCAG 2.2 AA contrast, 11 px minimum text, full keyboard use.

## Visual language
- Tone: calm, precise, compact, unhurried.
- Typography:
  - IBM Plex Serif (400, 500): app names, view titles, section headings and figures (overview number, streaks, amounts in Stats). Figures use lining numerals.
  - IBM Plex Sans (400, 500, 600): everything else. 14 px for UI and body, 16 px in inputs (no zoom on phones), 13 px for field labels and secondary lines, 12 px for metadata and captions.
  - Fonts are self-hosted woff2 from the tokens package, not loaded from a font service.
  - Labels are sentence case in Plex Sans 500. No uppercase tracked labels and no mono labels; JetBrains Mono is retired with the Instrument fonts. Times, dates and counts use tabular numerals in Plex Sans instead.
  - Lora: Folio's editor body only.
  - Scale: 11 / 12 / 13 / 14 / 15 / 16 / 17 / 20 / 22 / 26 / 40 px. Nothing below 11 px (11 px only for the small "new" badge tag and week-chip captions).
  - Instrument Serif, Instrument Sans, JetBrains Mono and Playfair Display are retired.
- Color roles (light / dark). Ratios are against the background / sidebar surface:
  - Background `--color-bg` #FFFFFF / #121214; sidebar surface `--color-side` #F6F6F4 / #18181B; raised panel (sheet, dialog) #FFFFFF / #1C1C20.
  - Text `--color-ink` #18181B / #EDEDEF (17.7 / 16.0); muted `--color-mid` #5B5B63 / #A1A1AA (6.7 / 7.3).
  - Decorative lines `--color-faint` #E4E4E0 / #2A2A2E; control borders `--color-line-strong` #85858E / #6B6B73 (3.7 and 3.4 on the sidebar / 3.5). The mockups drew the light border as #A1A1AA, which is 2.6:1 and fails the 3:1 control rule; #85858E replaces it.
  - Accent fill, accent text, links and focus `--color-accent`: Cobalt #2F55C8 / #7C9BF0 (6.5 / 7.0), with `--color-on-accent` #FFFFFF / #0F1320 (6.5 / 6.9).
  - Alternate accents (light / dark): Terracotta #B4532A / #E58A5F (5.0 / 7.3); Violet #6B46C1 / #A88BF0 (6.4 / 6.8). The same on-accent colours pass on each (5.0 or better).
  - Partial fill `--color-part` #C3CFF2 / #2D3A66: the rising fill of a partly done amount. Decorative: the accent border and the typed amount carry the state.
  - Heatmap, five steps from empty to full (light / dark): #EEEEEC #D2DBF5 #9DB0EA #5F7FDA #2F55C8 / #1F1F23 #26304F #3A4C85 #5873C4 #7C9BF0. The steps follow the selected accent; every heatmap has a text alternative.
  - Danger `--color-danger` #B42318 / #F97066 (6.6 / 6.7) for text, outlined danger buttons and the destructive fill; alert tint #FEF3F2 / #2B1614 with edge #F2B8B5 / #7A2E28 (text on tint 6.0 / 6.1). Success #3F6B4C / #6AAF7D is kept until a screen needs it redrawn.
  - Category markers (decorative, beside the category name; light / dark): ochre #8A6412 / #D9A94A, teal #1F6F6B / #5BBDB5, rose #A63D6B / #E58AB0, olive #5E6B1E / #AEBB5E, slate #4F5D6E / #A3B1C2, umber #5E4330 / #9C7A66; neutral = muted. Each is 4.9:1 or better on the new light surfaces and 7.2:1 or better on the dark ones; the accent preference does not change them.
  - Scrim behind dialogs and sheets: ink at 42 % / black at 60 %.
  - All text pairs are 4.5:1 or better; control borders and focus 3:1 or better (ratios recorded in the tokens file).
- Spacing scale: 4 px base: 2, 4, 8, 12, 16, 24, 32, 48, 64, 96 (`--space-*`).
- Borders, radius, elevation: 1 px hairlines in `--color-faint`; one radius, 3 px, for buttons, inputs, chips, checkboxes, cells, dialogs and sheets (`--radius-full` only for category dots and the phone create pill); flat by default, `--shadow-overlay` only for popovers, menus, dialogs and sheets, plus the phone create pill, which floats over scrolling content.
- Iconography: simple line icons, 1.5 px stroke, `currentColor`, 16 and 20 px; always paired with a text label or an accessible name. The shared parts draw their own (back, close, plus, search, chevrons, tick, open-in); no text glyphs such as × or ↗ stand in for icons. App icons are the one exception to "line": each app has its own 24 px glyph (Essentia a classical column, Folio a ringed notepad, Acta two task rows, Virtus a grid of habit dots, Merces a stack of coins beside a euro coin) drawn with the same strokes, plus small solid marks where a filled shape says "done". They come from `AppIcon` in `@essentia/ui` at 20 px in `--color-accent` (5.0:1 or more on the background and sidebar for every accent and theme), and always sit before the app's name, so they are decorative (`aria-hidden`) and the name stays the accessible name: on hub cards and in each app header. Favicons and home-screen icons are the same glyph in white on the default cobalt tile (6.5:1); static files cannot follow the chosen accent. Dictum, retired into Folio, wears Folio's.
- Motion: use existing `--duration-fast` 150 ms and `--duration-normal` 250 ms for brief theme and app-entry transitions. Theme palettes switch immediately to preserve contrast; nothing interpolates text and background colors. Record-create/delete transitions are approved for tasks, notes, habits, documents and transactions: animate entering records and the resulting row reflow or empty/Undo feedback, with immediate state updates. Do not delay navigation, focus, feedback or undo; zero nonessential motion under `prefers-reduced-motion`. Finance chart bars ease to new values over `--duration-normal` with `--ease` when the interval changes, never on first draw; labels and the table switch at once, and the bars stay still under `prefers-reduced-motion`. Custom app-management motion and other decorative chart motion need separate decisions.
- Imagery: none; data visualizations (heatmap, charts) use the accent, heatmap steps, ink and mid tokens.
- Content voice: short, plain, lowercase-friendly labels; no exclamation marks; errors say what happened and what to do.

## Signature element
The persistent sidebar: a light grey column with the live summary in serif figures, then the filters, that stays put while the tabs swap only the right pane. The paper grain retires with the sand palette; direction D draws a plain white working surface.

## Rules
- **Do:** use serif titles and figures, weight and sentence-case controls to create hierarchy; separate with hairlines; keep one primary action per view using the selected suite accent; use `--color-accent` for accent-coloured text and links; build every app and the hub from the shared parts in `@essentia/ui` (header, buttons, field, chip, checkbox, figures, dialog).
- **Avoid:** per-app colour schemes or new hex values in app CSS; cards and drop shadows on cards outside the hub; shadows outside overlays other than the phone create pill; app-specific buttons, chips or checkboxes; text below 11 px; uppercase tracked or mono labels; radii other than 3 px outside dots and the pill; muted text in `--color-faint`; `--color-faint` as an input border; retired fonts; component-library default looks.

## Components and patterns
| Component | Purpose | Rules and states |
|---|---|---|
| App header | Back link to Essentia, serif app name, then on the right Search and the account button | 68 px from 768 px, 64 px on phone, hairline below. The theme toggle leaves the header for the account panel (Theme under On this device). Views and the "New …" button move into the pane's tab bar. On phone the back link shows only its icon. The hub uses the same header without the back link |
| Buttons | Primary: the one main action. Secondary, text, danger and danger-outline: everything else | 40 px on desktop, 44 px on phone, 3 px radius, 14 px Plex Sans 600 (primary) or 500. Primary: accent fill with `--color-on-accent` text; secondary: 1 px `--color-line-strong` border; text: no border; danger-outline: danger text and 1 px danger border (Delete account…); the destructive confirm is a danger fill. One filled accent button per screen. Focus ring, disabled at half opacity |
| Icon button | Search, account, close, period arrows, timer | 36–40 px (44 px on phone), 1 px `--color-line-strong` border for period arrows and the timer, none in the header; line icon, accessible name also shown as tooltip; pressed or expanded state where it toggles |
| Create action | "New note", "New task", "New habit", "New transaction" | An accent button with a plus icon at the right end of the pane's tab bar on desktop; on phone list screens a bottom-right accent pill with a plus icon and the label |
| Field with icon | Search, quick add | One bordered 40 px box (44 px on phone), 3 px radius, with a leading 16 px icon; focus ring on the whole box. Acta's quick add: plus icon, Enter adds, no button |
| Chip | Tags and filters | 30 px, 3 px radius, 13 px Plex Sans 500, `#tag` then its count at 70 % opacity; pressed = ink fill with background text. Active filters show once more as a removable chip ("Showing Mind and #morning ×") in the tab bar. A 44 px hit area on phone |
| Checkbox | Done state, and progress for amounts | A 24 px square, 3 px radius, 1.5 px border: `--color-line-strong` when open, accent when partly or fully done. Partial = `--color-part` rising from the bottom by the share of the goal; done = accent fill with a `--color-on-accent` tick. A 44 px hit area on phone |
| Overview figure | The top of the 280 px sidebar | 13 px muted line ("Today, Sunday 6 December"), 40 px serif figure with the total in muted ("3/6"), 13 px muted caption, 4 px accent meter that repeats the text |
| Stat strip | Stats views | Four figures, serif numbers, two by two on phone |
| Title row | The pane heading | 26 px Plex Serif 500 naming the period or view ("Sunday, 6 December", "30 Nov – 6 Dec 2026"), then on the right a back-to-now button when away from the current period ("This week") and 36 px bordered Earlier / Later arrows; Later is disabled at the current period |
| Text input, select, textarea | Data entry | 40 px (44 px in the account sheet and on phone), `--color-line-strong` border, 3 px radius, 16 px text, 13 px 500 label above, inline validation in danger colour. Numbers take a decimal comma or point (1.5 or 1,5) |
| Metadata label | Short metadata | 12 px Plex Sans in `--color-mid`, joined with " · " (category · schedule · #tags); numbers tabular. No mono |
| List row | Tasks, transactions, habits, notes | Hairline separators, no cards, at least 48 px; selected = sidebar-surface background with a 2 px inset accent bar; metadata on a 12 px muted second line led by the category dot |
| Dialog / popover | Confirm, forms, timer | Centred, raised panel colour, 3 px radius, `--shadow-overlay`, over the scrim. Header row: 22 px serif title and a 36 px close button, hairline below; 24 px padding; footer on the right: Cancel, then the primary (or the danger fill). On phone a bottom sheet. Focus trapped, Esc closes, focus returns to the opener |
| Empty state | First use | Serif one-liner, one sentence in muted text, primary action (exceptions, user decisions 2026-10-16: the hub before any app exists has no action; when the view's own add field sits directly above the empty state, that field is the action and no button repeats it, as in Acta; that rule covers the list and its empty state only, so Acta's header "New task" still opens the full editor; in Folio the header "New note", or the pill on phone, is the action and the empty state does not repeat it) |
| Toast / inline error | Feedback | Plain text, status colour, retry action where it applies. An alert inside a dialog or sheet sits on the danger tint with its edge colour, 3 px radius, 14 px text |
| Account sheet | The account panel in every app | See [Account panel](#account-panel) |

## Responsive behavior
- 375px: full-width working views with 16 px gutters, no horizontal page overflow,
  and touch targets at least 44 px. Phone means below 768 px: 64 px header, a 52 px
  tab row under it, 44 px controls, bottom-sheet dialogs and the create pill. On
  phones categories and tags sit behind a Filter button that opens a sheet (Clear
  all, Done). Folio uses one pane at a time with a back control.
- 768px: preserve clear task priority and readable text. Folio can show list/editor;
  exact pane breakpoints for the unified workspace remain TBD.
- 1280px and wider: Acta, Virtus and Merces use available desktop width with
  24–32 px outer gutters and meaningful list/detail or summary regions. Constrain
  reading/editing line lengths rather than forcing a single narrow page column.
- Sidebar shell (direction D): from 1024 px a 280 px sidebar on the sidebar surface
  (24 px padding, 32 px on the outer edge, hairline on its right) beside the pane
  (36 px side padding). The pane opens with a 58 px tab bar: the app's views as
  15 px tabs with a 2 px accent underline on the current one, then on the right the
  active-filter chip and the "New …" button. Tabs swap only the pane; the sidebar,
  its scroll position and its filters stay. Filters apply in every tab and stay set
  when you switch. Below 1024 px the summary sits above the pane and the filters go
  behind the Filter button, as on phones (768–1023 px is not drawn yet; confirm it in
  the rendered review). Acta and Merces move to this shell when the shared sidebar
  reaches them; until then their 320 px layouts below still hold.
- Acta (Desk): from 1024 px a 320 px sidebar (overview figure, the Today,
  Upcoming, Someday and Done lists, then categories) beside a workspace of at most
  720 px, with a 48 px gap, hairline divider and 32 px outer gutters. Below 1024 px
  the lists become a full-width tab row under the header, the figure sits above the
  quick add and categories wrap as pills after the list; below 768 px the title row
  is hidden (the tab row names the view) and "New task" is the create pill.
- Virtus (direction D, approved 2026-12-06). Tabs: Today, Week, Month, Year, Stats.
  - Sidebar: the overview figure (daily habits done today, how many under way),
    Streaks (top three daily streaks as hairline rows), Last 15 weeks (heatmap of
    daily habits, 11 px squares, today outlined), Categories (rows with dot and count;
    the current one bold with a 2 px accent bar; All habits first) and Tags (chips).
  - Today: title row with the date and the filter summary, then groups To do, Done
    and Not due today (muted), each with a count. A row is: the 24 px checkbox, the
    name (opens the habit) over its metadata, then for an amount one less / "20 /
    30 min" / one more (32 px bordered), for a times-a-week habit "1 of 3 this
    week", a timer button for minute habits, and the streak as a 20 px serif figure
    with "d" or "wk". The pane's list is at most 780 px.
  - Week: title row with the week's dates and arrows, then a strip of the last ten
    weeks (76 px chips with a 3 px completion meter; the current one outlined in the
    accent). The editor is a table: habit (dot, name, schedule), seven 64 px day
    columns (today's header in the accent), and a 96 px Week total ("3 of 3 this
    week", "142 min / goal 30 a day", "5/7 days done"). Every cell is 48 × 36 px and
    editable in any week, past ones too: yes/no cells toggle; amount cells take a
    typed number in place (decimal comma or point; Tab moves along the week). Cell
    states: not done (border), part of the amount (accent border and rising part
    fill), done (accent fill, tick or the number), not scheduled (dashed faint border,
    a dash). A footer row counts daily habits done per day and for the week; a legend
    names the four states.
  - Month: a calendar of daily completion in the heatmap steps (category dots per
    day); picking a day opens its editor beside the calendar, where changes save to
    that day; below, a habit-by-day strip for the month.
  - Year: the calendar year (January to December, arrows for earlier years), first
    one heatmap for all habits, then one per habit; amount habits shade by amount
    ("darker means more pages; pale squares are partial days").
  - Stats: the stat strip, Strength, last 30 days per habit (current and best streak,
    check-ins), and the badge shelf: each badge with its icon, name, what earns it,
    and "Earned 5 Dec 2026" or its progress ("3 of 4 weeks"). Fifteen badges: the
    ten existing ones plus five for the new schedules (Steady weeks: meet a weekly
    target 4 weeks running; Full measure: reach a weekly amount target; Every other
    day: keep an every-few-days habit for a month; Month made: meet a monthly
    target; Perfect week: every habit due, every day of one week).
  - Habit detail: a Read view with the trend (a weekly average line for amounts),
    current and best streaks, a 26-week heatmap and the history as editable rows,
    each with its note; Edit habit opens the form.
  - Habit form (dialog, 720 px wide): Name; Kind as a two-part switch (Yes or no / An
    amount); for an amount, Goal a day and Unit; Category (select, with New
    category…) and Tags; Schedule as six options: Every day, On certain days
    (weekday toggles), A number of times a week (any days), Every few days (every N
    days from a start date), A weekly amount (needs the amount kind) and Monthly (N
    times a month, or on day N); then Remind me (a time), Ask for a note when I check
    in, and Show a timer (only for amounts in minutes or hours). Footer: Cancel,
    Create habit.
  - Timer: a dialog on desktop and a bottom sheet on phones, with what is already
    logged today and the goal; it keeps running if closed (a bar on Today shows it),
    and the session can be discarded.
  - Reminders: a notification at the set time only while a Virtus tab is open. No
    push and no server work; the form says so next to the time.
  - Phone: header, a 52 px tab row, the Filter button; the week editor scrolls by
    week with the same cells at 44 px; the create pill for New habit.
- Merces (Desk; drawn as Aurum on the boards): one month at a time. Month has a
  320 px overview column (overview figure "Left in {month}" with "of {income} in"
  and a meter of what is left of income, or "Over in {month}" when more went out;
  then In and Out as hairline rows and "Where it went" as category bars) beside the
  workspace, with a 48 px gap, hairline divider and 32 px outer gutters. The
  workspace has the title row (the month, previous and next month arrows as
  bordered icon buttons), six months of spending as bars with the chosen month in
  the accent, the quick add (plus icon, Enter adds), then Transactions with a
  search field and a Filter toggle, as a table of date (12 px mono), description,
  category and amount. Plan and Insights drop the column: Plan has "{month} plan"
  with the same arrows, the stat strip and By category, then budgets, recurring
  items and categories in two columns. "New transaction" opens a dialog: Expense or
  Income, a large serif amount on a rule, description, category and day, a budget
  hint in the danger colour, Cancel and Add. Below 1024 px the column sits above the
  workspace (the figure beside In and Out from 768 px); below 768 px only the figure
  and its arrows stay, the title row is hidden, rows read description over
  "category · date", and "New transaction" is the create pill. Wide finance tables
  scroll inside labeled, keyboard-focusable regions; prose stays at most 65
  characters per line. Signed-out finance retains a readable form width.
- Hub: app cards on the desk, two by two on phones, two columns from 768 px and
  four from 1280 px. Each card shows a small sample of its app, its name and
  catchphrase, and the whole card opens the app through one link named after it.
  Cards sit flat and slightly tilted; on hover or focus they straighten and lift
  with `--shadow-overlay`. The hub uses the shared header: Search, theme and account.
- Folio: Dictum-inspired writing/preview workspace and collapsible library aside;
  rich-text/markdown mode control. The aside holds search, All notes, Unfiled and
  single-level folders with counts, then the tag filter; from 1024 px a list-header
  toggle hides it and the choice is remembered on the device. Below 1024 px it folds
  into the Filter bar. A note's folder is picked in the editor's details row.
  Convert, Versions and Delete always sit in an icon More menu. From 1024 px the
  editor bar is one 48 px row of 32 px controls: the formatting toolbar, then Pin and
  Share as text buttons and More; Pin and the Write/Preview switch show pressed as an
  ink fill. Only a markdown note being written in a narrow editor keeps the formatting
  toolbar on a second row. Below 1024 px the bar keeps to two rows: Pin and More (with
  Share in it) on the first, the toolbar below, and on phones Pin shows only its icon.
  Keep separate Dictum discoverable until safe.
- Navigation: retain the header’s back-to-hub link at every width. Validate exact
  breakpoints, density, reading order and pane controls in the implementation’s
  rendered review; the historical centred-column screenshots do not prove this target.

## Accessibility
- Keyboard and focus: every action reachable by keyboard; visible 2 px focus ring in `--color-focus` with 2 px offset; dialogs trap focus and restore it.
- Semantics and labels: landmarks (`header`, `main`, `nav`); real buttons and inputs; labels on every control; charts and the heatmap have text alternatives.
- Contrast: WCAG 2.2 AA; ratios recorded in the tokens file.
- Reduced motion: durations drop to 0 under `prefers-reduced-motion`.

## UI states
Loading / Empty / Error and retry / Success / Disabled / Validation / Permission denied: every data view has loading (quiet skeleton lines, no spinners over 300 ms waits), empty (see component), error with retry, and success feedback; disabled controls keep 3:1 borders; validation is inline under the field; signed-out states in current Aurum (destination Merces) and synced views explain sign-in with one action.

## Deferred design choices

Until the account panel takes over Theme (Light, Dark, Match system), the header
toggle stays as it is: a moon in light mode and a sun in dark mode, offering the other
theme, with the stable Dark accessible name and pressed state (pressed means dark);
decorative SVGs use currentColor and are hidden from assistive technology.

Item create/delete means records inside each app (owner clarification): tasks, notes,
habits, documents and transactions. Brief motion is approved; it must preserve
existing storage, sync, deletion, Undo and focus behavior. Custom app creation or
hub-entry management is excluded. Virtus's view tabs become Today, Week, Month, Year and Stats in direction D,
still with no separate Streaks view (streak counts stay on rows, in the sidebar, in each habit's detail and in Stats);
its form labels follow the direction D form (Kind, Schedule). Category markers are an 8 px dot before the category name in habit rows and
filter chips, and the Stats bar fill; the text carries the meaning, the dot is hidden from assistive technology and keeps
an outline in forced colors. Six marker tokens (`--color-category-1` to `-6`: ochre, teal, rose, olive, slate, umber) are
assigned automatically, and the default category is a neutral ring. Acta uses the same markers before the category name in its
sidebar rows, category pills and task meta; there a colour can also be chosen per category in Manage (Auto or one of the six
named tokens, never for General), stored with the category's tasks and synced; Auto keeps the automatic hue. They remain distinct from success/danger and every accent. New palettes
require verified text (4.5:1), control and focus (3:1) contrast in both themes.

## Account panel

Direction D (approved 2026-12-06). The account button sits in every app's header and
the hub's, in every account state, and opens the same panel: a 440 px sheet from the
right over the scrim (full screen on phones), with a 22 px serif title "Account" and a
close button. Sections are separated by hairlines with 17 px serif headings:

1. **Account.** "Signed in as" and the email, with Change beside the password
   ("One password for every Essentia app."). Change password opens inside the sheet
   as a sub-view with Back: Current password, New password, Confirm new password,
   "Forgot your password?", and the primary Change password; success returns to the
   panel with "Your password has been changed. Use the new password next time you
   sign in."
2. **Sync in {app}.** "Up to date" or "Last synced today at 14:02" with Sync now. When
   sync fails, an alert on the danger tint: "Couldn't sync with your account. Your
   latest changes haven't reached your account yet. Try again, or sign out anyway and
   lose them.", with Try again; Sign out then becomes Sign out anyway.
3. **On this device.** Theme (Light, Dark, Match system), Language, Accent (Cobalt,
   Terracotta, Violet), each a segmented control or native select, with "Applies to
   every app in this browser." The theme toggle leaves the header for this group.
4. **Sign out**, with what it does: "Sends your latest {app} changes first, then clears
   this device's account data in Folio, Acta, Virtus and Merces. Work made while
   signed out stays; your other devices stay signed in."
5. **Delete account…** last and apart, as a danger-outline button: "Permanently
   deletes your account and everything synced to it in every app."

Signed out, the panel shows "Not signed in", what the app does without an account
("Virtus keeps your habits on this device only. Sign in to sync them and use them on
your other devices."), Sign in, then On this device. Loading and "unavailable in this
build" keep their current wording. Focus starts on the first account action, or on
Theme when there is none, moves to the sub-view's heading and back to Change on Back,
and returns to the account button on close.

### Deleting an account (design only)

One dialog, "Delete account?": one sentence on what goes ("This permanently deletes
your account and everything synced to it in Folio, Acta, Virtus and Merces."), then
"Copies on your other devices and files you exported aren't affected.", the field
"Enter your password to confirm", Cancel and a danger-fill Delete that stays disabled
until the field has text and reads "Deleting…" while it works. No typed email and no
sync warning. Accounts without a password receive an emailed code and type it in the
same field. Errors stay inside the dialog: "That password isn't right. Nothing was
deleted." or "Couldn't confirm the deletion." with Try again; before sending again the
app checks whether the first request already deleted the account. Afterwards the hub
shows "Your account has been deleted" with what went, that other devices keep their
copies until they sign out, a notice when the browser blocked clearing some data, and
Go to Essentia. On phones the dialog is a bottom sheet.

Nothing here is built until there is a server function that deletes only the signed-in
person, server-side checking of the password or code, a decided backup period and a
security review.

## Accent preference

Choose Accent in the account panel of the hub or any app; native named options work with keyboard and touch.
The choice applies immediately and before rendering each app on reload. Invalid,
missing or removed preferences fall back to Cobalt; a stored Blue reads as Cobalt.
Blocked reads use the default; a failed save keeps the current-page choice and shows
unsaved feedback. Cross-tab changes and storage clearing update the palette. Semantic
status and category colors retain their meaning. Palette switching has no color animation.

## Locale preference

The hub account panel offers a native Language selector with English (UK) and Português
(Portugal), using their self-names. English is the default and fallback without
browser-language detection. Selection updates all current apps and open tabs on
the same origin; it stays on this browser rather than the account. Failed saves
keep the current-page language and explain that it could not be saved. Labels
wrap naturally at narrow widths, and changing language retains focus and edits.
Translate application-owned copy and accessible names, including existing Dictum
and shared pages; user content, category names and export formats stay unchanged.
Dates and numbers follow the selected locale; currency remains EUR. Existing
numeric input rules and Monday-first weeks remain compatible. Browser-owned
pickers and validation follow browser settings.

## Historical visual acceptance evidence

These checks describe the previous implementation, not acceptance of the revised
hub, typography, palettes or layouts. Subsequent UI work needs fresh evidence.

- [ ] The primary task is obvious on every screen.
- [ ] The UI shows the thesis and signature element, not generic defaults.
- [x] No hardcoded colors or fonts outside the tokens file (`scripts/check-design-drift.sh` is clean).
- [x] Layout works at 375, 768, and 1280px (screenshots in `design/shots/`).
- [x] Focus, contrast, labels, and keyboard behavior checked. (Tab walk at 768, light and dark, on every app; Aurum signed out only. Its signed-in screens passed axe but have had no Tab walk.)
- [ ] Loading, empty, error, and success states exist.
