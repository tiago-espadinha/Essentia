import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { CategoryList } from '../components/CategoryList'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

it('writes a count or a text on the right, and reads its label in the text’s place', () => {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  act(() => root.render(<CategoryList selected={null} onChange={() => {}} rows={[
    { name: null, label: 'All categories', count: 1234 },
    { name: 'salary', label: 'salary', count: '+€2,100.00', countLabel: 'income €2,100.00' },
  ]} />))
  // What a screen reader is given: everything not hidden from it.
  const spoken = [...container.querySelectorAll('button')].map((row) => {
    const copy = row.cloneNode(true) as HTMLElement
    copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove())
    return copy.textContent
  })
  expect(spoken).toEqual(['All categories, 1,234', 'salary, income €2,100.00'])
  expect([...container.querySelectorAll('.category-list__count')].map((cell) => cell.textContent)).toEqual(['1,234', '+€2,100.00'])
  act(() => root.unmount())
  container.remove()
})
