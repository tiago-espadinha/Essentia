# UX/UI Design Direction

Status: Approved
Tokens file: packages/tokens/tokens.css
Approved by: tiago-espadinha
Revised destination approved: 2026-11-06; explicit TBD choices below remain unresolved.
Implementation status: current tokens and screenshots predate this revision.

## Design thesis
Warm paper, quiet ink: four tools that feel like good stationery. The interface steps back so the content (tasks, notes, habits, writing, money) is what you see.

## Fit
The suite is for daily personal use, so it has to be calm enough to open many times a day, and it is shown to portfolio reviewers, so it has to look deliberate rather than templated. One editorial language across the destination apps makes the suite read as one product, while each app keeps the layout its content needs.

## Choice and alternatives
- Chosen: retain the existing editorial language while revising the hub, readability and wide layouts for Folio, Acta, Virtus and Merces. Dictum folds into Folio; Aurum becomes Merces through separately reviewed compatibility work.
- Alternatives considered: a redesign (`create` mode); per-app accent colours.
- Revised accent direction: terracotta remains the default; offer a curated set of suite-wide palettes after light/dark contrast verification. Approved palettes are Terracotta (default), Blue and Violet; a selector in the hub account panel stores the device-local preference under `essentia-accent`, shared across apps and open tabs on the same origin. Account sync is excluded. Arbitrary color selection is not included.
- Trade-offs: apps are told apart by name, serif title and icon, not colour.

## References
`design/refs/` is empty. The references are the existing apps and the original mockups in `docs/specs/` (`todo-design-6.html`, `design-1-editorial.html`, `habit_tracker_ui.html`, `markdown_editor_ui.html`, `personal_finance_ui.html`): borrow the serif display titles, hairline rules and generous whitespace; revise essential labels for readability.

## Principles
1. Content first: chrome is quiet, flat, and uses hairlines rather than boxes and shadows.
2. One suite: same tokens, theme, type and controls in every app; layouts differ only where the content needs it.
3. Readable by everyone: WCAG 2.2 AA contrast, 11 px minimum text, full keyboard use.

## Visual language
- Tone: calm, editorial, warm, unhurried.
- Typography:
  - Instrument Serif: display and headings (app titles, section titles, large numbers).
  - Instrument Sans: UI and body text (`--text-sm` 14 px for UI, `--text-md` 16 px for reading).
  - JetBrains Mono: short technical metadata only; existing 11 px metadata tokens are not the default for interactive labels. Essential controls use Instrument Sans, sentence case and at least 14 px; avoid light-weight, widely tracked uppercase controls. Any font-family replacement remains TBD.
  - Lora: Folio's editor body only.
  - Scale: 11 / 12 / 14 / 16 / 18 / 22 / 28 / 36 / 48 px. Nothing below 11 px.
  - Playfair Display is retired.
- Color roles (light / dark):
  - Background `--color-sand` #F2EDE6 / #1A1816; surface `--color-paper` #EDE8E0 / #222019.
  - Text `--color-ink` #2A2520 / #E8E3DC; muted `--color-mid` #6F665D / #9A9087.
  - Decorative lines `--color-faint` #DDD8D0 / #2F2C28; control borders `--color-line-strong` #8A8076 / #7A7168.
  - Default primary action and accent fill `--color-terracotta` #B8572A / #D4764A, with `--color-on-accent` #FFFFFF / #1A1816.
  - Accent text and links `--color-accent-text` #A24B23 / #D4764A.
  - Alternate accent roles (light fill / light text and focus / dark fill, text and focus): Blue #34689B / #285A89 / #7AADE0; Violet #76549E / #68458F / #B99ADB. The legacy `--color-terracotta` token follows the selected palette.
  - Status: success #3F6B4C / #6AAF7D; danger #B23F3F / #E06060.
  - Category markers (decorative, beside the category name; light / dark): ochre #8A6412 / #D9A94A, teal #1F6F6B / #5BBDB5, rose #A63D6B / #E58AB0, olive #5E6B1E / #AEBB5E, slate #4F5D6E / #A3B1C2, umber #5E4330 / #9C7A66; neutral = muted. Each is 3:1 or better on sand and paper; the accent preference does not change them.
  - All text pairs are 4.5:1 or better; control borders 3:1 or better (ratios in the tokens file).
