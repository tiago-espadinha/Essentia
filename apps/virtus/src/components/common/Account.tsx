import { Button, useLocale } from '@essentia/ui'
import { SuiteAccountPanel, type AppSync, type Auth, type SyncState } from '@essentia/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import { t } from '../../locale'
import { OpenOnSelect } from './OpenOnSelect'
import { SYNC_FAILED } from '../../hooks/useHabits'
import { useKeyHint } from '../../hooks/useShortcuts'

const TEXT: { intro: string; sync: AppSync['text'] } = {
  intro: 'Keep your habits on every device. If this device already has habits, you choose whether they join your account.',
  sync: {
    off: 'Not synced yet.',
    syncing: 'Syncing…',
    synced: 'Your habits are up to date in your account.',
    failed: SYNC_FAILED,
  },
}

interface AccountProps {
  auth: Auth
  client: SupabaseClient | null
  syncState: SyncState
  onSync: () => Promise<boolean>
  /** Opens the shortcuts dialog, over the panel; `opener` gets focus back. */
  onShortcuts: (opener: HTMLElement) => void
}

/** The suite's account panel, with this app's sync and its wording for habits. */
export function Account({ auth, client, syncState, onSync, onShortcuts }: AccountProps) {
  useLocale()
  const hint = useKeyHint()
  const sync: AppSync = {
    app: 'Virtus',
    state: syncState,
    onSync,
    text: { off: t(TEXT.sync.off), syncing: t(TEXT.sync.syncing), synced: t(TEXT.sync.synced), failed: t(TEXT.sync.failed) },
  }
  return <SuiteAccountPanel auth={auth} client={client} intro={t(TEXT.intro)} signedOut={t('Virtus keeps your habits on this device only. Sign in to sync them and use them on your other devices.')} sync={sync} preferences={<>
    <OpenOnSelect />
    <Button className="shortcuts-open" aria-haspopup="dialog" {...hint('help', t('Keyboard shortcuts'))} onClick={(event) => onShortcuts(event.currentTarget)}>{t('Keyboard shortcuts')}</Button>
  </>} />
}
