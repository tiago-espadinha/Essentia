// The glyph names come from their own entry, free of the DOM, as vite.config reads this file.
import type { AppGlyphName } from '@essentia/ui/app-glyphs'

// The apps the hub lists, and the dev ports it proxies to under one origin.
// Each app adds itself here when it joins the suite; a retired app stays for
// the proxy, since its page still points people on, but is no longer listed.
export interface SuiteApp {
  name: string
  path: string
  latin: string
  icon: AppGlyphName
  catchphrase?: string
  aliases?: string[]
  port: number
  retired?: true
}

export const suiteApps: SuiteApp[] = [
  {
    name: 'Folio',
    icon: 'folio',
    catchphrase: 'Your Notes',
    path: '/folio/',
    latin: 'a leaf',
    port: 5101,
  },
  {
    name: 'Acta',
    icon: 'acta',
    catchphrase: 'Your Tasks',
    path: '/acta/',
    latin: 'things done',
    port: 5102,
  },
  {
    name: 'Virtus',
    icon: 'virtus',
    catchphrase: 'Your Habits',
    path: '/virtus/',
    latin: 'strength of character',
    port: 5103,
  },
  {
    name: 'Dictum',
    // Its page points to Folio, so it wears Folio's icon.
    icon: 'folio',
    path: '/dictum/',
    latin: 'a thing said',
    port: 5104,
    // Part of Folio now: /dictum/ says so and links there.
    retired: true,
  },
  {
    name: 'Merces',
    icon: 'merces',
    catchphrase: 'Your Money',
    path: '/merces/',
    aliases: ['/aurum/'],
    latin: 'earnings',
    port: 5105,
  },
]
