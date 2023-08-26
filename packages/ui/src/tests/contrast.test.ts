import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

const css = readFileSync('../tokens/tokens.css', 'utf8')

/** The declarations of the first rule whose selector line is exactly `selector {`, at any indent. */
function block(selector: string): Record<string, string> {
  const lines = css.split('\n')
  const start = lines.findIndex((line) => line.trim() === `${selector} {`)
  if (start < 0) throw new Error(`No rule ${selector}`)
  const rest = lines.slice(start).join('\n')
  const body = rest.slice(rest.indexOf('{') + 1, rest.indexOf('}'))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))
}

type Rgb = [number, number, number]
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The grain tile's pixels: an 8-bit RGBA PNG, unfiltered by hand. */
function readGrain(): { rgb: Rgb; alpha: number }[] {
  const png = readFileSync('../tokens/grain.png')
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  if (png[24] !== 8 || png[25] !== 6) throw new Error('grain.png must be 8-bit RGBA')
  const chunks: Buffer[] = []
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at)
    if (png.toString('ascii', at + 4, at + 8) === 'IDAT') chunks.push(png.subarray(at + 8, at + 8 + length))
    at += length + 12
  }
  const raw = inflateSync(Buffer.concat(chunks))
  const stride = width * 4
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x]
      const a = x >= 4 ? out[y * stride + x - 4] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0
      const p = a + b - c
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c
      const predictor = [0, a, b, (a + b) >> 1, paeth][filter]
      out[y * stride + x] = (value + predictor) & 0xff
    }
  }
  const pixels = []
  for (let i = 0; i < out.length; i += 4) pixels.push({ rgb: [out[i], out[i + 1], out[i + 2]] as Rgb, alpha: out[i + 3] / 255 })
  return pixels
}

const grain = readGrain()
const grainPixels = () => grain

/** The darkest a surface gets under the grain: every pixel composited over it, keep the lowest luminance. */
function darkestUnderGrain(surface: Rgb): Rgb {
  let darkest = surface
  for (const { rgb: grain, alpha } of grainPixels()) {
    const mixed = surface.map((v, i) => Math.round(v * (1 - alpha) + grain[i] * alpha)) as Rgb
    if (luminance(mixed) < luminance(darkest)) darkest = mixed
  }
  return darkest
}

const ACCENTS = ['cobalt', 'terracotta', 'violet'] as const
const lightBase = block(':root')
const darkBase = block(':root[data-theme="dark"]')

function palette(theme: 'light' | 'dark', accent: (typeof ACCENTS)[number]): Record<string, string> {
  const base = theme === 'light' ? lightBase : { ...lightBase, ...darkBase }
  if (accent === 'cobalt') return base
  const override = theme === 'light' ? block(`:root[data-accent="${accent}"]`) : block(`:root[data-theme="dark"][data-accent="${accent}"]`)
  return { ...base, ...override }
}

const hex = (tokens: Record<string, string>, name: string): Rgb => {
  const value = tokens[name]
  expect(value, name).toMatch(/^#[0-9A-F]{6}$/)
  return toRgb(value)
}

describe('token contrast', () => {
  it('keeps the grain faint: no pixel above 13/255 opacity', () => {
    expect(Math.max(...grainPixels().map((p) => p.alpha))).toBeLessThanOrEqual(13 / 255)
  })

  it('declares the system dark theme exactly like the chosen dark theme', () => {
    expect(block(':root:not([data-theme="light"])')).toEqual(darkBase)
    for (const accent of ['terracotta', 'violet']) {
      expect(block(`:root[data-accent="${accent}"]:not([data-theme="light"])`)).toEqual(block(`:root[data-theme="dark"][data-accent="${accent}"]`))
    }
  })

  it('keeps each accent picker swatch equal to the accent it picks, in both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const accent of ACCENTS) {
        for (const chosen of ACCENTS) {
          expect(palette(theme, chosen)[`--color-swatch-${accent}`]).toBe(palette(theme, accent)['--color-accent'])
        }
      }
    }
  })

  for (const theme of ['light', 'dark'] as const) {
    for (const accent of ACCENTS) {
      describe(`${theme}, ${accent}`, () => {
        const t = palette(theme, accent)
        const surfaces = [hex(t, '--color-bg'), hex(t, '--color-side')]
        // Light paper carries the grain: check against its darkest point too.
        if (theme === 'light') surfaces.push(...surfaces.map(darkestUnderGrain))

        it('sets text, accent and danger at 4.5:1 on the background and sidebar', () => {
          for (const surface of surfaces) {
            for (const name of ['--color-ink', '--color-mid', '--color-accent', '--color-danger']) {
              expect(contrast(hex(t, name), surface), name).toBeGreaterThanOrEqual(4.5)
            }
          }
        })

        it('sets category markers at 4.5:1 on both surfaces', () => {
          for (const surface of surfaces) {
            for (let n = 1; n <= 6; n++) expect(contrast(hex(t, `--color-category-${n}`), surface)).toBeGreaterThanOrEqual(4.5)
          }
        })

        it('draws control borders and the focus ring at 3:1', () => {
          expect(t['--color-focus']).toBe('var(--color-accent)')
          for (const surface of surfaces) {
            expect(contrast(hex(t, '--color-line-strong'), surface)).toBeGreaterThanOrEqual(3)
            expect(contrast(hex(t, '--color-accent'), surface)).toBeGreaterThanOrEqual(3)
          }
        })

        it('sets on-accent text at 4.5:1 on the accent fill', () => {
          expect(contrast(hex(t, '--color-on-accent'), hex(t, '--color-accent'))).toBeGreaterThanOrEqual(4.5)
        })

        it('keeps text readable on raised panels and the danger tint', () => {
          const raised = hex(t, '--color-raised')
          for (const name of ['--color-ink', '--color-mid', '--color-accent', '--color-danger']) {
            expect(contrast(hex(t, name), raised), name).toBeGreaterThanOrEqual(4.5)
          }
          expect(contrast(hex(t, '--color-line-strong'), raised)).toBeGreaterThanOrEqual(3)
          expect(contrast(hex(t, '--color-danger'), hex(t, '--color-danger-tint'))).toBeGreaterThanOrEqual(4.5)
          expect(contrast(hex(t, '--color-ink'), hex(t, '--color-danger-tint'))).toBeGreaterThanOrEqual(4.5)
        })
      })
    }
  }
})
