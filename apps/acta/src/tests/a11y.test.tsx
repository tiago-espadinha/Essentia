import axe from 'axe-core'
import { describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { $, addTask, buttonNamed, click, renderApp, searchField, setupApp, submit, type } from './testing'

setupApp()
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true }

// jsdom has no layout or computed colours, so contrast is checked in the browser
// by the design critique instead.
async function seriousViolations(container: HTMLElement): Promise<string[]> {
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
}

describe('accessibility', () => {
  it('has no serious violations in the empty state', async () => {
    expect(await seriousViolations(renderApp())).toEqual([])
  })

  it('has no serious violations with a list, a done task and categories', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: '1', text: 'Sketch', completed: false, category: 'Design', due: '2000-01-01' },
        { id: '2', text: 'Ship', completed: true, category: 'Work', due: '' },
      ]),
    )
    expect(await seriousViolations(renderApp())).toEqual([])
  })

  it('has no serious violations in the filtered empty state', async () => {
    const container = renderApp()
    addTask('Open')
    type(searchField(), 'nothing')
    expect($('.empty__title').textContent).toBe('No tasks match.')
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations while editing', async () => {
    const container = renderApp()
    addTask('Draft')
    click(buttonNamed('Edit “Draft”'))
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations while editing steps, and on a row showing step progress', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{
        id: '1', text: 'Move house', completed: false, category: 'Home', due: '',
        steps: [{ id: 's1', text: 'Pack', done: true }, { id: 's2', text: 'Book van', done: false }],
      }]),
    )
    const container = renderApp()
    click(buttonNamed(/^Someday/))
    expect($('.task__steps').textContent).toContain('1 of 2 steps done')
    expect(await seriousViolations(container)).toEqual([])
    click(buttonNamed('Edit “Move house”'))
    expect(container.querySelectorAll('form.editor .steps__item')).toHaveLength(2)
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations on a timed row, in the time field and with its error shown', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: '1', text: 'Dentist', completed: false, category: 'Health', due: '2000-01-01', time: '09:30' }]),
    )
    const container = renderApp()
    expect($('.task__due').textContent).toContain('09:30')
    expect(await seriousViolations(container)).toEqual([])
    click(buttonNamed('Edit “Dentist”'))
    const time = $<HTMLInputElement>('form.editor input[type="time"]')
    expect($(`label[for="${time.id}"]`).textContent).toBe('Time')
    Object.defineProperty(time, 'validity', { configurable: true, value: { badInput: true } })
    submit($<HTMLFormElement>('form.editor'))
    expect(time.getAttribute('aria-invalid')).toBe('true')
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations with the undo notice shown', async () => {
    const container = renderApp()
    addTask('Gone')
    click(buttonNamed('Delete “Gone”'))
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations with the category manager open, and labels the add form category field', async () => {
    const container = renderApp()
    addTask('Plan')
    click(buttonNamed('Manage categories'))
    expect(await seriousViolations(container)).toEqual([])
    addTask('Pack')
    const input = $<HTMLInputElement>('#add-category')
    expect(input.labels?.[0]?.textContent).toBe('Category')
  })

  it('has no serious violations in the rename dialog with an error', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: '1', text: 'Ship', completed: false, category: 'Work', due: '' }]))
    const container = renderApp()
    click(buttonNamed('Manage categories'))
    click(buttonNamed('Rename “Work”'))
    submit($<HTMLFormElement>('dialog form'))
    expect($('#category-error').textContent).toBe('That is already its name.')
    expect(await seriousViolations(container)).toEqual([])
  })

  it('has no serious violations with the add error shown', async () => {
    const container = renderApp()
    submit($<HTMLFormElement>('form.add'))
    expect(await seriousViolations(container)).toEqual([])
  })
})
