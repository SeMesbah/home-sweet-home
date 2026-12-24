/**
 * The box in which the cat asks, like in a story game. It lies at the bottom above the timer:
 * in the middle where there is earth enough under the floor, and otherwise to the right of the
 * couple and their table.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { View } from '../../scene/view';
import { onPage, type HouseData } from './house';
import { Portrait } from './Portrait';

/** Room a question needs under the floor of the hall. */
const HEIGHT = 190;
/** The narrowest box that still reads well beside the hall. */
const BESIDE = { least: 340, most: 560, margin: 20 };

interface DialogueProps {
  view: View | null;
  house: HouseData | null;
  calm: boolean;
  hidden: boolean;
  children: ReactNode;
}

export function Dialogue({ view, house, calm, hidden, children }: DialogueProps) {
  const box = useRef<HTMLDivElement>(null);

  // Looked at after every change: the timer bar can grow by a row of buttons.
  useLayoutEffect(() => {
    const element = box.current;
    const slot = element?.parentElement;
    if (!element || !slot || !view || !house) return;
    const floor = onPage(view, {
      left: house.HALL.right,
      top: house.HALL.floor,
      width: 0,
      height: 0,
    });
    const bar = document.querySelector<HTMLElement>('.timerbar')?.offsetHeight ?? 0;
    const beside = innerWidth - floor.left - BESIDE.margin;
    const aside = innerHeight - floor.top - bar - 12 < HEIGHT && beside >= BESIDE.least;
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
