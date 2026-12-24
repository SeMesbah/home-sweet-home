/** Small always-on-top window (Document Picture-in-Picture). Opening it needs a recent click. */

import { onPhone } from '../app/phone';

interface DocumentPictureInPicture {
  readonly window: Window | null;
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPicture;
  }
}

/** Never on phones: there is no room beside the work, so nothing opens there either. */
export const canFloat = (): boolean => window.documentPictureInPicture !== undefined && !onPhone();

/** Returns null when the browser has no floating windows or refuses to open one. */
export async function openFloatingWindow(size: {
  width: number;
  height: number;
}): Promise<Window | null> {
  const api = window.documentPictureInPicture;
  if (!api || !canFloat()) return null;
  if (api.window) return api.window;
  try {
    const floating = await api.requestWindow(size);
    floating.document.title = document.title;
    floating.document.documentElement.lang = document.documentElement.lang;
    for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) {
      const copy = floating.document.importNode(node, true);
      // The floating window has no address of its own, so relative links would break.
      if (node instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = node.href;
      floating.document.head.append(copy);
    }
    return floating;
  } catch {
    return null;
  }
}