- Spacing scale: 4 px base: 2, 4, 8, 12, 16, 24, 32, 48, 64, 96 (`--space-*`).
- Borders, radius, elevation: 1 px hairlines in `--color-faint`; radius 6 / 10 / 14 / full (checkboxes use 4); flat by default, `--shadow-overlay` only for popovers, menus and dialogs, plus one exception: the phone create pill, which floats over scrolling content.
- Iconography: simple line icons, 1.5 px stroke, `currentColor`, 16 and 20 px; always paired with a text label or an accessible name. The shared parts draw their own (back, close, plus, search, chevrons, tick, open-in); no text glyphs such as × or ↗ stand in for icons. App icons are the one exception to "line": each app has its own 24 px glyph (Essentia a classical column, Folio a ringed notepad, Acta two task rows, Virtus a grid of habit dots, Merces a stack of coins beside a euro coin) drawn with the same strokes, plus small solid marks where a filled shape says "done". They come from `AppIcon` in `@essentia/ui` at 20 px in `--color-accent-text` (4.8:1 or more on sand and paper for every accent and theme), and always sit before the app's name, so they are decorative (`aria-hidden`) and the name stays the accessible name: on hub cards and in each app header. Favicons and home-screen icons are the same glyph in white on the default terracotta tile (4.7:1); static files cannot follow the chosen accent. Dictum, retired into Folio, wears Folio's.
- Motion: use existing `--duration-fast` 150 ms and `--duration-normal` 250 ms for brief theme and app-entry transitions. Theme palettes switch immediately to preserve contrast; the theme icon and paper grain provide continuity rather than interpolating text and background colors. Record-create/delete transitions are approved for tasks, notes, habits, documents and transactions: animate entering records and the resulting row reflow or empty/Undo feedback, with immediate state updates. Do not delay navigation, focus, feedback or undo; zero nonessential motion under `prefers-reduced-motion`. Finance chart bars ease to new values over `--duration-normal` with `--ease` when the interval changes, never on first draw; labels and the table switch at once, and the bars stay still under `prefers-reduced-motion`. Custom app-management motion and other decorative chart motion need separate decisions.
- Imagery: none; data visualizations (heatmap, charts) use the accent, ink and mid tokens.
- Content voice: short, plain, lowercase-friendly labels; no exclamation marks; errors say what happened and what to do.

## Signature element
A faint paper grain over every app (`body::before`, SVG noise at `--grain-opacity` 0.04, `pointer-events: none`), off in dark mode. It makes the suite feel like paper without costing legibility.

## Rules
- **Do:** use serif titles, readable sentence-case controls and restrained technical metadata to create hierarchy; separate with hairlines and whitespace; keep one primary action per view using the selected suite accent; use `--color-accent-text` for accent-coloured text; build every app and the hub from the shared parts in `@essentia/ui` (header, buttons, field, chip, checkbox, figures, dialog).
- **Avoid:** per-app colour schemes or new hex values in app CSS; cards and drop shadows on cards outside the hub; shadows outside overlays other than the phone create pill; app-specific buttons, chips or checkboxes; text below 11 px; muted text in `--color-faint`; `--color-faint` as an input border; Playfair Display; component-library default looks.

## Components and patterns
| Component | Purpose | Rules and states |
|---|---|---|
| App header | Back link, serif app name, the app's views, then on the right one "New …" button, the theme toggle (moon in light mode, sun in dark, pressed = dark) and the account button | Same parts in the same order in every app; 64 px from 768 px, 60 px on phone. Views are header tabs with a 2 px accent underline from 1024 px; below that they become a full-width tab row under the header, never wrapping inside it. On phone the back link shows only its icon and the "New …" button gives way to the create pill. The hub uses the same header with Search, theme and account, and no back link; Folio keeps its note Search (Ctrl+K) before the theme toggle |
| Buttons | Primary: the one main action. Secondary, text and danger-text: everything else | 40 px on desktop, 44 px on phone, radius-sm, 14 px Sans medium. Primary: selected accent fill with `--color-on-accent` text; secondary: 1 px `--color-line-strong` border; text: no border, paper tint on hover; danger: danger-coloured text. One filled accent button per screen. Focus ring, disabled at half opacity |
| Icon button | Theme, account, close, period arrows | 40 px (44 px on phone), line icon, accessible name also shown as tooltip; pressed or expanded state where it toggles |
| Create action | "New note", "New task", "New habit", "New transaction" | The header's primary button on desktop; on phone list screens a bottom-right accent pill with a plus icon and the label |
| Field with icon | Search, quick add | One bordered 40 px box (44 px on phone) with a leading 16 px icon; focus ring on the whole box. Acta's quick add: plus icon, Enter adds, no button |
| Chip | Filters (Folio tags, categories) | 32 px, full radius, 14 px Sans; pressed = ink fill with sand text; a 44 px hit area on phone |
| Checkbox | Done state | 18 px in rows, 16 px inline, 20 px on phone, radius 4; done = accent fill with a `--color-on-accent` tick, everywhere; a 44 px hit area on phone |
| Overview figure | The top of Acta, Virtus and Aurum's 320 px sidebar | Mono 11 px label, 48 px serif number (40 px on phone), muted caption, 6 px accent meter that repeats the text |
| Stat strip | Wide analytic views (Virtus Stats, Aurum Plan) that drop the sidebar | Four figures, 40 px serif numbers, two by two on phone |
| Title row | The page heading | 36 px serif title naming the view, with its period control (month arrows, range) on the right |
| Text input, select, textarea | Data entry | `--color-line-strong` border, radius-sm, label above, inline validation in danger colour |
| Metadata label | Short technical metadata | Mono may be used at 11 px minimum; interactive labels use sentence-case Sans at 14 px minimum; `--color-mid` with verified contrast |
| List row | Tasks, transactions, habits, notes | Hairline separators, no cards; hover tint `--color-paper`; selected = paper background with a 3 px inset accent bar; metadata on a 13 px muted second line, times and dates on the right in 12 px mono |
| Dialog / popover | Confirm, share, forms | Centred 96 px from the top, `--color-paper`, radius-lg, `--shadow-overlay`, 28 px padding, 28 px serif title, icon close button; footer with the danger action on the left and Cancel plus the primary on the right. On phone a bottom sheet with a grip. Focus trapped, Esc closes, focus returns to the opener |
| Empty state | First use | Serif one-liner, one sentence in muted text, primary action (exceptions, user decisions 2026-10-16: the hub before any app exists has no action; when the view's own add field sits directly above the empty state, that field is the action and no button repeats it, as in Acta; that rule covers the list and its empty state only, so Acta's header "New task" still opens the full editor; in Folio the header "New note", or the pill on phone, is the action and the empty state does not repeat it) |
| Toast / inline error | Feedback | Plain text, status colour, retry action where it applies |

