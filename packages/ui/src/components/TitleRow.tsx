import type { ReactNode } from 'react'
import '../ui.css'

/** The page's h1, naming the current view, with its period control on the right. */
export function TitleRow({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="ui-title-row">
      <h1 className="ui-title-row__title">{title}</h1>
      {children && <div className="ui-title-row__controls">{children}</div>}
    </div>
  )
}
