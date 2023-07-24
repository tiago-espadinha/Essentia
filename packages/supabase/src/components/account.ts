/** One id for the account button, so a dialog closed by signing in or out hands focus back. */
export const BUTTON_ID = 'account-button'

export type SyncState = 'off' | 'syncing' | 'synced' | 'failed'

/** An app's own sync, shown in the account panel and run before signing out. */
export interface AppSync {
  /** The app's name, as in its header. */
  app: string
  state: SyncState
  /** Sends the latest changes; resolves false when they could not be sent. */
  onSync: () => Promise<boolean>
  /** What each sync state means for this app's data. */
  text: Record<SyncState, string>
  /** Anything signing out does to this app's data beyond what every app does. */
  signOut?: string
}
