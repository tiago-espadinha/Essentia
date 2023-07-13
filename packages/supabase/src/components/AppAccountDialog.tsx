import { Dialog, useLocale } from '@essentia/ui'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useRef, useState, type ReactNode } from 'react'
import { signOut } from '../data/auth'
import { t } from '../locale'
import { BUTTON_ID, type AppSync } from './account'

interface Props {
  email: string
  client: SupabaseClient
  sync: AppSync
  onClose: () => void
  onPassword: () => void
  /** Shown above the sign-out actions. */
  children?: ReactNode
}

/** An app's account: its sync, and a sign-out that sends the latest changes first. */
export function AppAccountDialog({ email, client, sync, onClose, onPassword, children }: Props) {
  useLocale()
  const [unsynced, setUnsynced] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const busy = useRef(false)

  // Signing out clears this device, so the latest changes go up first. Offline they can't, so it says so at once.
  async function leave() {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setFailure(null)
    try {
      if (!unsynced && !(navigator.onLine && (await sync.onSync()))) {
        setUnsynced(true)
        return
      }
      const error = await signOut(client)
      if (error) setFailure(error)
    } catch {
      setFailure('Something went wrong. Try again.')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <Dialog title={t('Account')} titleId="account-title" returnFocusId={BUTTON_ID} onClose={pending ? undefined : onClose}>
      <div className="account__body">
        <p className="account__email">{t('Signed in as ')}<strong>{email}</strong>.</p>
        <div className="account__sync" role="status">
          <span>{sync.text[sync.state]}</span>
          {sync.state === 'failed' && (
            <button type="button" className="account__retry" onClick={() => void sync.onSync()}>{t('Try again')}</button>
          )}
        </div>
        <button type="button" className="account__close" disabled={pending} data-autofocus onClick={onPassword}>{t('Change password')}</button>
        <p className="account__note">{sync.signOut}</p>
        {children}
        {unsynced && (
          <p className="account__error" role="alert">
            {t('Your latest changes haven’t reached your account yet. Try again, or sign out anyway and lose them.')}
          </p>
        )}
        {failure && <p className="account__error" role="alert">{t(failure)}</p>}
        <div className="account__actions">
          <button type="button" className="account__close" disabled={pending} onClick={onClose}>{t('Close')}</button>
          <button type="button" className="account__sign-out" aria-disabled={pending} onClick={() => void leave()}>
            {pending ? t('Signing out…') : unsynced ? t('Sign out anyway') : t('Sign out')}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
