/** Desktop notifications. Permission is only ever requested from a button. */
import { inApp, tellApp } from './host';

export type AlertPermission = NotificationPermission | 'unsupported';

export function alertPermission(): AlertPermission {
  // The app shows them itself, and asks when the phone wants to be asked.
  if (inApp()) return 'granted';
  return 'Notification' in window ? Notification.permission : 'unsupported';
}

export async function askForAlerts(): Promise<AlertPermission> {
  if (inApp()) return 'granted';
  return 'Notification' in window ? Notification.requestPermission() : 'unsupported';
}

let shown: Notification | undefined;

export function showAlert(
  message: { title: string; body: string },
  stayUntilClosed: boolean,
): void {
  closeAlert();
  if (inApp()) return tellApp({ type: 'alert', ...message });
  if (alertPermission() !== 'granted') return;
  // Silent, because the app rings its own soft bell.
  shown = new Notification(message.title, {
    body: message.body,
    requireInteraction: stayUntilClosed,
    silent: true,
  });
  shown.onclick = () => {
    window.focus();
    closeAlert();
  };
}

export function closeAlert(): void {
  if (inApp()) return tellApp({ type: 'closeAlert' });
  shown?.close();
  shown = undefined;
}
