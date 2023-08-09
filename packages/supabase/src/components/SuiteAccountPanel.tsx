import { Button, Dialog, Preferences, formatDate, useLocale } from '@essentia/ui'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { signOut } from '../data/auth'
import { readLastSynced, subscribeLastSynced, writeLastSynced } from '../data/lastSynced'
import type { Auth } from '../hooks/useAuth'
import { t } from '../locale'
import '../account.css'
import { BUTTON_ID, type AppSync } from './account'
import { AuthForm } from './AuthForm'
import { DeleteAccountDialog } from './DeleteAccountDialog'
import { PasswordForm } from './PasswordForm'

type View = 'panel' | 'sign-in' | 'password'

const TITLE_ID = 'account-title'
const CHANGE_ID = 'account-change'
const SIGN_IN_ID = 'account-sign-in'
const SIGN_OUT_ID = 'account-sign-out'
const DELETE_ID = 'account-delete'

interface Props {
  auth: Auth
  client: SupabaseClient | null
  /** Above the sign-in fields. */
  intro: string
  /** Signed out: what the app does without an account. */
  signedOut?: string
  /** An app's sync: signed in, the panel shows it and syncs before signing out. The hub has none. */
  sync?: AppSync
  /** False when the page itself shows the sign-in form, so the panel doesn't open a second one. */
  signIn?: boolean
}

interface Open {
  view: View
  identity: string
  /** The password was just changed in this sheet. */
  changed: boolean
}

/**
 * The suite's one account button, there in every session state. It opens one sheet: the account,
 * this app's sync, this device's preferences and signing out, with Change password and Sign in as
 * sub-views that lead back to it.
 */
export function SuiteAccountPanel({ auth, client, intro, signedOut, sync, signIn = true }: Props) {
  useLocale()
  const identity = auth.status === 'signed-in' ? auth.userId : auth.status
  const [open, setOpen] = useState<Open | null>(null)
  const [pending, setPending] = useState(false)
  const focus = useRef<string | null>(null)
  // Signing in or out closes what belonged to the old state; a panel opened while loading stays for the session that arrives.
  if (open && open.identity !== identity) setOpen(open.identity === 'loading' && open.view === 'panel' ? { ...open, identity } : null)

  // A sub-view announces itself by its heading; Back returns to the action that opened it.
  useEffect(() => {
    if (!focus.current) return
    document.getElementById(focus.current)?.focus()
    focus.current = null
  }, [open?.view])

  const go = (view: View, target: string, changed = false) => {
    focus.current = target
    setOpen(current => current && { ...current, view, changed })
  }
  const close = () => setOpen(null)
  const view = open?.view ?? 'panel'
  const back = view === 'panel' ? undefined : {
    label: t('Back to account'),
    onClick: () => { if (!pending) go('panel', view === 'password' ? CHANGE_ID : SIGN_IN_ID) },
  }
  const title = view === 'password' ? t('Change password') : view === 'sign-in' ? t('Sign in') : t('Account')

  const syncedAt = useLastSynced(sync, auth.status === 'signed-in' ? auth.userId : null)

  let body: ReactNode = null
  if (open && auth.status === 'signed-in' && client) {
    body = view === 'password'
      ? <PasswordForm client={client} userId={auth.userId} onPending={setPending} focusFirst={false}
          onChanged={() => go('panel', CHANGE_ID, true)} />
      : <SignedIn userId={auth.userId} email={auth.email} client={client} sync={sync} syncedAt={syncedAt} changed={open.changed} onPending={setPending}
          onPassword={() => go('password', TITLE_ID)} />
  } else if (open && view === 'sign-in' && auth.status === 'signed-out' && client && signIn) {
    body = <AuthForm client={client} intro={intro} />
  } else if (open && auth.status !== 'signed-in') {
    body = <>
      <section className="account__section">
        <AccountState auth={auth} explanation={signedOut} onSignIn={signIn && client ? () => go('sign-in', TITLE_ID) : undefined} />
      </section>
      <Preferences />
    </>
  }

  return (
    <>
      <button id={BUTTON_ID} type="button" className="ui-icon-button" aria-haspopup="dialog" aria-expanded={open !== null} title={t('Account')} onClick={() => setOpen({ view: 'panel', identity, changed: false })}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="7" r="3.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3.75 16.5a6.25 6.25 0 0 1 12.5 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="visually-hidden">{t('Account')}</span>
      </button>
      {open && (
        <Dialog sheet title={title} titleId={TITLE_ID} returnFocusId={BUTTON_ID} onClose={pending ? undefined : close} back={back}>
          <div className="account__sheet">{body}</div>
        </Dialog>
      )}
    </>
  )
}

