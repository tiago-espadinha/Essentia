# UX/UI Design Direction

Status: Approved
Tokens file: packages/tokens/tokens.css
Approved by: tiago-espadinha
Revised destination approved: 2026-11-06; direction D (dense workspace) approved 2026-12-06; its light paper finish (paper ground, hand-drawn marks, handwritten figures) approved 2026-12-06.
Implementation status: the tokens file and the apps still show the previous editorial look (Instrument fonts, warm sand, terracotta, 6/10/14 px radii). Direction D, with its paper finish, lands app by app; until a part is rebuilt, its current rules below still describe it. Where the two disagree, direction D is the target.

## Design thesis
A dense, quiet workspace printed on light paper: four tools that show a lot at once without shouting. A persistent sidebar holds the live summary and the filters, the right pane holds the work. The type is set like a printed template, and whatever you would fill in by hand on that template (the day's total, streaks, amounts) is written in ink. The interface steps back so the content (tasks, notes, habits, money) is what you see.

## Fit
The suite is for daily personal use, so it has to be calm enough to open many times a day, and it is shown to portfolio reviewers, so it has to look deliberate rather than templated. One editorial language across the destination apps makes the suite read as one product, while each app keeps the layout its content needs.

## Choice and alternatives
- Chosen (2026-12-06): direction D, dense workspace. IBM Plex Sans for the interface, IBM Plex Serif for titles and figures, cobalt accent, 3 px radius, sentence-case labels, white working surface beside a light grey sidebar (the paper finish below replaces the white surface and the straight 3 px radius). Virtus is the first app drawn in it; the other apps follow through the shared sidebar shell. Dictum folds into Folio; Aurum becomes Merces through separately reviewed compatibility work.
- Chosen finish (2026-12-06): light paper. An off-white ground with a faint grain in the light theme, a deeper cobalt, hand-drawn outlines on controls and marks, and Caveat for the handwritten figures. IBM Plex stays for every label, heading and line of body text. Alternatives drawn on the same screens: plain white (the first D boards), warm paper and a cream sheet with coarser grain; straight pen marks instead of drawn ones; Patrick Hand instead of Caveat.
- Alternatives considered (four directions on the same Virtus Today screen): A editorial ledger (Newsreader and Source Sans 3, ink blue); B Swiss archive (Inter Tight and Inter, red); C refined stationery (Libre Caslon Text and Public Sans, terracotta); D dense workspace (chosen). Earlier: a redesign (`create` mode) and per-app accent colours.
- Accent: Cobalt is the default; Terracotta and Violet stay as alternatives in the account panel. The palette previously called Blue becomes Cobalt. The preference stays on the device under `essentia-accent`, shared across apps and open tabs on the same origin. Account sync is excluded. Arbitrary color selection is not included.
- Trade-offs: apps are told apart by name, serif title and icon, not colour. The denser layout asks more of hierarchy, so weight, hairlines and figures do the work that whitespace did before. The paper finish adds a second typeface and drawn SVG outlines, so the hand is kept to filled-in values and to the shapes of controls; it never sets labels or body text.

## References
`design/refs/` is empty. The references are the existing apps and the original mockups in `docs/specs/` (`todo-design-6.html`, `design-1-editorial.html`, `habit_tracker_ui.html`, `markdown_editor_ui.html`, `personal_finance_ui.html`): borrow the serif display titles, hairline rules and generous whitespace; revise essential labels for readability.

## Principles
1. Content first: chrome is quiet, flat, and uses hairlines rather than boxes and shadows.
2. One suite: same tokens, theme, type and controls in every app; layouts differ only where the content needs it.
3. Readable by everyone: WCAG 2.2 AA contrast, 11 px minimum text, full keyboard use.

## Visual language
- Tone: calm, precise, compact, unhurried; a printed template you write on.
- Typography:
  - IBM Plex Serif (400, 500): app names, view titles, section headings and printed figures (amounts in Stats, money). Figures use lining numerals.
  - Caveat (600, in `--color-accent`, line height 0.9): handwriting, for what a person would fill in by hand on a printed template and nothing else. The overview figure (56 px), streaks on rows (28 px, 25 px on phone) and in the sidebar list (20 px), the typed measure of an amount on Today (23 px), typed amounts, totals, daily counts and percentages in the Week editor (21 px; on phone the percentage is 25 px, and long amounts and counts are Plex), "1 of 3 this week" (20 px), an Acta row's "2 of 4 steps" (25 px), a Folio row's word count (21 px), the day last edited above a note's title (23 px) and its word count (the number 23 px, the word 21 px in muted text), the all-done line (26 px; 25 px in Acta's Today), and each app's tagline in its header and on its hub card (20 px). The hub cards' samples write in only the values their app would (see Hub under Responsive behavior). Labels, habit names, headings and body text never use it. In dark Week cells with the part fill, the typed amount stays in `--color-ink`, because the accent on the part fill is 4.2:1 there.
  - IBM Plex Sans (400, 500, 600): everything else. 14 px for UI and body, 16 px in inputs (no zoom on phones), 13 px for field labels and secondary lines, 12 px for metadata and captions.
  - Fonts are self-hosted woff2 from the tokens package, not loaded from a font service. IBM Plex and Caveat are both under the SIL Open Font License; their notices go in `THIRD_PARTY_NOTICES.md`.
  - Labels are sentence case in Plex Sans 500. No uppercase tracked labels and no mono labels; JetBrains Mono is retired with the Instrument fonts. Times, dates and counts use tabular numerals in Plex Sans instead.
  - Lora: Folio's editor body only.
  - Scale: 11 / 12 / 13 / 14 / 15 / 16 / 17 / 20 / 22 / 26 / 40 px. Nothing below 11 px (11 px only for the small "new" badge tag, week-chip captions and long amounts and counts in Week on phone). Caveat sets smaller than Plex at the same size, so it has its own steps: 20 / 21 / 23 / 25 / 26 / 28 / 56 px, never below 20 px. The one figure outside them is a hub card's day count and what is left, 40 px from 768 px.
  - Instrument Serif, Instrument Sans, JetBrains Mono and Playfair Display are retired.
