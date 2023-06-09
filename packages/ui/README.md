# @essentia/ui

Shared React pieces for every Essentia app: the theme (one `essentia-theme`
choice for the whole suite), the `AppHeader` (back link, name, views, create
action, theme toggle and an account slot) with the phone `CreatePill`, `Button`
and `IconButton`, the icon `Field`, `Chip`, `Checkbox`, `OverviewFigure`,
`StatStrip`, `TitleRow`, the line icons they use, and the modal `Dialog` on the
native `<dialog>` (a bottom sheet on phone). Controls are 40 px from 768 px and
44 px below.

The account panel's `Preferences` group holds `AccentSelect` and `LocaleSelect`. Load the shared external
`accent-init.js` and `locale-init.js` head scripts through each app's public
symlinks before rendering. They apply stored preferences and listen for changes
from other tabs. `useLocale()` subscribes a view without remounting it;
`createTranslator()` uses an app-owned English-template-to-Portuguese catalog,
with named `{value}` interpolation and English fallback. Translate stored error
keys at render time so open feedback follows a language change. Use `formatDate`
and `formatNumber` for presentation, keeping parsers and persisted data separate.

```tsx
import '@essentia/tokens/index.css' // required: tokens and base styles
import { applyStoredTheme, AppHeader } from '@essentia/ui'

applyStoredTheme() // before the first render
```

Each app's `index.html` adds the font preconnects:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
```
