import { Button, Chip, CloseIcon, Field, formatNumber, SearchIcon } from '@essentia/ui'
import { useEffect, useRef, useState } from 'react'
import { t } from '../../locale'
import { FolderNav, type FolderNavProps } from './FolderNav'

interface ListFiltersProps extends FolderNavProps {
  query: string
  tags: string[]
  /** Notes per tag. */
  tagCounts: Map<string, number>
  activeTags: string[]
  /** How many notes pass the search and filters. */
  shown: number
  toneOf: (folder: string) => number
  onQueryChange: (query: string) => void
  onToggleTag: (tag: string) => void
  /** Resets the folder and tags; the search stays. */
  onClearAll: () => void
}

/** What a click may land on that takes focus itself. */
const FOCUSABLE = 'button, a[href], input, textarea, select, label, [contenteditable="true"], [tabindex]'

/**
 * From 1024 px, the head of the list column: search, the Filter button and its
 * panel, a chip for each filter on, and how many notes that leaves. The panel is
 * not modal: tabbing or clicking away closes it, and the filters stay.
 */
export function ListFilters({ query, tags, tagCounts, activeTags, shown, onQueryChange, onToggleTag, onClearAll, ...folderNav }: ListFiltersProps) {
  const { activeFolder, total, onFolderChange } = folderNav
  const [open, setOpen] = useState(false)
  const [tagQuery, setTagQuery] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLUListElement>(null)
  // The place of the chip just removed, so focus can move to its neighbour.
  const removed = useRef<number | null>(null)

  const chips = [
    ...(activeFolder === null ? [] : [{ key: 'folder', name: activeFolder || t('Unfiled'), remove: () => onFolderChange(null) }]),
    ...activeTags.map((tag) => ({ key: `#${tag}`, name: `#${tag}`, remove: () => onToggleTag(tag) })),
  ]
  const needle = tagQuery.trim().replace(/^#+/, '').toLowerCase()
  const found = tags.filter((tag) => tag.includes(needle))

  useEffect(() => {
    if (removed.current === null) return
    const buttons = chipsRef.current?.querySelectorAll('button')
    const target = buttons?.[Math.min(removed.current, buttons.length - 1)]
    removed.current = null
    ;(target ?? buttonRef.current)?.focus()
  })

  function close() {
    setOpen(false)
    buttonRef.current!.focus()
  }

  useEffect(() => {
    if (!open) return
    panelRef.current!.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
    // A dialog opened over the panel, such as a folder's deletion, is not "away" from it.
    const away = (target: EventTarget | null): target is Element =>
      target instanceof Element && !panelRef.current!.contains(target) && !buttonRef.current!.contains(target) && !target.closest('dialog')
    function onPointer(event: MouseEvent) {
      if (!away(event.target)) return
      setOpen(false)
      // Focus goes back to Filter; a click on another control then moves it there.
      buttonRef.current!.focus()
      if (!event.target.closest(FOCUSABLE)) event.preventDefault()
    }
    function onFocus(event: FocusEvent) {
      if (away(event.target)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || (event.target as Element).closest?.('dialog')) return
      event.preventDefault()
      setOpen(false)
      buttonRef.current!.focus()
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const count = formatNumber(total)
  const filtered = query.trim() !== '' || chips.length > 0

  return (
    <div className="list-filters">
      <div className="list-filters__row" role="search">
        <label htmlFor="search" className="visually-hidden">{t('Search notes')}</label>
        <Field
          id="search"
          icon={<SearchIcon />}
          type="search"
          placeholder={t('Search notes')}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        <button
          ref={buttonRef}
          type="button"
          className="button-ghost button-ghost--outlined filter-button"
          aria-label={chips.length > 0 ? t('Filter, {count} active', { count: formatNumber(chips.length) }) : t('Filter')}
          title={t('Filter')}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? 'filter-panel' : undefined}
          onClick={() => {
            // Through close, since Safari does not focus a button on click.
            if (open) return close()
            setTagQuery('')
            setOpen(true)
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2.5 4h11M4.5 8h7M6.5 12h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {chips.length > 0 && <span className="ui-filter-count" aria-hidden="true">{formatNumber(chips.length)}</span>}
        </button>
      </div>

      {open && (
        <div ref={panelRef} id="filter-panel" className="filter-panel" role="dialog" aria-labelledby="filter-title">
          <div className="filter-panel__head">
            <h2 id="filter-title" className="filter-panel__title">{t('Filter')}</h2>
            <button type="button" className="button-ghost filter-panel__close" aria-label={t('Close')} title={t('Close')} onClick={close}>
              <CloseIcon />
            </button>
          </div>
          <div className="filter-panel__body">
            <FolderNav {...folderNav} />
            {tags.length > 0 && (
              <section aria-labelledby="tags-title" className="library__section">
                <h2 id="tags-title" className="label">{t('Tags')}</h2>
                <label htmlFor="tag-search" className="visually-hidden">{t('Find a tag')}</label>
                <input
                  id="tag-search"
                  type="search"
                  className="field-input filter-panel__search"
                  autoComplete="off"
                  placeholder={t('Find a tag…')}
                  value={tagQuery}
                  onChange={(event) => setTagQuery(event.target.value)}
                  onKeyDown={(event) => {
                    // The first Escape empties the field; the next closes the panel.
                    if (event.key !== 'Escape' || event.nativeEvent.isComposing || tagQuery === '') return
                    event.preventDefault()
                    setTagQuery('')
                  }}
                />
                {found.length === 0 && <p className="filter-panel__none" role="status">{t('No tag matches.')}</p>}
                <ul className="chip-list">
                  {found.map((tag) => (
                    <li key={tag}>
                      <Chip
                        pressed={activeTags.includes(tag)}
                        aria-label={t(tagCounts.get(tag) === 1 ? '{name}, {count} note' : '{name}, {count} notes', { name: `#${tag}`, count: formatNumber(tagCounts.get(tag) ?? 0) })}
                        title={`#${tag}`}
                        onClick={() => onToggleTag(tag)}
                      >
                        <span className="chip-name">#{tag}</span>
                        <span className="chip-count">{formatNumber(tagCounts.get(tag) ?? 0)}</span>
                      </Chip>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <div className="filter-panel__foot">
            <Button variant="text" onClick={onClearAll}>{t('Clear all')}</Button>
            <Button variant="primary" onClick={close}>{t('Done')}</Button>
          </div>
        </div>
      )}

      {chips.length > 0 && (
        <ul className="chip-list list-filters__chips" ref={chipsRef}>
          {chips.map((chip, index) => (
            <li key={chip.key}>
              <Chip
                applied
                aria-label={t('Remove filter {name}', { name: chip.name })}
                title={chip.name}
                onClick={() => {
                  removed.current = index
                  chip.remove()
                }}
              >
                <span className="chip-name">{chip.name}</span>
                <CloseIcon />
              </Chip>
            </li>
          ))}
        </ul>
      )}

      <p className="list-filters__status" role="status">
        {total === 0
          ? ''
          : filtered
            ? t(total === 1 ? '{shown} of {count} note, newest first' : '{shown} of {count} notes, newest first', { shown: formatNumber(shown), count })
            : t(total === 1 ? '{count} note, newest first' : '{count} notes, newest first', { count })}
      </p>
    </div>
  )
}
