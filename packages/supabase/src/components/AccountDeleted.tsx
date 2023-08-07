import { useLocale } from '@essentia/ui'
import { useEffect } from 'react'
import { t } from '../locale'
import '../account.css'

/**
 * The hub's page after a deletion: what went, what other devices still hold, and,
 * when this browser kept some of the account's data, how to clear it.
 */
export function AccountDeleted({ kept }: { kept: boolean }) {
  useLocale()
  const title = t('Account deleted · Essentia')
  useEffect(() => { document.title = title }, [title])

  return (
    <section className="account-deleted" aria-labelledby="account-deleted-title">
      <h1 id="account-deleted-title" className="account-deleted__title">{t('Your account has been deleted')}</h1>
      <p className="account-deleted__text">{t('Your account and everything synced to it in Folio, Acta, Virtus and Merces are gone, and this device is signed out.')}</p>
      <p className="account-deleted__text">{t('Your other devices keep their copies until they sign out.')}</p>
      {kept && (
        <p className="account-deleted__notice">
          {t('This browser blocked clearing some of the account’s data here. To remove it, clear this site’s data in your browser settings.')}
        </p>
      )}
      <a className="ui-button ui-button--primary account-deleted__action" href="/">{t('Go to Essentia')}</a>
    </section>
  )
}
