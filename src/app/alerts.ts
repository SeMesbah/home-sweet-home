/** Desktop notifications. Permission is only ever requested from a button. */
export type AlertPermission = NotificationPermission | 'unsupported';

export const alertPermission = (): AlertPermission =>
  'Notification' in window ? Notification.permission : 'unsupported';

export async function askForAlerts(): Promise<AlertPermission> {
  return 'Notification' in window ? Notification.requestPermission() : 'unsupported';
}

let shown: Notification | undefined;

export function showAlert(
  message: { title: string; body: string },
  stayUntilClosed: boolean,
): void {
  closeAlert();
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
  shown?.close();
  shown = undefined;
}
