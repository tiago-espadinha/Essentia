import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { appIcons, faviconSvg, maskableSvg, TILE } from './app-icons.mjs'

const publicFile = (app, file) => new URL(`../apps/${app}/public/${file}`, import.meta.url)

// Width and height from the PNG's IHDR chunk.
function pngSize(file) {
  const bytes = readFileSync(file)
  assert.equal(bytes.subarray(1, 4).toString('latin1'), 'PNG')
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
}

test('every app has a glyph, and Dictum wears Folio\'s', () => {
  assert.deepEqual(Object.keys(appIcons).sort(), ['acta', 'aurum', 'dictum', 'folio', 'hub', 'virtus'])
  assert.equal(appIcons.dictum, appIcons.folio)
})

for (const [app, name] of Object.entries(appIcons)) {
  test(`${app}'s favicon is its ${name} glyph on the cobalt tile, not a letter`, () => {
    const favicon = readFileSync(publicFile(app, 'favicon.svg'), 'utf8')
    assert.equal(favicon, faviconSvg(name), 'run node scripts/app-icons.mjs')
    assert.doesNotMatch(favicon, /<text|<mask/)
  })

  test(`${app}'s home-screen icons are 192, 512 and maskable 512 PNGs`, () => {
    assert.deepEqual(pngSize(publicFile(app, 'icon-192.png')), [192, 192])
    assert.deepEqual(pngSize(publicFile(app, 'icon-512.png')), [512, 512])
    assert.deepEqual(pngSize(publicFile(app, 'icon-maskable-512.png')), [512, 512])
  })
}

test('a heavier stroke reaches the static files as an SVG attribute', () => {
  assert.match(faviconSvg('acta'), / stroke-width="2\.1"/)
  assert.doesNotMatch(faviconSvg('acta'), /strokeWidth/)
})

test('the tile is the default light accent from the tokens', () => {
  const tokens = readFileSync(new URL('../packages/tokens/tokens.css', import.meta.url), 'utf8')
  assert.equal(tokens.match(/^  --color-accent: (#[0-9A-F]{6});/m)?.[1], TILE)
})

test('the maskable glyph box sits inside the central 80% safe circle', () => {
  const [, x, y, size] = maskableSvg('folio').match(/<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/).map(Number)
  const farthest = Math.hypot(Math.max(16 - x, x + size - 16), Math.max(16 - y, y + size - 16))
  assert.ok(farthest <= 32 * 0.4, `${farthest} > ${32 * 0.4}`)
})
