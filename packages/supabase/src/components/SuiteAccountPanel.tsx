import { Dialog, Preferences, useLocale } from '@essentia/ui'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import type { Auth } from '../hooks/useAuth'
import { t } from '../locale'
import '../account.css'
import { BUTTON_ID, type AppSync } from './account'
import { AppAccountDialog } from './AppAccountDialog'
import { AuthForm } from './AuthForm'
import { PasswordDialog } from './PasswordDialog'
import { SuiteAccountDialog } from './SuiteAccountDialog'

type View = 'panel' | 'sign-in' | 'password'

interface Props {
  auth: Auth
  client: SupabaseClient | null
  /** Above the sign-in fields. */
  intro: string
  /** An app's sync: signed in, the panel shows it and syncs before signing out. The hub has none. */
  sync?: AppSync
  /** False when the page itself shows the sign-in form, so the panel doesn't open a second one. */
  signIn?: boolean
}

/** The suite's one account button: there in every session state, opening the account and this device's preferences. */
export function SuiteAccountPanel({ auth, client, intro, sync, signIn = true }: Props) {
  useLocale()
  const identity = auth.status === 'signed-in' ? auth.userId : auth.status
  const [open, setOpen] = useState<{ view: View; identity: string } | null>(null)
  // Signing in or out closes what belonged to the old state; a panel opened while loading stays for the session that arrives.
  if (open && open.identity !== identity) setOpen(open.identity === 'loading' && open.view === 'panel' ? { ...open, identity } : null)
  const show = (view: View) => setOpen({ view, identity })
  const close = () => setOpen(null)

  return (
    <>
      <button id={BUTTON_ID} type="button" className="ui-icon-button" aria-haspopup="dialog" aria-expanded={open !== null} title={t('Account')} onClick={() => show('panel')}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="7" r="3.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3.75 16.5a6.25 6.25 0 0 1 12.5 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="visually-hidden">{t('Account')}</span>
      </button>
      {open && client && auth.status === 'signed-in' && (open.view === 'password'
        ? <PasswordDialog client={client} userId={auth.userId} onClose={close} />
        : sync
          ? <AppAccountDialog email={auth.email} client={client} sync={sync} onClose={close} onPassword={() => show('password')}><Preferences /></AppAccountDialog>
          : <SuiteAccountDialog email={auth.email} client={client} onClose={close} onPassword={() => show('password')}><Preferences /></SuiteAccountDialog>)}
      {open && client && signIn && auth.status === 'signed-out' && open.view === 'sign-in' && (
        <Dialog title={t('Sign in')} titleId="sign-in-title" returnFocusId={BUTTON_ID} onClose={close}>
          <div className="account__body"><AuthForm client={client} intro={intro} /></div>
        </Dialog>
      )}
      {open && auth.status !== 'signed-in' && open.view === 'panel' && (
        <Dialog title={t('Account')} titleId="account-title" returnFocusId={BUTTON_ID} onClose={close}>
          <div className="account__body">
            <AccountState auth={auth} onSignIn={signIn ? () => show('sign-in') : undefined} />
            <Preferences />
            <div className="account__actions">
              <button type="button" className="account__close" onClick={close}>{t('Close')}</button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

function AccountState({ auth, onSignIn }: { auth: Exclude<Auth, { status: 'signed-in' }>; onSignIn?: () => void }) {
  if (auth.status === 'loading') return <p role="status">{t('Loading account…')}</p>
  if (auth.status === 'disabled') return <p>{t('Account unavailable in this build.')}</p>
  return (
    <div className="account__sync">
      <span>{t('Not signed in.')}</span>
      {onSignIn && <button type="button" className="account__retry" data-autofocus onClick={onSignIn}>{t('Sign in')}</button>}
    </div>
  )
}
