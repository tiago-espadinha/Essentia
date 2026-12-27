import { Chip, Field, SearchIcon } from '@essentia/ui'
import { t } from '../../locale'
import { FolderNav, type FolderNavProps } from './FolderNav'

interface LibraryProps extends FolderNavProps {
  query: string
  tags: string[]
  activeTag: string | null
  /** Shown below 1024 px, where the Library folds into the Filter bar. */
  open: boolean
  onQueryChange: (query: string) => void
  onTagChange: (tag: string | null) => void
}

/** Search, the folders with their actions, and the tag filter. */
export function Library({ query, tags, activeTag, open, onQueryChange, onTagChange, ...folderNav }: LibraryProps) {
  return (
    <section id="library" className="pane library-pane" aria-label={t("Library")} data-open={open || undefined}>
      <div className="pane__head" role="search">
        <label htmlFor="search" className="visually-hidden">{t("Search notes")}</label>
        <Field
          id="search"
          icon={<SearchIcon />}
          type="search"
          placeholder={t("Search notes")}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </div>

      <div className="pane__body library">
        <FolderNav {...folderNav} />

        {tags.length > 0 && (
          <nav aria-labelledby="tags-title" className="library__section">
            <h2 id="tags-title" className="label">{t("Tags")}</h2>
            <ul className="chip-list">
              <li>
                <Chip pressed={activeTag === null} onClick={() => onTagChange(null)}>{t("Any tag")}</Chip>
              </li>
              {tags.map((tag) => (
                <li key={tag}>
                  <Chip pressed={activeTag === tag} onClick={() => onTagChange(activeTag === tag ? null : tag)}>#{tag}</Chip>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </section>
  )
}

