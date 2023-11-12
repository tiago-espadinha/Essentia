import { FindSheet } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { ActaCategories, type CategoriesProps } from './ActaCategories'

export const FIND_BUTTON_ID = 'find-button'

/** The sidebar's categories and Manage, in the shared sheet below 1024 px. */
export function TaskFindSheet({ manager, onClear, onClose, ...categories }: CategoriesProps & { manager: ReactNode; onClear: () => void; onClose: () => void }) {
  return (
    <FindSheet returnFocusId={FIND_BUTTON_ID} onClear={onClear} onClose={onClose}>
      <section className="find-sheet__group" aria-labelledby="sheet-categories">
        <div className="find-sheet__head">
          <h3 id="sheet-categories" className="find-sheet__title">{t('Categories')}</h3>
          {manager}
        </div>
        <ActaCategories {...categories} autoFocusPressed />
      </section>
    </FindSheet>
  )
}
