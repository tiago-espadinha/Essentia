import { describe, expect, it } from 'vitest'
import { $, click, renderApp, setupApp } from './testing'

setupApp()

describe('the Shared view without account settings', () => {
  it('explains that sharing needs an account', () => {
    renderApp()
    click([...document.querySelectorAll<HTMLButtonElement>('.ui-view-tab')].find((button) => button.textContent === 'Shared')!)
    expect($('.list-pane .empty').textContent).toContain('Sharing needs an account.')
  })
})
