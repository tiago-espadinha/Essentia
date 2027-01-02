import { useRef } from 'react'
import { t } from '../../locale'

export type SharedState = 'unavailable' | 'signed-out' | 'checking' | 'unchecked' | 'none' | 'none-last-time'

const TEXT: Record<SharedState, { title: string; text?: string }> = {
  unavailable: { title: 'Sharing needs an account.', text: 'This copy of Folio keeps notes on this device only.' },
  'signed-out': { title: 'Sharing needs an account.', text: 'Sign in from Account to share a note with a link.' },
  checking: { title: 'Checking your account…' },
  unchecked: { title: 'Couldn’t check which notes are shared.' },
  none: { title: 'No notes are shared.', text: 'Use Share on a note to make a link.' },
  'none-last-time': { title: 'No notes were shared when last checked.', text: 'Your account can’t be reached now.' },
}

/** Why the Shared view lists nothing. */
export function SharedEmpty({ state, onRetry }: { state: SharedState; onRetry?: () => void }) {
  const { title, text } = TEXT[state]
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <div className="empty" role="status">
      <h3 ref={heading} tabIndex={-1} className="empty__title">{t(title)}</h3>
      {text && <p className="empty__text">{t(text)}</p>}
      {onRetry && <button type="button" className="button-ghost button-ghost--outlined" onClick={() => {
        // The button goes while the account is read again, so focus waits on the heading.
        heading.current?.focus()
        onRetry()
      }}>{t('Try again')}</button>}
    </div>
  )
}
