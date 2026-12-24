/** What counts as a phone: a small touch screen, held either way. The same line stands in phone.css. */
export const PHONE =
  '(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 600px)';

export const onPhone = (): boolean => matchMedia(PHONE).matches;
