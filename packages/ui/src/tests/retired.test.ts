import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Paths are relative to packages/ui, where Vitest runs.
const roots = ['../tokens', '../ui/src', '../supabase/src', '../../apps', '../../scripts']

function files(root: string, extensions: string[]): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => !path.split(/[\\/]/).some((part) => part === 'node_modules' || part === 'dist' || part === 'public'))
    .filter((path) => extensions.some((extension) => path.endsWith(extension)))
    .map((path) => join(root, path))
}

const css = roots.flatMap((root) => files(root, ['.css']))
const html = roots.flatMap((root) => files(root, ['.html']))

function offending(paths: string[], pattern: RegExp): string[] {
  return paths.flatMap((path) => readFileSync(path, 'utf8').split('\n')
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => pattern.test(line))
    .map(({ line, index }) => `${path}:${index + 1}: ${line.trim()}`))
}

describe('direction D leaves nothing of the old type and palette', () => {
  it('reads the stylesheets of tokens, ui, supabase and every app', () => {
    expect(css.some((path) => path.endsWith('tokens.css'))).toBe(true)
    expect(css.some((path) => path.includes('virtus'))).toBe(true)
    expect(html.length).toBeGreaterThan(5)
  })

  it('names no retired font', () => {
    expect(offending([...css, ...html], /Instrument|JetBrains|Playfair/)).toEqual([])
  })

  it('uses no old colour token name', () => {
    expect(offending(css, /--color-(sand|paper|terracotta|accent-text)\b|--radius-(sm|md|lg)\b|--grain-opacity\b/)).toEqual([])
  })

  it('loads no font from a font service', () => {
    expect(offending([...css, ...html], /fonts\.(googleapis|gstatic)\.com/)).toEqual([])
  })

  it('sets every kbd hint in Plex Sans, not the browser mono', () => {
    const sheets = css.map((path) => readFileSync(path, 'utf8')).join('\n')
    const hints = roots.flatMap((root) => files(root, ['.tsx']))
      .flatMap((path) => [...readFileSync(path, 'utf8').matchAll(/<kbd className="([\w-]+)"/g)].map((match) => match[1]!))
    expect(hints.length).toBeGreaterThan(0)
    expect(hints.filter((name) => !new RegExp(`\\.${name} \\{[^}]*font-family: var\\(--font-sans\\)`).test(sheets))).toEqual([])
  })

  // The build's minifier empties the shorthand 'border-image: none', so the browser drops it.
  it('turns border images off through border-image-source', () => {
    expect(offending(css, /border-image:\s*none/)).toEqual([])
  })

  it('sets no mono or tracked label', () => {
    expect(offending(css, /--font-mono|--tracking-label|letter-spacing:\s*0?\.\d+em/)).toEqual([])
  })

  it('uppercases only the first letter of a sentence', () => {
    const rules = css.flatMap((path) => Array.from(readFileSync(path, 'utf8').matchAll(/([^{}]*)\{([^{}]*)\}/g),
      ([, selector, body]) => ({ path, selector: selector!.trim(), body: body! })))
    const uppercase = rules
      .filter(({ body }) => /text-transform:\s*uppercase/.test(body))
      .filter(({ selector }) => !selector.split(',').every((part) => part.trim().endsWith('::first-letter')))
      .map(({ path, selector }) => `${path}: ${selector}`)
    expect(uppercase).toEqual([])
  })

  it('keeps the code face to code and markdown source', () => {
    const uses = offending(css, /var\(--font-code\)/)
    expect(uses.length).toBeGreaterThan(0)
    for (const use of uses) expect(use).toMatch(/dictum\.css|folio\.css/)
  })
})
