import { t } from '../../locale'
import { PRIORITIES, PRIORITY_LABELS, type Priority } from '../../domain/tasks'

interface PrioritySwitchProps {
  /** Names the radio group, unique per form. */
  name: string
  value: Priority
  onChange: (value: Priority) => void
}

/** The four levels side by side, one chosen. */
export function PrioritySwitch({ name, value, onChange }: PrioritySwitchProps) {
  return (
    <fieldset className="choices">
      <legend className="label">{t('Priority')}</legend>
      <div className="ui-segmented">
        {PRIORITIES.map((level) => (
          <label key={level} className="ui-segmented__option">
            <input type="radio" name={name} value={level} checked={value === level} onChange={() => onChange(level)} />
            {t(PRIORITY_LABELS[level])}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
