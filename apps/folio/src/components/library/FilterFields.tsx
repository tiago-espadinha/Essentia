import { Chip, formatNumber } from '@essentia/ui'
import { useState } from 'react'
import { t } from '../../locale'
import { FolderNav, type FolderNavProps } from './FolderNav'

export interface FilterFieldsProps extends FolderNavProps {
  tags: string[]
  /** Notes per tag. */
  tagCounts: Map<string, number>
  activeTags: string[]
  toneOf: (folder: string) => number
  onToggleTag: (tag: string) => void
}

/** The folders and tags to filter by, in the panel from 1024 px and in the Find sheet below. */
export function FilterFields({ tags, tagCounts, activeTags, onToggleTag, ...folderNav }: FilterFieldsProps & {
  heading: string
  autoFocusPressed?: boolean
}) {
  const [tagQuery, setTagQuery] = useState('')
  const needle = tagQuery.trim().replace(/^#+/, '').toLowerCase()
  const found = tags.filter((tag) => tag.includes(needle))

  return (
    <>
      <FolderNav {...folderNav} />
      {tags.length > 0 && (
        <section aria-labelledby="tags-title" className="library__section">
          <h2 id="tags-title" className="label">{t('Tags')}</h2>
          <label htmlFor="tag-search" className="visually-hidden">{t('Find a tag')}</label>
          <input
            id="tag-search"
            type="search"
            className="field-input tag-search"
            autoComplete="off"
            placeholder={t('Find a tag…')}
            value={tagQuery}
            onChange={(event) => setTagQuery(event.target.value)}
            onKeyDown={(event) => {
              // The first Escape empties the field; the next closes the panel or sheet.
              if (event.key !== 'Escape' || event.nativeEvent.isComposing || tagQuery === '') return
              event.preventDefault()
              setTagQuery('')
            }}
          />
          {found.length === 0 && <p className="tag-search__none" role="status">{t('No tag matches.')}</p>}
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
    </>
  )
}
