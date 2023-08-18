import type { ReactNode } from 'react'
import { ChevronDownIcon } from './icons'
import '../ui.css'

/** Wraps a native select and draws the shared chevron where the browser's arrow was. */
export function SelectBox({ children }: { children: ReactNode }) {
  return <span className="ui-select">{children}<ChevronDownIcon /></span>
}