- Color roles (light paper / warm charcoal). Ratios are the lower of the background and the sidebar surface, in light with the grain at its darkest:
  - Background `--color-bg` #FCFAF6 / #1A1917; sidebar surface `--color-side` #F5F1E9 / #201F1C; raised panel (sheet, dialog) #FFFFFF / #1C1C20, without grain.
  - Grain: light theme only, a faint tiled paper texture (a self-hosted PNG from the tokens package) over the background and the sidebar that darkens them by at most 3 %. Dark has none. Every ratio below already allows for it.
  - Text `--color-ink` #1B1A18 / #EDEAE4 (14.5 / 13.7); muted `--color-mid` #5A564F / #A8A399 (6.1 / 6.6).
  - Decorative lines `--color-faint` #E7E1D6 / #2E2C28; control borders `--color-line-strong` #84807A / #716C63 (3.3 / 3.2).
  - Accent fill, accent text, links and focus `--color-accent`: Cobalt #2C4DAE / #8BA3EE (6.3 / 6.7), with `--color-on-accent` #FFFFFF / #12151E (7.6 / 7.4). Cobalt keeps its name; on paper it is the deeper ink-like blue above.
  - Alternate accents (light / dark): Terracotta #A74D27 / #E58A5F (4.7 / 6.4); Violet #6B46C1 / #A88BF0 (5.4 / 6.0). The same on-accent colours pass on each (5.6 or better). Terracotta's light value is darker than before so it holds 4.5:1 on the grained sidebar.
  - Partial fill `--color-part` #C9D2EE / #33405F: the fine diagonal hatching of a partly done amount. Decorative: the accent outline and the typed amount carry the state.
  - Heatmap, five steps from empty to full (light / dark): #ECE7DD #C2C5D3 #96A2C8 #6278BB #2C4DAE / #272521 #3D414E #545E7D #6F80B5 #8BA3EE. The steps are the empty colour mixed toward the selected accent (22, 45, 72 %); every heatmap has a text alternative.
  - Danger `--color-danger` #B42318 / #F97066 (5.5 / 5.9) for text, outlined danger buttons and the destructive fill; alert tint #FEF3F2 / #2B1614 with edge #F2B8B5 / #7A2E28 (text on tint 6.0 / 6.1). Success #3F6B4C / #6AAF7D is kept until a screen needs it redrawn.
  - Category markers (decorative, beside the category name; light / dark): ochre #876212 / #D9A94A, teal #1F6F6B / #5BBDB5, rose #A63D6B / #E58AB0, olive #5E6B1E / #AEBB5E, slate #4F5D6E / #A3B1C2, umber #5E4330 / #A1816E; neutral = muted. Each is 4.6:1 or better on both paper surfaces in both themes (ochre light and umber dark were adjusted for the paper); the accent preference does not change them.
  - Scrim behind dialogs and sheets: ink at 42 % / black at 60 %.
  - All text pairs are 4.5:1 or better; control borders and focus 3:1 or better (ratios recorded in the tokens file).
- Spacing scale: 4 px base: 2, 4, 8, 12, 16, 24, 32, 48, 64, 96 (`--space-*`).
- Borders, radius, elevation: hairlines in `--color-faint`, drawn as a slightly wavy line (an SVG border image) rather than a ruled one; one uneven radius, `5px 3px 4px 2px / 3px 5px 2px 4px`, for buttons, inputs, chips, checkboxes, cells, dialogs and sheets (`--radius-full` only for category dots); flat by default, `--shadow-overlay` only for popovers, menus, dialogs and sheets, plus the phone create pill, which floats over scrolling content.
- Hand-drawn shapes: control outlines are a sketched box stretched as a 9-slice SVG border image, in `--color-line-strong` for bordered controls, the danger colour for danger-outline buttons and the accent for selected states; filled accent buttons get the accent sketch 3 px outside the fill. The current tab's underline is a sketched 2.4 px accent stroke; meters and week-chip bars are drawn strokes; heatmap squares are slightly uneven and turned up to 3°. Every sketched edge keeps the 3:1 control contrast of the colour it is drawn in. The amount of wobble is the one in the approved boards, carried along long edges (owner decision 2026-12-10) so a wide button does not turn ruled; do not add more.
- Iconography: simple line icons, 1.5 px stroke, `currentColor`, 16 and 20 px; always paired with a text label or an accessible name. The shared parts draw their own (back, close, plus, minus, search, account, chevrons, timer, tick, open-in), in the same hand-drawn line as the outlines; no text glyphs such as × or ↗ stand in for icons. App icons are the one exception to "line": each app has its own 24 px glyph (Essentia a classical column, Folio a ringed notepad, Acta two task rows, Virtus a grid of habit dots, Merces a stack of coins beside a euro coin) drawn by hand with the same pen as the controls: lines bow a little, corners overshoot and circles do not quite close. Strokes are 1.5 px except Acta's tick, 2.1 px like a pressed pen, and small solid marks say "done". They come from `AppIcon` in `@essentia/ui` at 20 px in `--color-accent` (5.0:1 or more on the background and sidebar for every accent and theme), and always sit before the app's name, so they are decorative (`aria-hidden`) and the name stays the accessible name: on hub cards and in each app header. Favicons and home-screen icons are the same glyph in white on the default cobalt tile (6.5:1), its edge cut by hand; the maskable icon, also used on iOS, stays full bleed. Static files cannot follow the chosen accent. Dictum, retired into Folio, wears Folio's.
- Motion: use existing `--duration-fast` 150 ms and `--duration-normal` 250 ms for brief theme and app-entry transitions. Theme palettes switch immediately to preserve contrast; nothing interpolates text and background colors. Record-create/delete transitions are approved for tasks, notes, habits, documents and transactions: animate entering records and the resulting row reflow or empty/Undo feedback, with immediate state updates. Do not delay navigation, focus, feedback or undo; zero nonessential motion under `prefers-reduced-motion`. Finance chart bars ease to new values over `--duration-normal` with `--ease` when the interval changes, never on first draw; labels and the table switch at once, and the bars stay still under `prefers-reduced-motion`. Custom app-management motion and other decorative chart motion need separate decisions.
- Drawn motion: marks change the way a pen makes them, with `--ease-pen` (quick off the mark, slowing to the end) over the same two durations. A tick is drawn in one stroke over `--duration-normal` and rubbed out over `--duration-fast`; a Virtus cell going back to empty draws its cross in two strokes; hatching rises or falls from the share before; a completed task's name is crossed out by a pen line (`--strike-mid`), line after line when it wraps; the line under a chosen view is drawn from the left; meters, Merces's month strip and spending bars run to their new value; a daily streak on a milestone (3, 7, 30 or 100 days) is circled by hand. Ticks come in three hands, always the same one for the same item. Dialogs land with a 0.6 degree tilt that straightens; phone and side sheets only move, and closing is immediate. Strokes play only after a change, never when something first appears (`useInk` in `@essentia/ui`), never loop, and are off under `prefers-reduced-motion`.
- Imagery: none; data visualizations (heatmap, charts) use the accent, heatmap steps, ink and mid tokens.
- Content voice: short, plain, lowercase-friendly labels; no exclamation marks; errors say what happened and what to do.