/**
 * This device's last successful sync of the app, kept in local storage. The panel is mounted all
 * session, so it sees each sync finish even while the sheet is closed.
 */
function useLastSynced(sync: AppSync | undefined, userId: string | null): number | null {
  const app = sync?.app
  const state = sync?.state
  const seen = useRef(state)
  // Only a sync seen finishing counts; a panel that mounts or signs in already synced has no time to record.
  useEffect(() => {
    const before = seen.current
    seen.current = state
    if (before !== 'synced' && state === 'synced' && app && userId) writeLastSynced(app, userId)
  }, [state, app, userId])
  return useSyncExternalStore(subscribeLastSynced, () => (app && userId ? readLastSynced(app, userId) : null))
}

/** "today at 14:02", "yesterday at 14:02", or the date, in the active language. */
function syncedWhen(at: number): string {
  const now = new Date()
  const date = new Date(at)
  const time = formatDate(date, { hour: '2-digit', minute: '2-digit' })
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000)
  if (days === 0) return t('Last synced today at {time}', { time })
  if (days === 1) return t('Last synced yesterday at {time}', { time })
  return t('Last synced {date} at {time}', { date: formatDate(date, { day: 'numeric', month: 'short', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' }), time })
}

function AccountState({ auth, explanation, onSignIn }: {
  auth: Exclude<Auth, { status: 'signed-in' }>; explanation?: string; onSignIn?: () => void
}) {
  if (auth.status === 'loading') return <p role="status">{t('Loading account…')}</p>
  if (auth.status === 'disabled') return <p>{t('Account unavailable in this build.')}</p>
  return <>
    <p className="account__lead">{t('Not signed in.')}</p>
    {explanation && <p>{explanation}</p>}
    {onSignIn && <div><Button id={SIGN_IN_ID} variant="primary" data-autofocus onClick={onSignIn}>{t('Sign in')}</Button></div>}
  </>
}

interface SignedInProps {
  userId: string
  email: string
  client: SupabaseClient
  sync?: AppSync
  syncedAt: number | null
  changed: boolean
  onPending: (pending: boolean) => void
  onPassword: () => void
}

/** Account, then this app's sync (or, in the hub, the apps), On this device, Sign out and, last and apart, Delete account. */
function SignedIn({ userId, email, client, sync, syncedAt, changed, onPending, onPassword }: SignedInProps) {
  // Set once a sign-out found the latest changes couldn't be sent; the next press signs out anyway.
  const [unsynced, setUnsynced] = useState(false)
  // The hub can't check the apps' sync, so its sign-out asks first.
  const [confirm, setConfirm] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const busy = useRef(false)
  const failed = sync?.state === 'failed'
  const anyway = Boolean(sync) && (failed || unsynced)

  // A later sync that succeeds has sent those changes, so sign-out syncs first again.
  const [syncState, setSyncState] = useState(sync?.state)
  if (sync?.state !== syncState) {
    setSyncState(sync?.state)
    if (sync?.state === 'synced') setUnsynced(false)
  }

  useEffect(() => { onPending(pending); return () => onPending(false) }, [pending, onPending])

  async function leave() {
    if (busy.current) return
    if (!sync && !confirm) {
      setConfirm(true)
      return
    }
    busy.current = true
    setPending(true)
    setFailure(null)
    try {
      // Signing out clears this device, so the latest changes go up first. Offline they can't, so it says so at once.
      if (sync && !anyway && !(navigator.onLine && (await sync.onSync()))) {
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

  function cancel() {
    setConfirm(false)
    setFailure(null)
    document.getElementById(SIGN_OUT_ID)?.focus()
  }

  const leaveLabel = pending ? t('Signing out…')
    : sync ? (anyway ? t('Sign out anyway') : t('Sign out'))
      : failure ? t('Try again') : confirm ? t('Sign out and discard') : t('Sign out')

  return <>
    <section className="account__section">
      <div>
        <p className="account__hint">{t('Signed in as')}</p>
        <p className="account__address">{email}</p>
      </div>
      {changed && <p role="status">{t('Your password has been changed. Use the new password next time you sign in.')}</p>}
      <div className="account__row">
        <div>
          <p className="account__label">{t('Password')}</p>
          <p className="account__hint">{t('One password for every Essentia app.')}</p>
        </div>
        <Button id={CHANGE_ID} disabled={pending} data-autofocus onClick={onPassword}>{t('Change')}</Button>
      </div>
    </section>

    {sync ? (
      <section className="account__section">
        <h3 className="account__heading">{t('Sync in {app}', { app: sync.app })}</h3>
        {failed ? (
          <div className="account__alert" role="alert">
            <p>{sync.text.failed} {t('Your latest changes haven’t reached your account yet. Try again, or sign out anyway and lose them.')}</p>
            <div><Button disabled={pending} onClick={() => void sync.onSync()}>{t('Try again')}</Button></div>
          </div>
        ) : (
          <div className="account__row">
            <div>
              <p role="status">{sync.text[sync.state]}</p>
              {syncedAt !== null && <p className="account__hint account__synced">{syncedWhen(syncedAt)}</p>}
            </div>
            <Button disabled={pending || sync.state === 'syncing'} onClick={() => void sync.onSync()}>{t('Sync now')}</Button>
          </div>
        )}
      </section>
    ) : (
      <section className="account__section">
        <h3 className="account__heading">{t('Sync')}</h3>
        <p>{t('One account connects Folio, Acta, Virtus and Merces. Open an app to check or retry its sync.')}</p>
        <nav className="account__apps" aria-label={t('Check app sync')}>
          <a href="/folio/">Folio</a>
          <a href="/acta/">Acta</a>
          <a href="/virtus/">Virtus</a>
          <a href="/merces/">Merces</a>
        </nav>
      </section>
    )}

    <Preferences />

    <section className="account__section">
      <h3 className="account__heading">{t('Sign out')}</h3>
      <p className="account__hint">{sync ? [t('Sends your latest {app} changes first, then clears this device’s account data in Folio, Acta, Virtus and Merces. Work made while signed out stays; your other devices stay signed in.', { app: sync.app }), sync.signOut].filter(Boolean).join(' ') : t('Signing out clears this device’s account data in Folio, Acta, Virtus and Merces, including saved note versions, which are not synced. Work made while signed out stays; other devices stay signed in.')}</p>
      {unsynced && !failed && (
        <p className="account__alert" role="alert">{t('Your latest changes haven’t reached your account yet. Try again, or sign out anyway and lose them.')}</p>
      )}
      {confirm && <p className="account__alert" role="alert">{t('The hub cannot check whether every app has synced. Signing out will discard any unsynced account changes and device-only versions. Open the apps above to check first, or confirm to discard them.')}</p>}
      {failure && <p className="account__alert" role="alert">{t(failure)}</p>}
      <div className="account__actions">
        <Button id={SIGN_OUT_ID} aria-disabled={pending} onClick={() => void leave()}>{leaveLabel}</Button>
        {confirm && <Button variant="text" disabled={pending} onClick={cancel}>{t('Cancel')}</Button>}
      </div>
    </section>

    <section className="account__section account__delete">
      <p className="account__hint">{t('Permanently deletes your account and everything synced to it in every app.')}</p>
      <div><Button id={DELETE_ID} variant="danger-outline" disabled={pending} onClick={() => setDeleting(true)}>{t('Delete account…')}</Button></div>
      {deleting && <DeleteAccountDialog client={client} userId={userId} email={email} returnFocusId={DELETE_ID} onClose={() => setDeleting(false)} />}
    </section>
  </>
}
