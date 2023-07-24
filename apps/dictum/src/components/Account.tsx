import { useLocale } from '@essentia/ui'
import { t } from '../locale'
import { SuiteAccountPanel, type AppSync, type Auth, type SyncState } from '@essentia/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SYNC_FAILED } from '../hooks/useDocuments'

const TEXT: { intro: string; sync: AppSync['text']; signOut: string } = {
  intro: 'Keep your documents on every device and share them by link. If this device already has documents, you choose whether they join your account.',
  sync: {
    off: 'Not synced yet.',
    syncing: 'Syncing…',
    synced: 'Your documents are up to date in your account.',
    failed: SYNC_FAILED,
  },
  signOut: 'Signing out removes your documents and their versions from this device. The documents stay in your account; versions are not synced.',
}

/** Said instead of "Not synced yet." once Folio has taken the account's documents over. */
const MOVED = 'Your documents now sync in Folio.'

interface AccountProps {
  auth: Auth
  client: SupabaseClient | null
  syncState: SyncState
  onSync: () => Promise<boolean>
  movedToFolio?: boolean
}

/** The suite's account panel, with this app's sync and its wording for documents. */
export function Account({ auth, client, syncState, onSync, movedToFolio = false }: AccountProps) {
  useLocale()
  const sync: AppSync = {
    app: 'Dictum',
    state: syncState,
    onSync,
    text: { off: t(movedToFolio ? MOVED : TEXT.sync.off), syncing: t(TEXT.sync.syncing), synced: t(TEXT.sync.synced), failed: t(TEXT.sync.failed) },
    signOut: t(TEXT.signOut),
  }
  return <SuiteAccountPanel auth={auth} client={client} intro={t(TEXT.intro)} sync={sync} />
}
