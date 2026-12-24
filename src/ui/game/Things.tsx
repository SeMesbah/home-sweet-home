/**
 * Things in the house that can be clicked: buttons without a box over the drawing, which show
 * their corners and their name under the mouse or the keyboard focus.
 */
import { useLayoutEffect, useRef } from 'react';
import type { View } from '../../scene/view';
import { text } from '../strings';
import { onPage, type HouseData } from './house';
import type { Thing } from './houseData';

/** A thing under one of these, or partly outside the window, cannot be clicked. */
const IN_THE_WAY = '.corner button, .timerbar .bar, .timerbar button, .above > :not([hidden])';

const covers = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

interface ThingsProps {
  view: View;
  house: HouseData;
  /** While a panel or a question is open they are not there. */
  hidden: boolean;
  onPick: (thing: Thing, from: HTMLElement) => void;
}

export function Things({ view, house, hidden, onPick }: ThingsProps) {
  const box = useRef<HTMLDivElement>(null);

  // Looked at after every change: the bar can grow by a row, and a message can appear.
  useLayoutEffect(() => {
    const page = box.current?.closest<HTMLElement>('.home');
    if (hidden || !box.current || !page) return;
    const others = [...document.querySelectorAll(IN_THE_WAY)].map((e) => e.getBoundingClientRect());
    for (const button of box.current.querySelectorAll('button')) {
      const area = onPage(view, house.THINGS[button.dataset['thing'] as Thing]);
      Object.assign(button.style, {
        left: `${area.left}px`,
        top: `${area.top}px`,
        width: `${area.width}px`,
        height: `${area.height}px`,
        visibility: '',
      });
      // Near an edge the name moves inwards, so that all of it can be read.
      const name = button.querySelector('span');
      if (name) {
        // Counted on the page and not on the screen, because phones show the page turned.
        const left = area.left + (area.width - name.offsetWidth) / 2;
        const right = left + name.offsetWidth;
        const shift = Math.max(8 - left, Math.min(0, page.clientWidth - 8 - right));
        name.style.marginLeft = `${shift}px`;
      }
      const own = button.getBoundingClientRect();
      const outside =
        own.left < 0 || own.top < 0 || own.right > innerWidth || own.bottom > innerHeight;
      if (outside || others.some((other) => covers(own, other))) button.style.visibility = 'hidden';
    }
  });

  return (
    <div ref={box} className="things" hidden={hidden}>
      {(Object.keys(house.THINGS) as Thing[]).map((thing) => (
        <button
          key={thing}
          data-thing={thing}
          aria-label={text.things[thing]}
          onClick={(e) => onPick(thing, e.currentTarget)}
        >
          <span>{text.things[thing]}</span>
        </button>
      ))}
    </div>
  );
}
