import { useEffect, useRef, useState } from 'react'
import { t } from '../../locale'

interface SharedBannerProps {
  /** The note's share link. */
  url: string
  /** Stops sharing through the account; rejects when it could not. */
  onStop: () => Promise<void>
  /** The account stopped the link; `showing` is false once another note or view has taken over. */
  onStopped: (showing: boolean) => void
}

/** Above a shared note in the Shared view: who can read it, its link and how to stop. */
export function SharedBanner({ url, onStop, onStopped }: SharedBannerProps) {
  const [pending, setPending] = useState(false)
  // Read out by screen readers: how the last action went.
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)
  // The link, shown to be copied by hand once the clipboard has refused it.
  const [byHand, setByHand] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Focusing selects the link, so the shortcut in the message copies it at once.
  useEffect(() => {
    if (byHand) field.current?.focus()
  }, [byHand])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage({ text: 'Link copied.', failed: false })
    } catch {
      setByHand(true)
      field.current?.focus()
      setMessage({ text: 'Couldn’t copy. The link is selected: press Ctrl+C, or ⌘C on a Mac.', failed: true })
    }
  }

  async function stop() {
    if (pending) return
    setPending(true)
    setMessage(null)
    try {
      await onStop()
    } catch {
      setMessage({ text: 'Couldn’t reach your account. Try again.', failed: true })
      setPending(false)
      return
    }
    onStopped(mounted.current)
  }

  return (
    <div className="shared-banner">
      <p className="shared-banner__text">{t('Anyone with the link can read this note.')}</p>
      <div className="shared-banner__actions">
        <button type="button" className="button-ghost button-ghost--outlined" onClick={() => void copy()}>{t('Copy link')}</button>
        <button type="button" className="button-ghost button-ghost--outlined shared-banner__stop" aria-disabled={pending} onClick={() => void stop()}>
          {t(pending ? 'Stopping…' : 'Stop sharing')}
        </button>
      </div>
      {byHand && (
        <input ref={field} className="field-input shared-banner__link" aria-label={t('Share link')} readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
      )}
      <p className="shared-banner__status" role="status" data-failed={message?.failed || undefined}>
        {message && t(message.text)}
      </p>
    </div>
  )
}
