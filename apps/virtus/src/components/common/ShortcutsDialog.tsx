import { Checkbox, Dialog } from '@essentia/ui'
import { useEffect, useId, useState } from 'react'
import { saveShortcutsOn } from '../../data/shortcuts'
import { SHORTCUT_GROUPS } from '../../domain/keys'
import { t } from '../../locale'

interface ShortcutsDialogProps {
  on: boolean
  onChange: (on: boolean) => void
  /** Had focus when the dialog opened, and gets it back; it may have no id. */
  opener: HTMLElement | null
  onClose: () => void
}

/** Every single-key shortcut, and the switch that turns them off on this device. */
export function ShortcutsDialog({ on, onChange, opener, onClose }: ShortcutsDialogProps) {
  const id = useId()
  const [unsaved, setUnsaved] = useState(false)
  useEffect(() => () => opener?.focus(), [opener])

  return (
    <Dialog title={t('Keyboard shortcuts')} titleId={`${id}title`} returnFocusId="" onClose={onClose}>
      <div className="field-check">
        <Checkbox inline role="switch" id={`${id}switch`} checked={on} aria-describedby={`${id}error`}
          onChange={(event) => {
            onChange(event.target.checked)
            setUnsaved(!saveShortcutsOn(event.target.checked))
          }} />
        <label htmlFor={`${id}switch`}>{t('Single-key shortcuts')}</label>
      </div>
      <p id={`${id}error`} role="status" className="field-error">
        {unsaved ? t('Your browser could not save this choice.') : ''}
      </p>
      {SHORTCUT_GROUPS.map((group) => (
        <section key={group.title} className="shortcuts" aria-label={t(group.title)}>
          <h3 className="shortcuts__title">{t(group.title)}</h3>
          <dl className="shortcuts__list">
            {group.shortcuts.map((shortcut) => (
              <div key={shortcut.id} className="shortcuts__row">
                <dt>{t(shortcut.description)}</dt>
                <dd><kbd className="shortcuts__key">{shortcut.label}</kbd></dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Dialog>
  )
}
