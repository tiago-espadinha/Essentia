import { CloseIcon, isSearchFocus, PlusIcon } from '@essentia/ui'
import { useEffect, useRef, useState } from 'react'
import { parseTags } from '../../domain/notes'
import { t } from '../../locale'

interface TagsFieldProps {
  tags: string[]
  readOnly: boolean
  onChange: (tags: string[]) => void
  /** Saves what was still being typed when the note's page goes away. */
  onLeave: (tags: string[]) => void
}

/**
 * The note's tags as chips, each with its own remove button, and a field to add
 * more. What is typed is saved on Enter or on leaving the field, never per key.
 */
export function TagsField({ tags, readOnly, onChange, onLeave }: TagsFieldProps) {
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const list = useRef<HTMLUListElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  // Where focus goes after the next render: a tag's remove button by position, or past the last to Add.
  const focusAt = useRef<number | null>(null)

  // The field's text and the latest props, for when the page goes with the field still open.
  const draft = useRef('')
  const latest = useRef({ tags, onLeave })
  useEffect(() => {
    latest.current = { tags, onLeave }
  })
  useEffect(() => () => {
    const { tags, onLeave } = latest.current
    const added = parseTags(draft.current).filter((tag) => !tags.includes(tag))
    if (added.length > 0) onLeave([...tags, ...added])
  }, [])

  useEffect(() => {
    const position = focusAt.current
    if (position === null) return
    focusAt.current = null
    const next = list.current?.querySelectorAll('button')[position]
    ;(next ?? addButton.current)?.focus()
  })

  /** Adds what the field holds and empties it; false when it held nothing. */
  function commit(field: HTMLInputElement): boolean {
    const typed = parseTags(field.value)
    field.value = draft.current = ''
    const added = typed.filter((tag) => !tags.includes(tag))
    if (added.length > 0) {
      onChange([...tags, ...added])
      setNotice(t('Added {tags}.', { tags: added.map((tag) => `#${tag}`).join(', ') }))
    }
    return typed.length > 0
  }

  function close() {
    focusAt.current = tags.length
    setAdding(false)
  }

  function remove(position: number) {
    setNotice(t('Removed {tags}.', { tags: `#${tags[position]}` }))
    focusAt.current = position
    onChange(tags.filter((_, index) => index !== position))
  }

  return (
    <div className="note-tags">
      {tags.length > 0 && (
        <ul className="note-tags__list" ref={list} aria-label={t('Tags')}>
          {tags.map((tag, position) => (
            <li key={tag} className="note-tags__tag">
              <span className="note-tags__name" title={`#${tag}`}>#{tag}</span>
              {!readOnly && (
                <button
                  type="button"
                  className="note-tags__remove"
                  aria-label={t('Remove tag {tag}', { tag })}
                  title={t('Remove tag {tag}', { tag })}
                  onClick={() => remove(position)}
                >
                  <CloseIcon />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (adding ? (
        <input
          className="tags-field__input"
          aria-label={t('Add a tag')}
          title={t('Add a tag')}
          placeholder={t('Add a tag')}
          autoFocus
          onChange={(event) => (draft.current = event.target.value)}
          onBlur={(event) => {
            // The search and another window take focus and give it back, so the field waits.
            if (isSearchFocus(event.relatedTarget) || document.activeElement === event.currentTarget) return
            commit(event.currentTarget)
            setAdding(false)
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter') {
              event.preventDefault()
              if (!commit(event.currentTarget)) close()
            } else if (event.key === 'Escape') {
              event.preventDefault()
              // Emptied first, so leaving the field saves nothing.
              event.currentTarget.value = draft.current = ''
              close()
            }
          }}
        />
      ) : (
        <button type="button" ref={addButton} className="note-tags__add" title={t('Add a tag')} onClick={() => setAdding(true)}>
          <PlusIcon />
          {t('Add a tag')}
        </button>
      ))}
      <span className="visually-hidden" role="status">{notice}</span>
    </div>
  )
}
