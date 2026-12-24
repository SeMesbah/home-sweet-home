/** `checkVisibility` is missing in the Mac app before macOS 14.4. What is not shown has no boxes. */
export const isVisible = (element: Element): boolean =>
  typeof element.checkVisibility === 'function'
    ? element.checkVisibility()
    : element.getClientRects().length > 0;
