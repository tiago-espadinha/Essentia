import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { $, blur, buttonNamed, click, newNote, renderApp, setupApp, type, writeBody, noteAction, openFind } from './testing'

setupApp()
// jsdom has no dialog closing.
HTMLDialogElement.prototype.close = function () { this.open = false }

// jsdom has no layout or computed colours, so contrast is checked in the browser
// by the design critique instead.
async function seriousViolations(container: HTMLElement): Promise<string[]> {
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
}

describe('accessibility', () => {
  it('has no serious violations in the empty library', async () => {
    expect(await seriousViolations(renderApp())).toEqual([])
  })

  it('has no serious violations with formatted notes open in the editor', async () => {
    const container = renderApp()
    newNote('Sourdough')
    writeBody('<h2>Starter</h2><p>Feed it <strong>daily</strong>.</p><ul><li>Flour</li></ul>')
    newNote('Plan')
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations when nothing matches the search', async () => {
    const container = renderApp()
    newNote('Sourdough')
    openFind()
    type($<HTMLInputElement>('#sheet-search'), 'zzz')
    click(buttonNamed('Done'))
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations with the Find sheet open on a tag', async () => {
    const container = renderApp()
    newNote('Sourdough')
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'baking')
    blur(tags)
    openFind()
    click(buttonNamed(/^#baking,/))
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations with the filter panel open and a chip on', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width >= 1024px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    renderApp()
    newNote('Sourdough')
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'baking')
    blur(tags)
    click($('.filter-button'))
    click($('.filter-panel .ui-chip'))
    expect(await seriousViolations(document.body)).toEqual([])
  })

  it('has no serious violations with a refused folder name and a chosen folder', async () => {
    const container = renderApp()
    openFind()
    newNote('Sourdough')
    click(buttonNamed('New folder'))
    type($<HTMLInputElement>('.folder-form input'), 'Baking')
    click(buttonNamed('Add'))
    noteAction('Rename folder', 'Baking: rename or delete')
    type($<HTMLInputElement>('.folder-form input'), ' ')
    click(buttonNamed('Rename'))
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations while a folder deletion is confirmed', async () => {
    renderApp()
    openFind()
    click(buttonNamed('New folder'))
    type($<HTMLInputElement>('.folder-form input'), 'Baking')
    click(buttonNamed('Add'))
    noteAction('Delete folder', 'Baking: rename or delete')
    expect(await seriousViolations(document.body)).toEqual([])
  })

  it('has no serious violations with the undo notice shown', async () => {
    const container = renderApp()
    newNote('Sourdough')
    newNote('Plan')
    noteAction('Delete')
    expect($('.undo').textContent).toBe('Deleted “Plan”.Undo')
    expect(await seriousViolations(container)).toEqual([])
  })
})
