import { useLocale } from '@essentia/ui'
import { SuiteAccountPanel, type AppSync, type Auth, type SyncState } from '@essentia/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import { t } from '../locale'
import { SYNC_FAILED } from '../hooks/useTasks'

const TEXT: { intro: string; sync: AppSync['text']; signOut: string } = {
  intro: 'Keep your tasks on every device. If this device already has tasks, you choose whether they join your account.',
  sync: {
    off: 'Not synced yet.',
    syncing: 'Syncing…',
    synced: 'Synced with your account. A task changed on another device waits on its row for your choice.',
    failed: SYNC_FAILED,
  },
  signOut: 'Signing out removes your account’s tasks from this device. They stay in your account.',
}

interface AccountProps {
  auth: Auth
  client: SupabaseClient | null
  syncState: SyncState
  onSync: () => Promise<boolean>
}

/** The suite's account panel, with this app's sync and its wording for tasks. */
export function Account({ auth, client, syncState, onSync }: AccountProps) {
  useLocale()
  const sync: AppSync = {
    app: 'Acta',
    state: syncState,
    onSync,
    text: { off: t(TEXT.sync.off), syncing: t(TEXT.sync.syncing), synced: t(TEXT.sync.synced), failed: t(TEXT.sync.failed) },
    signOut: t(TEXT.signOut),
  }
  return <SuiteAccountPanel auth={auth} client={client} intro={t(TEXT.intro)} sync={sync} />
}
