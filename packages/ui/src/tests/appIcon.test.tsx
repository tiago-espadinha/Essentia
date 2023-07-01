import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppIcon } from '../components/AppIcon'
import { appGlyphs, type AppGlyphName } from '../domain/appGlyphs'

const names = Object.keys(appGlyphs) as AppGlyphName[]

function svg(markup: string) {
  const host = document.createElement('div')
  host.innerHTML = markup
  return host.querySelector('svg')!
}

describe('AppIcon', () => {
  it('has a glyph for the hub and each listed app', () => {
    expect(names).toEqual(['essentia', 'folio', 'acta', 'virtus', 'merces'])
  })

  it.each(names)('draws %s as a decorative line icon at the requested size', (name) => {
    const icon = svg(renderToStaticMarkup(<AppIcon name={name} size={32} />))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('focusable')).toBe('false')
    expect(icon.getAttribute('width')).toBe('32')
    expect(icon.getAttribute('height')).toBe('32')
    expect(icon.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(icon.getAttribute('stroke')).toBe('currentColor')
    expect(icon.getAttribute('stroke-width')).toBe('1.5')
    expect(icon.children.length).toBe(appGlyphs[name].length)
  })

  it('is 20 px by default', () => {
    expect(svg(renderToStaticMarkup(<AppIcon name="acta" />)).getAttribute('width')).toBe('20')
  })

  it('fills only in currentColor, so it follows the colour around it', () => {
    const fills = names.flatMap((name) => appGlyphs[name].map(([, attrs]) => 'fill' in attrs ? attrs.fill : undefined))
    expect(new Set(fills.filter(Boolean))).toEqual(new Set(['currentColor']))
  })

  it('draws the Merces stack trimmed under the coin, with no mask to leave a seam', () => {
    const markup = renderToStaticMarkup(<AppIcon name="merces" />)
    expect(markup).not.toMatch(/<mask|mask=|<clipPath/)
  })
})
