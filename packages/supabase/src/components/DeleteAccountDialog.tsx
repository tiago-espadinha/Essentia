import { Button, Dialog, useLocale } from '@essentia/ui'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { confirmationFor, deleteAccount, deletedUrl, sendDeletionCode, type Confirmation } from '../data/deleteAccount'
import { t } from '../locale'
import '../auth.css'

const FORM_ID = 'delete-account-form'
const FIELD_ID = 'delete-account-proof'

interface Props {
  client: SupabaseClient
  userId: string
  email: string
  returnFocusId: string
  onClose: () => void
}

/**
 * "Delete account?": what goes, what stays, and one field for the proof the server checks, the
 * password or, for an account without one, a code it emails. Errors stay in the dialog.
 */
export function DeleteAccountDialog({ client, userId, email, returnFocusId, onClose }: Props) {
  useLocale()
  const [mode, setMode] = useState<Confirmation | 'loading' | 'expired' | 'failed'>('loading')
  const [proof, setProof] = useState('')
  const [sent, setSent] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [uncertain, setUncertain] = useState(false)
  const [pending, setPending] = useState<'delete' | 'send' | null>(null)
  const busy = useRef(false)

  useEffect(() => {
    let active = true
    void confirmationFor(client, userId).then(result => { if (active) setMode(result) })
    return () => { active = false }
  }, [client, userId])

  async function run(kind: 'delete' | 'send', action: () => Promise<void>) {
    if (busy.current) return
    busy.current = true
    setPending(kind)
    setFailure(null)
    try {
      await action()
    } finally {
      busy.current = false
      setPending(null)
    }
  }

  const sendCode = () => run('send', async () => {
    const error = await sendDeletionCode(client, userId, email)
    if (error) setFailure(error)
    else { setSent(true); setProof('') }
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!proof || (mode === 'code' && !sent)) return
    void run('delete', async () => {
      const result = await deleteAccount(client, userId, mode === 'code' ? { code: proof, email } : { password: proof }, uncertain)
      if (result.status === 'deleted') {
        location.assign(deletedUrl(result.cleared))
        return
      }
      const unsure = result.status === 'error' && Boolean(result.uncertain)
      setFailure(result.message)
      setUncertain(unsure)
      setProof('')
      // verifyOtp used the code up, so a retry needs a new one.
      if (result.status === 'code' || (unsure && mode === 'code')) setSent(false)
    })
  }

  const ready = mode === 'password' || (mode === 'code' && sent)
  const label = mode === 'code' ? t('Enter the code we emailed you') : t('Enter your password to confirm')

  return (
    <Dialog title={t('Delete account?')} titleId="delete-account-title" returnFocusId={returnFocusId} onClose={pending ? undefined : onClose}
      footer={<>
        <Button disabled={pending !== null} onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="danger-fill" type="submit" form={FORM_ID} disabled={!ready || !proof || pending !== null}>
          {t(pending === 'delete' ? 'Deleting…' : uncertain ? 'Try again' : 'Delete')}
        </Button>
      </>}>
      <form id={FORM_ID} className="auth account__body delete-account" onSubmit={submit} noValidate aria-busy={pending !== null}>
        <p>{t('This permanently deletes your account and everything synced to it in Folio, Acta, Virtus and Merces.')}</p>
        <p className="auth__intro">{t('Copies on your other devices and files you exported aren’t affected.')}</p>
        {mode === 'loading' && <p role="status">{t('Checking your account…')}</p>}
        {(mode === 'expired' || mode === 'failed') && <p className="account__alert" role="alert">{t(mode === 'expired'
          ? 'Your session has expired or changed. Sign in again. Nothing was deleted.'
          : 'Couldn’t check your account. Close this dialog and try again.')}</p>}
        {mode === 'code' && <div className="account__row">
          <p className="account__hint">{t(sent ? 'We sent a code to {email}.' : 'Your account has no password. We’ll email a code to {email}.', { email })}</p>
          <Button disabled={pending !== null} onClick={() => void sendCode()}>{t(sent ? 'Send a new code' : 'Send code')}</Button>
        </div>}
        {ready && <div className="auth__field">
          <label className="label" htmlFor={FIELD_ID}>{label}</label>
          <input id={FIELD_ID} className="auth__input" type={mode === 'code' ? 'text' : 'password'}
            autoComplete={mode === 'code' ? 'one-time-code' : 'current-password'} inputMode={mode === 'code' ? 'numeric' : undefined}
            value={proof} onChange={event => setProof(event.target.value)} disabled={pending !== null} />
        </div>}
        {failure && <p className="account__alert" role="alert">{t(failure)}</p>}
      </form>
    </Dialog>
  )
}
