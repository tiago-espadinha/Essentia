import { useId, useRef, type ReactNode } from 'react'
import type { AppGlyphName } from '../domain/appGlyphs'
import { useInk } from '../hooks/useInk'
import { AppIcon } from './AppIcon'
import { HubLink } from './HubLink'
import { PlusIcon } from './icons'
import { ViewMenu } from './ViewMenu'
import '../ui.css'

export interface HeaderViews {
  /** Names the navigation landmark, e.g. "Views". */
  label: string
  /** hint: a short line beside the name in the phone view menu; title and aria-keyshortcuts: the tab's tooltip and key. */
  items: { id: string; label: string; hint?: string; title?: string; 'aria-keyshortcuts'?: string }[]
  current: string
  onSelect: (id: string) => void
  /** The phone view menu button's id, so a dialog opened from the menu can give focus back to it. */
  menuId?: string
  /** The view menu's last item, after a rule (the app's New …); the tabs leave it out. */
  action?: { label: string; onSelect: () => void }
}

interface AppHeaderProps {
  name: string
  /** The app's own icon, drawn before the name. */
  icon?: AppGlyphName
  /** The app's voice, handwritten in the accent before the name from 1280 px; hidden below that. */
  tagline?: string
  /** The hub is home, so it has no back link. */
  backLink?: boolean
  /** While the app shows a page opened from one of its views, the back arrow returns there instead of to the hub. */
  back?: { label: string; onClick: () => void }
  /** Header tabs from 1024 px; a full-width tab row under the bar below that. */
  views?: HeaderViews
  /**
   * Desk-shell apps: the views are header tabs from 768 px, lined up with the pane
   * from 1024 px, and a view menu after the icon below 768 px. Below 1024 px the
   * name is visually hidden and Search is hidden, so the app passes its own Find
   * button in `actions`.
   */
  viewMenu?: boolean
  /** The one "New …" button; hidden on phone, where the create pill takes over. */
  create?: ReactNode
  /** Other controls before the theme toggle, shown at every width (the hub's Search). */
  actions?: ReactNode
  account?: ReactNode
}

/**
 * Desk header, the same in every app: back link, serif name, views, then on the
 * right the create button, other actions, theme and account, in that order.
 */
export function AppHeader({ name, icon, tagline, backLink = true, back, views, viewMenu = false, create, actions, account }: AppHeaderProps) {
  return (
    <header
      className={[
        "ui-app-header",
        !backLink && "ui-app-header--home",
        views && (viewMenu ? "ui-app-header--menu" : "ui-app-header--views"),
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="ui-app-header__start">
        {backLink && <HubLink back={back} />}
        <span className="ui-app-header__name">
          {icon && <AppIcon name={icon} />}
          <span className="ui-app-header__title">{name}</span>
          {tagline && <span className="ui-app-header__tagline">{tagline}</span>}
        </span>
      </div>
      {views && <ViewTabs {...views} />}
      {views && viewMenu && <ViewMenu {...views} />}
      <div className="ui-app-header__actions">
        {create && <div className="ui-app-header__create">{create}</div>}
        {actions}
        {account}
      </div>
    </header>
  )
}

function ViewTabs({ label, items, current, onSelect }: HeaderViews) {
  return (
    <nav className="ui-app-header__views" aria-label={label}>
      {items.map(item => (
        <ViewTab key={item.id} item={item} current={item.id === current} onSelect={onSelect} />
      ))}
    </nav>
  )
}

function ViewTab({ item, current, onSelect }: { item: HeaderViews['items'][number]; current: boolean; onSelect: (id: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useInk(ref, useId(), current ? 1 : 0)
  return (
    <button ref={ref} type="button" className="ui-view-tab" aria-current={current ? 'true' : undefined}
      title={item.title} aria-keyshortcuts={item['aria-keyshortcuts']}
      onClick={() => onSelect(item.id)}>
      {item.label}
    </button>
  )
}

/** Phone only (below 768 px): the list screen's create action, bottom right; the one shadow outside overlays. */
export function CreatePill({ label, onClick, id }: { label: string; onClick: () => void; /** Lets a dialog it opens give focus back. */ id?: string }) {
  return (
    <button id={id} type="button" className="ui-button ui-button--primary ui-create-pill" onClick={onClick}>
      <PlusIcon />
      {label}
    </button>
  )
}
