// The browser's notifications, which reminders use. Absent in some browsers and in tests.

export type NotifyAccess = NotificationPermission | 'unsupported'

export const notifyAccess = (): NotifyAccess => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

/** Asks once, while the browser has not decided yet; call it from the press that saves a reminder. */
export function askToNotify(): void {
  if (notifyAccess() === 'default') Notification.requestPermission().catch(() => {})
}

/**
 * Shows through the offline worker where one is active: Android allows no other way, and
 * its click handler brings the tab forward. Elsewhere (development, a first visit) the
 * page shows it itself; a browser that refuses that throws, and the promise rejects.
 */
export async function showNotification(title: string, options: NotificationOptions): Promise<void> {
  // Only Virtus's own worker: the hub's, scoped to the whole site, would focus another app's tab.
  const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (registration?.active && registration.scope === new URL(import.meta.env.BASE_URL, location.href).href) {
    return registration.showNotification(title, options)
  }
  const notification = new Notification(title, options)
  notification.onclick = () => {
    window.focus()
    notification.close()
  }
}
