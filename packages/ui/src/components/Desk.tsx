import type { ReactNode } from 'react'
import { t } from '../locale'
import { Button } from './Button'
import { Dialog } from './Dialog'
import '../ui.css'

/**
 * The desk shell: from 1024 px a 280 px sticky sidebar beside the pane; below
 * that the sidebar's summary sits above the pane and its filters are hidden
 * (the app offers them behind a Find button instead). The sidebar stays
 * mounted while the pane changes, so its scroll and filters keep.
 */
export function DeskLayout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <div className="ui-desk">
      {sidebar}
      <div className="ui-desk__pane">{children}</div>
    </div>
  )
}

interface DeskSidebarProps {
  /** Names the complementary landmark, e.g. "Overview and filters". */
  label: string
  /** Shown at every width: above the pane below 1024 px. */
  summary: ReactNode
  /** Shown from 1024 px only. */
  filters?: ReactNode
}

export function DeskSidebar({ label, summary, filters }: DeskSidebarProps) {
  return (
    <aside className="ui-desk__side" aria-label={label}>
      <div className="ui-desk__summary">{summary}</div>
      {filters && <div className="ui-desk__filters">{filters}</div>}
    </aside>
  )
}

/**
 * A titled block of the sidebar under a hairline: a 17 px serif name, an optional
 * note on the right. A labelled group, not a region landmark, and not a heading, since the sidebar comes before the page's h1.
 */
export function DeskSection({ id, title, note, action, children }: { id: string; title: string; note?: string; /** A control beside the title, such as Manage. */ action?: ReactNode; children: ReactNode }) {
  return (
    <div className="ui-desk-section" role="group" aria-labelledby={id}>
      <div className="ui-desk-section__head">
        <p id={id} className="ui-desk-section__title">{title}</p>
        {note && <p className="ui-desk-section__note">{note}</p>}
        {action}
      </div>
      {children}
    </div>
  )
}

/**
 * The sidebar's search and filters below 1024 px, opened from the header's Find
 * button (returnFocusId). The app's controls apply as they change; Clear all keeps the
 * sheet open, Done, Esc or the backdrop close it.
 */
export function FindSheet({ returnFocusId, focusDone = false, onClear, onClose, children }: {
  returnFocusId: string
  /** Start on Done: for a sheet with nothing to mark, so a phone does not raise its keyboard for a search field. */
  focusDone?: boolean
  onClear: () => void
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Dialog title={t('Find')} titleId="find-sheet-title" returnFocusId={returnFocusId} onClose={onClose} focusMarked
      footer={
        <>
          <Button variant="text" className="ui-find-sheet__clear" onClick={onClear}>{t('Clear all')}</Button>
          <Button variant="primary" data-autofocus={focusDone ? '' : undefined} onClick={onClose}>{t('Done')}</Button>
        </>
      }
    >
      <div className="ui-find-sheet">{children}</div>
    </Dialog>
  )
}