## Signature element
The filled-in template: a persistent paper sidebar with the day's total and the streaks written in ink, then the filters, that stays put while the tabs swap only the right pane, where hand-drawn boxes are ticked in the same ink. The grain of the old sand palette returns much fainter, on a lighter, cooler sheet.

## Rules
- **Do:** use serif titles, handwritten filled-in values, weight and sentence-case controls to create hierarchy; separate with hairlines; keep one primary action per view using the selected suite accent; use `--color-accent` for accent-coloured text and links; build every app and the hub from the shared parts in `@essentia/ui` (header, buttons, field, chip, checkbox, figures, dialog).
- **Avoid:** per-app colour schemes or new hex values in app CSS; cards and drop shadows on cards outside the hub; shadows outside overlays other than the phone create pill; app-specific buttons, chips or checkboxes; text below 11 px; uppercase tracked or mono labels; radii other than the one uneven radius outside dots and the pill; straight ruled outlines on shared controls; Caveat on labels, names, headings or body text, or below 20 px; more wobble than the approved boards; muted text in `--color-faint`; `--color-faint` as an input border; retired fonts; component-library default looks.

## Components and patterns
| Component | Purpose | Rules and states |
|---|---|---|
| App header | Back arrow to Essentia (named "Back to Essentia", no visible text), serif app name, the handwritten tagline from 1280 px ("Your notes"), then on the right Search and the account button | 68 px from 768 px, 64 px on phone, hairline below. The arrow sits on the header's edge, 8 px before the app icon; arrow, name and tagline together stay within the 280 px sidebar. Theme lives in the account sheet under On this device, not in the header. In the sidebar shell (Virtus) the header also carries the views and the "New …" button: see Sidebar shell under [Responsive behavior](#responsive-behavior). On phone the back link shows only its icon. The hub uses the same header without the back link |
| Buttons | Primary: the one main action. Secondary, text, danger and danger-outline: everything else | 40 px on desktop, 44 px on phone, the uneven radius, 14 px Plex Sans 600 (primary) or 500. Primary: accent fill with `--color-on-accent` text and the accent sketch 3 px outside; secondary: sketched `--color-line-strong` outline; text: no border; danger-outline: danger text and a sketched danger outline (Delete account…); the destructive confirm is a danger fill. One filled accent button per screen. Focus ring, disabled at half opacity |
| Icon button | Search, account, close, period arrows, timer | 36–40 px (44 px on phone), sketched `--color-line-strong` outline for period arrows and the timer, none in the header; line icon, accessible name also shown as tooltip; pressed or expanded state where it toggles |
| Create action | "New note", "New task", "New habit", "New transaction" | An accent button with a plus icon in the header, just before Search, on desktop; on phone list screens the same button floating at the bottom right, with its uneven radius and accent sketch |
| Field with icon | Search, quick add | One 40 px box with a sketched outline (44 px on phone), the uneven radius, with a leading 16 px icon; focus ring on the whole box. Acta's quick add: plus icon, Enter adds, no button |
| Chip | Tags and filters | 30 px, the uneven radius, sketched `--color-line-strong` outline, 13 px Plex Sans 500, `#tag` then its count at 70 % opacity; pressed = ink fill with background text and a sketched ink outline 2 px outside. Active filters show in the sidebar from 1024 px and as the Find button's count below that. A 44 px hit area on phone |
| Checkbox | Done state, and progress for amounts | A 24 px hand-drawn box (four sketched strokes, 1.5 px, overshooting at the corners; the tick 2.4 px): `--color-line-strong` when open, accent when partly or fully done. Partial = fine diagonal hatching in the accent rising from the bottom by the share of the goal (in Acta, of the task's steps); done = a hand-drawn accent tick that overshoots the box, no fill. A 44 px hit area on phone |
| Overview figure | The top of the 280 px sidebar | 13 px muted line ("Today, Sunday 6 December"), 56 px handwritten figure ("3/6"), 13 px muted caption, a drawn 4 px accent meter that repeats the text |
| Stat strip | Stats views | Four figures, serif numbers, two by two on phone |
| Title row | The pane heading | 26 px Plex Serif 500 naming the period or view ("Sunday, 6 December", "30 Nov – 6 Dec 2026"), then on the right a back-to-now button ("This week"; hidden on the current period but keeping its place, so the row's height never changes) and 36 px bordered Earlier / Later arrows; Later is disabled at the current period |
| Text input, select, textarea | Data entry | 40 px (44 px in the account sheet and on phone), sketched `--color-line-strong` outline, the uneven radius, 16 px text, 13 px 500 label above, inline validation in danger colour. Numbers take a decimal comma or point (1.5 or 1,5) |
| Metadata label | Short metadata | 12 px Plex Sans in `--color-mid`, joined with " · " (category · schedule · #tags); numbers tabular. No mono |
| List row | Tasks, transactions, habits, notes | Hairline separators, no cards, at least 48 px; selected = sidebar-surface background with a 2 px inset accent bar; metadata on a 12 px muted second line led by the category dot |
| Dialog / popover | Confirm, forms, timer | Centred, raised panel colour, the uneven radius, `--shadow-overlay`, over the scrim. Header row: 22 px serif title and a 36 px close button, hairline below; 24 px padding; footer on the right: Cancel, then the primary (or the danger fill). On phone a bottom sheet. Focus trapped, Esc closes, focus returns to the opener. One exception: Virtus's amount dialog is a small one (360 px at most) in the middle of the page at every width, above the keyboard on phone, with no header close; its footer has two icon buttons, a cross (Cancel) and a filled tick (Save) |
| Empty state | First use | Serif one-liner, one sentence in muted text, primary action (exceptions, user decisions 2026-10-16: the hub before any app exists has no action; when the view's own add field sits directly above the empty state, that field is the action and no button repeats it, as in Acta; that rule covers the list and its empty state only, so Acta's header "New task" still opens the full editor; in Folio the header "New note", or the pill on phone, is the action and the empty state does not repeat it) |
| Toast / inline error | Feedback | Plain text, status colour, retry action where it applies. An alert inside a dialog or sheet sits on the danger tint with its edge colour, the uneven radius, 14 px text |
| Account sheet | The account panel in every app | See [Account panel](#account-panel) |

## Responsive behavior
- 375px: full-width working views with 16 px gutters, no horizontal page overflow,
  and touch targets at least 44 px (Week's cells may be narrower on phone). Phone means below 768 px: 64 px header (the
  sidebar shell puts its view menu in it), 44 px controls, bottom-sheet dialogs (except Virtus's amount dialog) and the create pill. On
  phones search, categories and tags sit behind one Find button that opens a sheet
  (Clear all, Done). Folio uses one pane at a time with a back control.
- 768px: preserve clear task priority and readable text. Folio can show list/editor;
  exact pane breakpoints for the unified workspace remain TBD.
- 1280px and wider: Acta, Virtus and Merces use available desktop width with
  24–32 px outer gutters and meaningful list/detail or summary regions. Constrain
  reading/editing line lengths rather than forcing a single narrow page column.
- Sidebar shell (direction D): from 1024 px a 280 px sidebar on the sidebar surface
  (24 px padding, 32 px on the outer edge, hairline on its right) beside the pane
  (36 px side padding). The pane has no tab bar and opens with its content. The
  views are 15 px tabs in the header, between the app name and the actions, with a
  sketched accent underline on the current one. The "New …" button sits in the header before Search.
  Tabs swap only the pane; the sidebar, its scroll position and its filters stay.
  Filters apply in every tab and stay set when you switch. Below 1024 px the summary
  sits above the pane and search and filters share one Find icon button (the lens),
  which shows a small accent badge counting the active filters, search included, and
  opens the Find sheet: the search field, the filters as in the sidebar (rows 44 px
  tall), then Sort, all applied as they change; Clear all on the left, Done on the
  right. Focus starts on the filters, not the search field, so the phone keyboard
  stays down. The suite's Search button is hidden there (Ctrl+K/Cmd+K still opens
  it), and the header is compact: the app name is hidden but stays as an accessible
  name. 768–1023 px (confirmed in the rendered review):
  the summary's blocks sit side by side in a band on the sidebar surface, and the
  header keeps the tabs. On phones the band keeps only the figure (Virtus: one
  handwritten line on every view, below); after the app icon
  the header shows a view menu button (the current view's name with the accent
  underline and a chevron, named "Today, Views"). It opens a menu of the views, each
  a 44 px row with a short hint, the current one underlined, and may end with the
  app's New … action after a rule; arrow keys move, Escape closes and returns focus
  to the button. The shared select (Language, and Virtus's
  Sort and Stats range) uses the same drawn tray instead of the browser's list: the
  sketched field with its chevron opens a tray of 44 px options, the current one at
  500 weight with the accent underline, below the field or above it when there is
  more room, kept 16 px inside the window and never clipped by the account sheet.
  Arrows, Home, End and type-ahead move; Enter or Space picks; Escape closes and
  returns focus. Other apps' selects stay native until they move to it.
  "New …" is the create pill. There is no
  active-filter chip: the sidebar shows the filters from 1024 px and the Find badge
  counts them below that (owner decisions 2026-12-11).
- Acta (direction C, picked 2026-12-23: the sidebar shell, with the open task beside
  the list). Tabs: Today, Upcoming, Someday, Done, with
  the tagline "Your tasks". View menu hints: "What is due today", "The week ahead",
  "No day yet", "What you finished", then New task.
  - Sidebar: today's figure, handwritten "1/3" (caption "done today", with the overdue
    count when there is one; meter); Next seven days, seven columns of weekday letter,
    date and a handwritten count of open tasks (blank when none; each day read in full
    to screen readers); Categories with Manage in the head, All tasks first (rows from
    two categories up; pressing the chosen one clears it); Priority, a chip with its count
    for each level in use, highest first; Search. The view tabs carry no counts.
  - Pane (at most 780 px): Today is titled with the date, with "All tasks" or
    "Showing …" (every active filter) beside it; other views show their name. The quick
    add sits under the title from 768 px; a filtered list with no match says "No tasks
    match." with Clear filters.
  - Upcoming: one Monday to Sunday week at a time, its dates as the title. It opens on
    the week holding tomorrow (on a Sunday, the next) and shows only the days after
    today. Earlier week (off on the opening week) and Later week arrows; away from the
    opening week a return button (This week, or Next week on a Sunday) takes a slot that
    is always reserved, so the arrows never move. Under a mid-ink rule, each day is a
    hairline-ruled line: the name in serif over its date in a 124 px column, the rows
    beside it. An empty day has a muted name and "Nothing planned", which opens New task
    on that day; one the filters emptied says "Nothing matches". Tasks after the shown
    week follow under Later, with their dates. "No tasks match." shows only when no
    upcoming task in any week matches.
  - Task panel (from 1280 px; board C): opening a row narrows the list to 440 px and
    shows the task beside it, behind a hairline; with nothing open the list keeps its
    780 px. The open row takes the selected style (sidebar surface, 2 px accent bar).
    Head: the checkbox, the name as a serif heading that gets the sketched outline on
    hover and focus, and Close. Then Due date, Time, Priority and Category as hairline
    rows with a 96 px label column, Steps, and Move to tomorrow beside Delete. There is
    no Save button. Below 1280 px a row opens the edit dialog.
  - Phone: the figure is one handwritten line ("1/3 done today" or "Nothing due
    today") with its meter on every view; only Today and Upcoming show a title, and only
    Today the New task pill; there is no quick add, so New task is the pill or the menu
    item. In Upcoming the dates and arrows share one line (the year and the filter note
    left out, the return button an icon); each day's heading sits above its rows, name
    left and date right, and an empty day is that line alone ("17 Dec, nothing
    planned").
  - Below 1024 px, Find opens a sheet with search, the categories and Manage, and the
    priority chips; its badge counts the active filters.
- Virtus (direction D, approved 2026-12-06). Tabs: Today, Week, Month, Year, Stats.
  - Sidebar: the overview figure (daily habits done today, how many under way),
    Streaks (top three daily streaks as hairline rows), Last 15 weeks (heatmap of
    daily habits, 11 px squares, today outlined), Categories (rows with dot and count;
    the current one bold on a faint fill with a sketched accent outline; All habits
    first) and Tags (chips). Streak counts are handwritten (20 px).
  - Today: title row with the date and the filter summary, then groups To do, Done
    and Not due today (muted), each with a count. A row is: the 24 px checkbox, the
    name over its metadata (the name, or any part of the row that is not a control,
    opens the habit), then for an amount "20 / 30 min" (handwritten; the box is
    its input and opens the amount dialog: the habit's name, one field labelled
    "min today", then the cross and the tick), for a weekly or monthly goal "1 of 3 this
    week" or "2 of 4 this month" (handwritten), a timer button for minute habits (from 768 px in a 40 px column of its own, empty on other rows), and the streak as a 28 px
    handwritten figure with "d", "wk" or "mo" (25 px on phone). When nothing is left to
    do, the To do group gives way to the handwritten line "Everything due today is
    done." The pane's list is at most 780 px.
  - Week: title row with the week's dates, Earlier and Later arrows and This week
    (kept on phone, as is Month's; the other views hide it). On phones the row is one line and drops
    the percentage: the dates on the left (26 px, the year left to screen readers so the longest range fits), then a 44 px drawn return-to-today
    icon labelled This week, then the Earlier and Later arrows. The icon's slot is
    always reserved and the icon only shows away from the current week, so the arrows
    never move (approved 2026-12-14; it replaces an earlier two-row pick that did
    not meet the one-line goal). Then a strip of the last ten weeks
    (chips from 72 px that grow to fill the row, each with a 3 px completion meter;
    the shown one outlined in the accent and scrolled into view). The editor is a table: habit (dot, name, schedule), seven 64 px day
    columns (today's header in the accent), and a 96 px Week total ("3 of 3 this
    week", "142 min / goal 30 a day", "5/7 days done"). Every cell is 48 × 36 px and
    editable in any week, past ones too: yes/no cells toggle; amount cells take a
    typed number in place (decimal comma or point; Tab moves along the week), and
    below 768 px open the amount dialog, its field labelled "min, Monday 15 August". Cell
    states: not done
    (sketched border with a drawn cross, or a muted 0 for an amount, on every due day
    up to today, including each day of a weekly or monthly goal; later days stay
    blank), part of the amount (sketched accent border
    and rising part hatching), done (sketched accent border with a tick and no fill,
    or the number on the part fill), not
    scheduled (dashed faint border, a dash). Typed amounts, totals, daily counts and
    the week's percentage are handwritten. A footer row counts daily habits done per day and for the week. A log on a day the habit is not scheduled keeps the dashed
    border and shows its value. An amount that cannot be read keeps the saved one: the
    cell takes a danger border and the message sits between the strip and the table;
    in the dialog the message sits under the field and the dialog stays open.
    Below 768 px the table always fits the width, with no sideways scroll: a 64 px
    column with the habit's name only (one line, ellipsis), then seven equal day columns
    headed by the weekday letter over the date. Cells are 44 px tall and as wide as their
    column allows, up to 44 px: about 38 px at 375 px and 30 px at 320 px, the one
    exception to the 44 px touch width. Once the cells reach 44 px, the name column takes
    the rest. An amount or daily count of four or more characters ("12.5k", "10/12") is set in 11 px Plex, since
    handwriting would be cut short, and ends in an ellipsis if it still does not fit;
    the dialog shows it in full. The Week total column is
    dropped and the week's percentage (handwritten, 25 px, accent) sits in the title row
    before This week and the arrows.
  - Month: title row with the month, Earlier and Later arrows and This month (on
    phones one line as in Week, with the same return icon labelled This month and the
    month shortened, "Sept 2026"), then a calendar of daily completion in the heatmap steps (up to three
    category dots per day; today's date on a paper chip; the picked day ringed
    outside its cell; later days drawn but not pickable). Picking a day opens its
    editor beside the calendar from 1024 px (calendar up to 36rem, editor up to
    28rem), where Week's cells save to that day (on phones amounts open the dialog,
    as in Week); below 1024 px the editor sits under
    the calendar and a pick scrolls to it. Below, a habit-by-day strip for the month.
    Below 768 px a Calendar / By habit switch (two text buttons, the chosen one over
    the accent underline) sits under the title row and shows the calendar with its
    editor or the strip, one at a time; the calendar drops its category dots there.
  - Year: the calendar year (January to December, arrows for earlier years), first
    one heatmap for all habits (share of due habits done each day), then a thin strip
    per habit with its total and share of due days; amount habits shade by amount. A habit's name opens
    its page.
  - Habit rows in Week, Month's day editor and Year open the habit's page from a
    click outside their cells, as Today's rows do (pointer cursor, the side tint on
    hover); the name stays the keyboard control.
  - Stats: the stat strip, Strength, last 30 days per habit (current and best streak,
    check-ins), and the badge shelf: each badge with its icon, name, what earns it,
    and "Earned 5 Dec 2026" or its progress ("3 of 4 weeks"). Fifteen badges: the
    ten existing ones plus five for the new schedules (Steady weeks: meet a weekly
    target 4 weeks running; Full measure: reach a weekly amount target; Every other
    day: keep an every-few-days habit for a month; Month made: meet a monthly
    target; Perfect week: every habit due, every day of one week). Below 768 px the
    figures are two by two at 28 px, the 12-week heatmap is left to Year, and the
    shelf shows four badges in shelf order (the latest earned, filled up with the
    first locked ones) with "See all" opening the rest in place.
  - Habit detail: a page in place of the tab (no URL), with the header's back
    arrow returning to the tab (no second back button) and the habit's name as its heading; Edit habit opens the form and Delete,
    an outlined danger button beside it, removes the habit and goes back to Today
    with Undo. Below 768 px
    the two sit in a ⋯ menu beside the name, and the page has no summary band, no
    heatmap and no All history button: the history lists in batches with Show older. Four
    figures (current and best streak, Strength, this week), then the trend over 16
    weeks (a weekly average line with the goal dashed for amounts, the weekly share
    of due days done for yes or no), then a 26-week heatmap beside the history from
    1024 px. The history lists due or logged days by month, 60 at a time, as
    editable rows with Week's cells, each with its note; on phones amounts open the
    dialog, as in Week.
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
  - Reminder time on phones: a sketched field reading the time or No reminder, with
    Clear time beside it while set. It opens a sketched panel under itself, inside the
    form: hour and minute in the handwritten `--hand-figure` size in the accent, each
    between two 72 × 44 px sketched chevron buttons. Hours step by one and minutes to
    the next five; holding repeats, and a figure can be typed over for any minute. Wider
    screens keep the browser's picker.
  - Reminders: a notification at the set time only while a Virtus tab is open. No
    push and no server work; the form does not mention it.
  - Phone: header with the view menu (hints: Today "Tick off today", Week "Edit the
    last 7 days", Month "The month as a calendar", Year "A year of squares", Stats
    "Streaks and totals") and the Find icon button; the week editor
    fits all seven days (see Week). The band is one line on the sidebar surface on
    every view, Today included (picked 2026-12-14 from three mockups, owner's pick B;
    it replaces Today's one-line summary under the date, about 44 px in place of
    165 px): the handwritten summary in the accent at `--hand-lg` ("1/5 done today",
    or "Nothing due today"), then the drawn 4 px meter filling the rest of the line,
    10 px above and below, 16 px at the sides. The date label, the caption ("1 under
    way"), Streaks and Last 15 weeks stay off phones, and the habit page drops the
    band. Today: the Done group folded to one 44 px row ("Done · 1",
    chevron) that opens on tap, folded again on each visit; the create pill for New habit on Today only, with
    New habit also last in the view menu on every view.
  - Phone layout, picked 2026-12-13 from the proposal canvas (a pick is a decision;
    the descriptions above change in the build task that delivers it, not before):
    - Today: a one-line summary ("1/5 done today") in place of the band, on Today
      only (since 2026-12-14 the one-line band on every view, above); the Done group folded to one row ("Done · 1") that opens on tap; the
      create pill on Today only, with New habit also in the view menu. An amount
      habit has no one less / one more steppers (all widths): its checkbox is the
      input. The row shows the box, the name over its metadata and the streak; the
      box shows a tick when the goal is met, rising hatching for part of it, and
      tapping it opens the amount dialog (point or comma) pre-filled with the
      current amount: the tick or Enter saves, the cross or Escape cancels; a yes/no habit still toggles.
      The amount and the timer button stay reachable from the row (details in the
      build task).
    - Find: Filter and Search become one "Find" sheet (search field, then the filters
      with Clear all and Done), opened from one header icon.
    - Week (built, described above): one table for all habits. The seven days of the shown week always fit the
      width (no horizontal scroll): the first column holds only the habit's name
      (no dot or schedule, truncated with an ellipsis, full name as the cell's
      accessible name), then seven equal day columns headed by the weekday letter
      over the date, today's in the accent, and the footer row of daily counts. Cells
      are the same drawn cells as the desktop editor (tick, cross, dash, number, part
      hatching), editable in any week. The Week total column is dropped on phone; the
      week's percentage stays in the title row beside Earlier, Later and This week.
      The strip of ten weeks stays. From 768 px the table is the existing editor.
    - Month (built, described above): a Calendar / By habit switch (one at a time); the calendar's category dots
      are dropped, leaving the heatmap shade with its Less / More legend; the picked
      day's editor sits under the calendar.
    - Stats (built, described above): compact figures (two by two), each chart captioned, the badge shelf
      limited to the first few with "See all", and the 12-week heatmap left to Year.
    - Habit page (built, described above): no breadcrumb; the header arrow goes back to the tab; Edit and Delete sit in a ⋯
      menu; no band, heatmap or All history button; the history lists in batches with Show older.
    - Account sheet: unchanged (the Open Virtus on row is already built).
    Overlaps folded in: legends (single scale), breadcrumb, badges and the select
    tray are already built; the picks only reuse them.
- Merces (Desk; the sidebar shell, canvas approved 2026-12-24): one month at a
  time. Tabs Month, Plan, Insights with the tagline "Your money", and on phones the
  view menu with "What came in and went out", "Budgets and recurring items",
  "Totals over time", then New transaction. The 280 px sidebar is in every view:
  the handwritten figure ("Left in {month}" or "Over in {month}" with "of {income}
  in" and a meter of what is left), In and Out as handwritten hairline rows, Coming
  up (the next three recurring items that are not paused, by next date, counted from
  today), then the filters. It follows the month chosen with the arrows on Month and
  Plan, and Insights keeps that month. The filters are Categories ("All categories"
  with the month's count, then each with its dot and what it came to, spending first
  and largest first, income with "+"), Type (Income and Expenses chips with counts;
  pressing the chosen one shows both) and a search field. They combine, apply as they
  change, stay set across views and reset with the account. Manage, beside the
  Categories heading in the sidebar and the Find sheet, opens a "Categories"
  dialog: every category in use over all months, with its dot, what uses it, Rename
  and Remove. A row turns into its own editor, one at a time, which says what will
  move before Cancel and Rename, Merge or "Move and remove"; Esc in the editor leaves it,
  not the dialog. Done closes it, back to Manage or to Find. With budgets or
  recurring items but no transaction, the heading and Manage are all the filters
  show. The title row of every
  view says "All transactions" or "7 of 20 shown · +€180.00 in · €74.10 out" (only
  the directions present); on Insights it counts what the chosen range holds. Plan narrows the
  budget rows by category and search, and the recurring rows by type
  too; the four figures stay for the whole month. Insights has one range in the title
  row (the last 12 weeks, 6 months or 12 months, ending with today; 6 months at first,
  kept across views, reset with the account). It counts whole weeks or months, weeks
  named by their Monday, and drives everything above the badges: four figures (In, Out,
  Net with its share of what came in, and the biggest week or month out), then By
  category (each bar in the category's colour against the largest) beside the in and out
  chart (In pale inside an accent outline, Out solid, so neither needs colour), then the
  table holding the chart's numbers, the badges (four on a phone until See all) and Your
  data. Insights narrows all of these figures by the filters; badges and CSV export use
  everything. A list the
  filters empty says "Nothing matches." with Clear filters. Adding anything, or
  picking a header search result, clears the filters. Below 1024 px the sidebar
  sits above the pane without its filters, which move to the Find sheet behind a
  Find button with a count badge; the header Search gives way to it. Below 768 px it
  is one line, "{amount} left" or "{amount} over", with the meter, in every view. Month
  has the title row (the month, previous and next month arrows as bordered icon
  buttons), a strip of the last ten months, each with what it spent on a meter against the
  dearest of them (the shown one pressed, those before the first transaction
  disabled; on phones it scrolls inside itself), the
  quick add from 768 px (plus icon, Enter adds; phones add from the pill), then the month's transactions by when they
  happened: in the current month Coming later, Today, Yesterday, Earlier this week,
  Last week and Earlier in {month}; in any other month its weeks, headed by their
  dates. Weeks start on Monday, empty groups are left out, and each heading carries
  what its rows add up to ("+€180.00 in · €74.10 out", only the directions
  present). A row is one button at every width: the description over the category's
  dot, name and day (no day under Today and Yesterday), and the amount handwritten
  on the right, spending in ink without a sign, income in the accent with "+". It
  opens Edit transaction; rows have no other buttons.
  Plan is one column of at most 780 px: "{month} plan" with the same arrows, the stat
  strip with a caption under each figure (how many budgets, what was spent without
  one, "everything counted", the categories over), then the Budgets table and recurring
  items. The table gives each budget its category's dot and name, a
  meter, what was spent, the limit in a field and what is left or over, in words and
  in the danger colour once over. Enter or leaving the field saves, Escape restores,
  and emptying it removes the budget with an Undo toast. "Set a budget" opens a small
  dialog for a category without one. Below 768 px a row is one button (name, spent,
  "of" the limit and the meter, with "over" spelled out), which opens that dialog to
  change or remove the limit. A line under the heading says a limit applies to every
  month, past ones too. Recurring rows give the name over the category's dot,
  name, frequency and next date (or "paused", muted), then the handwritten amount,
  Pause or Resume and a ⋯ menu with Delete; the next to post comes first, paused
  ones last. Below 768 px Pause and Resume move into that menu. "Add a recurring
  item" ("Add" on phones) opens a dialog, a bottom sheet on phones: Expense and
  Income tabs, description and amount, category, Repeats, the weekday as seven
  boxes when weekly, the first day and the dates it will post. "New transaction" and
  Edit transaction are one dialog, 440 px at most and a bottom sheet on phones:
  Expense and Income as underlined tabs, a large handwritten amount on a rule, the
  description, chips for the type's categories over the category field and the day,
  a budget hint in the danger colour (which says first how far over an already
  overspent category is), Cancel and "Add transaction" or Save, with Delete on the
  left when editing. Deleting closes it, moves to the next row and offers Undo in a
  bottom toast for 5 s. Below 768 px "New transaction" is the create pill, on Month
  only. Wide finance tables
  scroll inside labeled, keyboard-focusable regions; prose stays at most 65
  characters per line. Signed-out finance retains a readable form width.
- Hub: app cards on the desk, two by two on phones, two columns from 768 px and
  four from 1280 px. Each card shows a small sample of its app, its name and
  handwritten catchphrase, and the whole card opens the app through one link named after it.
  The sample is a printed template filled in by hand: names, labels and text in
  Plex, values in Caveat, boxes from the shared `BoxDrawing`, strikes and rules
  from the tokens. Folio: the day and word count around a note on drawn rules.
  Acta: "2/4 done today" over four tasks, two ticked and struck. Virtus: three
  habits with a week of ticks and crosses and their streaks, the 30 circled.
  Merces: amounts in and out as in its list, spending in `--color-ink` without a
  minus, and "Left" underlined twice. Samples are made up, `aria-hidden` and still; names wrap
  rather than cut short, and phones drop the note's last line.
  Cards sit flat and slightly tilted; on hover or focus they straighten and lift
  with `--shadow-overlay`. The hub uses the shared header: Search and account.
- Folio: Dictum-inspired writing/preview workspace beside the list of notes, with
  a rich-text/markdown mode control. From 1024 px there are two columns (canvas
  boards Main, FilterOpen, Filtered): a 320 px list column on the sidebar surface,
  and the note. The column's head holds search, a Filter button with the number of
  filters on, a removable ink chip for each, and a status line ("24 notes, newest
  first", or "3 of 24 notes, newest first"). This is Folio's exception to the
  shell's rule against active-filter chips (owner, 2026-12-23). The button opens a
  360 px panel beside the list: All notes, each folder with its marker and count,
  Unfiled, New folder, a tag search, tag chips with counts, Clear all and Done.
  One folder and any number of tags; a note must carry all of them. The panel is
  not modal and scrolls inside itself; Escape, Done, Close and a press outside
  close it, and so does focus leaving it. Each named folder has a "⋯" (board
  FolderMenu) with Rename folder and Delete folder, without being picked first:
  rename edits the name in its row, delete asks before moving the notes to
  Unfiled, and the filter changes only if its own folder is deleted. All notes,
  Unfiled and a read-only Folio have none. A note's folder is picked in the line under
  its title.
  Below 1024 px (canvas boards Phone, PhoneFind) the header's Find button, with the
  number of filters on (the search counts), replaces Search and opens the shared
  sheet: search, the panel's folders and tags, Clear all (the search too) and Done.
  The list has a "Recent" title with "All notes", or "Showing Home and #food and
  “soup”" with Clear filters, as in Virtus. From 768 px the list stays beside the
  note. Below 768 px the Pinned heading is a button that folds its notes; it opens
  by default.
  The header's views are Recent and Shared (canvas boards Shared, PhoneMenu): tabs
  from 768 px, lined up with the note's edge from 1024 px, and a view menu with New
  note last below that. Shared is the same list and filters narrowed to notes with a
  link, with "2 notes with a link" as its status line. The open note shows "Anyone
  with the link can read this note." with Copy link and Stop sharing between the bar
  and the page; if copying fails the link appears there, selected. A note leaves the
  list only once the account has stopped its link. Until the account has answered,
  the view says it is checking or couldn't check, never that nothing is shared.
  The note page (canvas boards Main, Markdown, Dark) is one column, 760 px at most,
  with its text at 640 px: the day last edited handwritten ("Sunday 13 December",
  with the year once it is not this one), the title in 26 px Plex Serif, then one
  wrapping line over a drawn rule with the folder (marker and picker), a chip for
  each tag with its own remove button, "Add a tag", "Markdown" for a markdown note
  and the word count. Tags take commas for several at once and are saved on Enter or
  on leaving the field. A read-only note shows the folder and tags as text.
  Above the column, the bar holds the formatting toolbar, then Pin, Share and More
  as icons (Convert, Versions and Delete stay in More). Write and Preview are tabs
  with the drawn underline; from 1280 px a markdown note shows both side by side and
  the tabs go. Pin shows pressed as a filled pin, on an ink fill from 768 px. From
  768 px the bar has no rule; controls are 44 px, 32 px from 1024 px. A column too
  narrow for one row keeps the actions first and the formatting below. Below 768 px
  (board PhoneNote) the bar goes. The note fills the part of the screen in view:
  the header, whose arrow is "Back to Recent" or "Back to Shared", the text
  scrolling, and the formatting toolbar at the bottom edge, above the on-screen
  keyboard, in one row of 44 px buttons that scrolls sideways where they do not
  fit (Preview has none). The day and word count share a line, the date wrapping
  beside the count when long, and "More" sits beside the title holding Pin (a
  ticked item while pinned), Share, Convert, Versions and Delete. A markdown
  note's Write and Preview tabs sit under the folder and tags line. The
  browser's own Back returns to the list too, and Forward reopens the note;
  either way back, focus goes to the note's row.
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
2. **Sync in {app}.** The app's own sync status line with Sync now,
   which waits while a sync runs; a last-synced time is planned. When
   sync fails, an alert on the danger tint: "Couldn't sync with your account. Your
   latest changes haven't reached your account yet. Try again, or sign out anyway and
   lose them.", with Try again; Sign out then becomes Sign out anyway.
3. **On this device.** Theme (Light, Dark, Match system), Language, Accent (Cobalt,
   Terracotta, Violet), with "Applies to every app in this browser." Theme is a
   segmented radio group; Match system follows the operating system. Language is the
   shared drawn select (below). Accent is a group of three equal-width buttons, 40 px (44 px on
   phone), each a 14 px dot in that accent for the current theme beside its name, in a
   sketched `--color-line-strong` outline; the chosen one has an ink outline, 600
   weight and `aria-pressed`. There is no theme toggle in the header.
4. **Sign out**, with what it does: "Sends your latest {app} changes first, then clears
   this device's account data in Folio, Acta, Virtus and Merces. Work made while
   signed out stays; your other devices stay signed in." Folio and Dictum add "Saved note
   versions aren't synced and are removed too." Offline, or when the latest changes
   can't be sent, the section says so and the button becomes Sign out anyway.
5. **Delete account…** last and apart, as a danger-outline button: "Permanently
   deletes your account and everything synced to it in every app." It opens the
   dialog below.

In the hub, which has no sync of its own, section 2 is **Sync**: "One account connects
Folio, Acta, Virtus and Merces. Open an app to check or retry its sync.", with a link
to each app. Its Sign out asks first, in place: an alert that the hub can't check every
app's sync and that signing out discards unsynced changes and device-only versions,
with Sign out and discard and Cancel. Cancel keeps the session and returns focus to
Sign out; the sheet stays open.

Signed out, the panel shows "Not signed in", what the app does without an account
("Virtus keeps your habits on this device only. Sign in to sync them and use them on
your other devices."), Sign in, then On this device. Sign in opens as a sub-view with
Back, like Change password; Merces leaves it out because its page already shows the
sign-in form, and the hub shows no app sentence. Loading and "unavailable in this build" keep their current
wording. Focus starts on the first account action, or on Theme when there is none,
moves to the sub-view's heading and back to Change (or Sign in) on Back, and returns to
the account button on close. Escape closes the sheet and focus stays inside it while
open; Back does nothing while a request is pending.

### Deleting an account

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

The page sits in the hub's column under its header, with the hub's serif heading, the
two sentences in mid ink, the notice as a quiet bordered note (not a danger alert: the
account is gone either way) and Go to Essentia as the one primary button. Deletion is
immediate and final: there is no recovery period.

## Accent preference

Choose Accent in the account panel of the hub or any app; the named buttons work with keyboard and touch.
The choice applies immediately and before rendering each app on reload. Invalid,
missing or removed preferences fall back to Cobalt; a stored Blue reads as Cobalt.
Blocked reads use the default; a failed save keeps the current-page choice and shows
unsaved feedback. Cross-tab changes and storage clearing update the palette. Semantic
status and category colors retain their meaning. Palette switching has no color animation.

## Locale preference

The hub account panel offers a drawn Language select with English (UK) and Português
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
