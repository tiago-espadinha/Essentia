import { useLocale } from '@essentia/ui'
import { t } from '../../locale'
import { SuiteAccountPanel, type AppSync, type Auth, type SyncState } from '@essentia/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SYNC_FAILED } from '../../hooks/useTransactions'

const TEXT: { intro: string; sync: AppSync['text'] } = {
  intro: 'Sign in to see your transactions.',
  sync: {
    off: 'Not synced yet.',
    syncing: 'Syncing…',
    synced: 'Your transactions are up to date in your account.',
    failed: SYNC_FAILED,
  },
}

interface AccountProps {
  auth: Auth
  client: SupabaseClient | null
  syncState: SyncState
  onSync: () => Promise<boolean>
}

/** The suite's account panel, with this app's sync and its wording for transactions. */
export function Account({ auth, client, syncState, onSync }: AccountProps) {
  useLocale()
  const sync: AppSync = {
    app: t('Merces'),
    state: syncState,
    onSync,
    text: { off: t(TEXT.sync.off), syncing: t(TEXT.sync.syncing), synced: t(TEXT.sync.synced), failed: t(TEXT.sync.failed) },
  }
  // The gate already shows the sign-in form, so the panel doesn't open a second one with the same ids.
  return <SuiteAccountPanel auth={auth} client={client} intro={t(TEXT.intro)} signedOut={t('Merces keeps your transactions in your account. Sign in to see and add them on any device.')} sync={sync} signIn={false} />
}
