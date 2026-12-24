/**
 * The box in which the cat asks, like in a story game. It lies at the bottom above the timer:
 * in the middle where there is earth enough under the floor, and otherwise to the right of the
 * couple and their table.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { View } from '../../scene/view';
import { onPage, type HouseData } from './house';
import { usePhone } from './phone';
import { Portrait } from './Portrait';

/** Room a question needs under the floor of the hall. */
const HEIGHT = 190;
/** The narrowest box that still reads well beside the hall. */
const BESIDE = { least: 340, most: 560, margin: 20 };
/**
 * On a phone held sideways there is never room under the floor. The box may then lie over the
 * coffee table, but it is always wide enough for six numbers of 44 pixels in a row.
 */
const ON_PHONE = { least: 324, margin: 8 };

interface DialogueProps {
  view: View | null;
  house: HouseData | null;
  calm: boolean;
  hidden: boolean;
  children: ReactNode;
}

export function Dialogue({ view, house, calm, hidden, children }: DialogueProps) {
  const box = useRef<HTMLDivElement>(null);
  const phone = usePhone();

  // Looked at after every change: the timer bar can grow by a row of buttons.
  useLayoutEffect(() => {
    const element = box.current;
    const slot = element?.parentElement;
    const page = slot?.closest<HTMLElement>('.home');
    const middle = slot?.parentElement;
    if (!element || !slot || !page || !middle || !view || !house) return;
    // Sizes of the page, which phones show turned: the size of the window would be wrong there.
    const { clientWidth, clientHeight } = page;
    const low = phone && clientWidth > clientHeight;
    const floor = onPage(view, {
      left: low ? house.HALL.sofa : house.HALL.right,
      top: house.HALL.floor,
      width: 0,
      height: 0,
    });
    const bar = document.querySelector<HTMLElement>('.timerbar')?.offsetHeight ?? 0;
    const end = middle.offsetLeft + middle.offsetWidth;
    const room = end - floor.left - (low ? ON_PHONE : BESIDE).margin;
    const beside = low ? Math.max(ON_PHONE.least, room) : room;
    const aside = low || (clientHeight - floor.top - bar - 12 < HEIGHT && beside >= BESIDE.least);
    slot.classList.toggle('aside', aside);
    slot.style.width = aside ? `${Math.min(BESIDE.most, beside)}px` : '';
  });

  return (
    <div ref={box} className="dialogue" hidden={hidden}>
      <Portrait host={window} calm={calm} />
      <div className="talk">{children}</div>
    </div>
  );
}