## Responsive behavior
- 375px: full-width working views with 16 px gutters, no horizontal page overflow,
  and touch targets at least 44 px. Phone means below 768 px: 60 px header, 44 px controls,
  bottom-sheet dialogs and the create pill. Header views sit in a tab row under the
  header below 1024 px. Folio uses one pane at a time with a back control.
- 768px: preserve clear task priority and readable text. Folio can show list/editor;
  exact pane breakpoints for the unified workspace remain TBD.
- 1280px and wider: Acta, Virtus and Merces use available desktop width with
  24–32 px outer gutters and meaningful list/detail or summary regions. Constrain
  reading/editing line lengths rather than forcing a single narrow page column.
- Acta (Desk): from 1024 px a 320 px sidebar (overview figure, the Today,
  Upcoming, Someday and Done lists, then categories) beside a workspace of at most
  720 px, with a 48 px gap, hairline divider and 32 px outer gutters. Below 1024 px
  the lists become a full-width tab row under the header, the figure sits above the
  quick add and categories wrap as pills after the list; below 768 px the title row
  is hidden (the tab row names the view) and "New task" is the create pill.
- Virtus (Desk): Today has a 320 px overview column (overview figure, then
  Longest streak, This week and Last week as hairline rows, then the last 7 days as
  bars with today in the accent) beside a list of at most 720 px, with a 48 px gap,
  hairline divider and 32 px outer gutters; Week and Stats drop the column and use
  the full width, Stats with a range select in its title row, the stat strip and two
  columns of sections from 768 px. Habit rows lead with the category dot and end in
  a 40 px round check, or one less / today's figure / one more for an amount. Below
  1024 px the column sits above the list (figure beside the rows from 768 px); below
  768 px only the figure stays, the title row is hidden and "New habit" is the
  create pill. Controls are 44 px on phone.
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

The theme-toggle SVG target is confirmed: show a moon in light mode and a sun in
dark mode, offering the other theme. Keep the stable Dark theme accessible name
and pressed state (pressed means dark); decorative SVGs use currentColor and
are hidden from assistive technology. The owner accepted the existing typography;
no typography changes are required for this correction.

Item create/delete means records inside each app (owner clarification): tasks, notes,
habits, documents and transactions. Brief motion is approved; it must preserve
existing storage, sync, deletion, Undo and focus behavior. Custom app creation or
hub-entry management is excluded. Virtus labels its habit settings "Repeats" and "Log as";
its view tabs are Today, Week and Stats, with no separate Streaks view (streak counts stay on rows, in each habit's
Stats dialog and in Stats). Category markers are an 8 px dot before the category name in habit rows and
filter chips, and the Stats bar fill; the text carries the meaning, the dot is hidden from assistive technology and keeps
an outline in forced colors. Six marker tokens (`--color-category-1` to `-6`: ochre, teal, rose, olive, slate, umber) are
assigned automatically, and the default category is a neutral ring. Acta uses the same markers before the category name in its
sidebar rows, category pills and task meta; there a colour can also be chosen per category in Manage (Auto or one of the six
named tokens, never for General), stored with the category's tasks and synced; Auto keeps the automatic hue. They remain distinct from success/danger and every accent. New palettes
require verified text (4.5:1), control and focus (3:1) contrast in both themes.

## Account panel

The hub header is the shared app header: the wordmark, then Search, the theme toggle
and the account button. Apps place the same panel in their header's account slot.
The account button is an icon button present in every account state; it opens a
modal Account panel. The panel shows the account state (loading, unavailable in
this build, signed out with Sign in, or the signed-in account with its password
and sign-out actions; in an app also its sync state with Try again), then a Preferences group with Language and Accent and the
note that these choices stay on this device. Focus starts on the first account
action, or on Language when there is none, and returns to the account button on
close. Sign in and Change password open their own dialogs from the panel.

## Accent preference

Choose Accent in the account panel of the hub or any app; native named options work with keyboard and touch.
The choice applies immediately and before rendering each app on reload. Invalid,
missing or removed preferences fall back to Terracotta. Blocked reads use the
default; a failed save keeps the current-page choice and shows unsaved feedback.
Cross-tab changes and storage clearing update the palette. Semantic status and
category colors retain their meaning. Palette switching has no color animation.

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
