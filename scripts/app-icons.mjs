// Each app's favicon and home-screen tiles: its glyph in white on the default
// cobalt. Static files cannot follow the chosen accent, so they keep the
// suite's own colour. `node scripts/app-icons.mjs` rewrites the favicons. The
// PNGs in each app's public/ are one-off exports of iconSvg (192, 512) and
// maskableSvg (512) from a headless Chromium screenshot; re-export them when a
// glyph or the tile changes. scripts/app-icons.test.mjs checks the favicons against this
// file, but the PNGs only for their size.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { appGlyphs } from '../packages/ui/src/domain/appGlyphs.ts'

export const TILE = '#2C4DAE' // the light --color-accent (Cobalt); white on it is 6.5:1
export const GLYPH = '#FFFFFF' // --color-on-accent in light mode

// The app folder and the glyph it wears. Dictum points people to Folio, so it wears Folio's.
export const appIcons = { hub: 'essentia', folio: 'folio', acta: 'acta', virtus: 'virtus', aurum: 'merces', dictum: 'folio' }

// The home-screen and favicon tile, its edge cut by hand on a 32 px box.
const TILE_EDGE = 'M3 .7C11 .2 22 .9 29.6 .5C31.2 .6 31.7 1.6 31.5 3.2C31.9 12 31.2 21 31.6 29.4C31.5 31 30.6 31.6 29 31.4C20 31.9 11 31.2 2.7 31.6C1.2 31.5 .5 30.6 .6 29C.2 20 .9 11 .5 2.8C.6 1.4 1.4 .7 3 .7Z'

const attrs = (values) =>
  Object.entries(values).map(([key, value]) => ` ${key === 'strokeWidth' ? 'stroke-width' : key}="${value}"`).join('')
const glyph = (name, at, size, stroke) =>
  `<svg x="${at}" y="${at}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${GLYPH}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">` +
  appGlyphs[name].map(([tag, values]) => `<${tag}${attrs(values).replaceAll('currentColor', GLYPH)}/>`).join('') +
  '</svg>'
const tile = (body, background) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${background}${body}</svg>\n`
const handCut = `<path d="${TILE_EDGE}" fill="${TILE}"/>`
const fullBleed = `<rect width="32" height="32" fill="${TILE}"/>`

/** The browser tab: a larger glyph and a heavier stroke, so it holds at 16 px. */
export const faviconSvg = (name) => tile(glyph(name, 5, 22, 2), handCut)
/** Home screen (icon-192, icon-512). Transparent past the cut edge, which iOS would paint black. */
export const iconSvg = (name) => tile(glyph(name, 7, 18, 1.5), handCut)
/** Maskable and apple-touch-icon (icon-maskable-512): full bleed, the glyph well inside the central 80% safe zone. */
export const maskableSvg = (name) => tile(glyph(name, 8.5, 15, 1.5), fullBleed)

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [app, name] of Object.entries(appIcons)) {
    writeFileSync(new URL(`../apps/${app}/public/favicon.svg`, import.meta.url), faviconSvg(name))
  }
}
