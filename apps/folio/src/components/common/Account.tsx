import { useLocale } from '@essentia/ui'
import { t } from '../../locale'
import { SuiteAccountPanel, type AppSync, type Auth, type SyncState } from '@essentia/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SYNC_FAILED } from '../../hooks/useNotes'

const TEXT: { intro: string; sync: AppSync['text'] } = {
  intro: 'Keep your notes and folders on every device. If this device already has notes, you choose whether they join your account or stay on this device only.',
  sync: {
    off: 'Not synced yet.',
    syncing: 'Syncing…',
    synced: 'Your notes are up to date in your account.',
    failed: SYNC_FAILED,
  },
}

interface AccountProps {
  auth: Auth
  client: SupabaseClient | null
  syncState: SyncState
  onSync: () => Promise<boolean>
}

/** The suite's account panel, with this app's sync and its wording for notes. */
export function Account({ auth, client, syncState, onSync }: AccountProps) {
  useLocale()
  const sync: AppSync = {
    app: 'Folio',
    state: syncState,
    onSync,
    text: { off: t(TEXT.sync.off), syncing: t(TEXT.sync.syncing), synced: t(TEXT.sync.synced), failed: t(TEXT.sync.failed) },
    signOut: t('Saved note versions aren’t synced and are removed too.'),
  }
  return <SuiteAccountPanel auth={auth} client={client} intro={t(TEXT.intro)} signedOut={t('Folio keeps your notes on this device only. Sign in to sync them and use them on your other devices.')} sync={sync} />
}
