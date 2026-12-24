import { describe, expect, it } from 'vitest';
import type { Facing, Hold, PairPose, PersonPose, Who } from '../life/picture';
import { readPng } from '../house/read-png';
import { COFFEE_TABLE as TABLE } from '../house/base';
import { drawBiscuitTray, drawBoardGame } from '../house/coffee-table';
import { Picture } from '../pixels/picture';
import { drawPose } from './poses';
import { drawOnSofa } from './sofa-one';
import { drawPair } from './together';
import { drawPerson, type PersonLook } from './walk';

const WHO: readonly Who[] = ['her', 'him'];
const PAIRS: readonly PairPose[] = ['dance', 'handOver', 'hug', 'stargaze'];
const CELL = { w: 48, h: 48, columns: 10 };

/** The main poses, one cell each. */
function sheet(): Picture {
  const looks: PersonLook[] = [
    ...[1, 3, 5, 7].map((step) => ({ pose: 'walk' as const, facing: 'right' as const, step })),
    { pose: 'walk', facing: 'left', step: 1, hold: 'teapot' },
    { pose: 'walk', facing: 'front', hold: 'log' },
    { pose: 'walk', facing: 'back', hold: 'tray' },
    { pose: 'reach', facing: 'back', hold: 'record' },
    { pose: 'stretch' },
    { pose: 'wave' },
    { pose: 'wave', facing: 'left', step: 1 },
    { pose: 'lean' },
    { pose: 'lean', facing: 'back' },
    { pose: 'drink', step: 1 },
    { pose: 'drink', facing: 'right' },
    { pose: 'sitFloor', hold: 'book' },
    { pose: 'sitFloor' },
    { pose: 'sitFloor', facing: 'left' },
    { pose: 'pour', hold: 'teapot' },
    { pose: 'pour', step: 1 },
    { pose: 'type', facing: 'right' },
    { pose: 'telescope', facing: 'left' },
    { pose: 'wind' },
    { pose: 'water', step: 1 },
    { pose: 'crouch', hold: 'catFood' },
  ];
  const draws: ((p: Picture, x: number, y: number) => void)[] = [
    ...WHO.flatMap((who) =>
      looks.map((look) => (p: Picture, x: number, y: number) => drawPerson(p, who, x, y, look)),
    ),
    ...WHO.flatMap((who) =>
      (['sofaRead', 'sofaDrink'] as const).map(
        (pose) => (p: Picture, x: number, y: number) => drawOnSofa(p, who, x, y - 11, { pose }),
      ),
    ),
    ...PAIRS.flatMap((pose) =>
      [0, 1].map((step) => (p: Picture, x: number, y: number) => drawPair(p, x, y, { pose, step })),
    ),
    ...[0, 1].map((step) => (p: Picture, x: number, y: number) => {
      // the table things have their fixed place: draw them aside and move them into the cell
      const own = new Picture({ left: TABLE.x, top: TABLE.top - 8, width: CELL.w, height: 8 });
      drawBoardGame(own, step);
      if (step) drawBiscuitTray(own);
      own.colour.forEach((c, i) => {
        if (c >= 0) p.px(x - 24 + (i % CELL.w), y - 8 + Math.floor(i / CELL.w), c);
      });
    }),
  ];
  const rows = Math.ceil(draws.length / CELL.columns);
  const size = { width: CELL.w * CELL.columns, height: CELL.h * rows };
  const p = new Picture({ left: 0, top: 0, ...size }, 0x101436);
  draws.forEach((draw, i) =>
    draw(p, (i % CELL.columns) * CELL.w + 24, Math.floor(i / CELL.columns) * CELL.h + 46),
  );
  return p;
}

const FRAME = { left: 0, top: 0, width: 90, height: 80 };
const [X, FEET] = [45, 60];

/** Draws twice: the same picture both times, and nothing at or under the line `floor`. */
function check(label: string, draw: (p: Picture) => void, floor = FEET): void {
  const [once, again] = [new Picture(FRAME), new Picture(FRAME)];
  draw(once);
  draw(again);
  const under = once.colour.subarray(floor * FRAME.width).filter((c) => c >= 0).length;
  const changed = once.colour.filter((c, i) => c !== again.colour[i]).length;
  const empty = once.colour.every((c) => c < 0);
  expect({ label, under, changed, empty }).toEqual({ label, under: 0, changed: 0, empty: false });
}

describe('what the two do', () => {
  it('is pixel for pixel the approved drawings', () => {
    const got = sheet();
    const { rgb } = readPng(new URL('./fixtures/doing.png', import.meta.url));
    const wanted = Int32Array.from(
      { length: rgb.length / 3 },
      (_, i) => ((rgb[i * 3] ?? 0) << 16) | ((rgb[i * 3 + 1] ?? 0) << 8) | (rgb[i * 3 + 2] ?? 0),
    );
    expect(got.colour).toEqual(wanted);
  });

  it('stays above the floor and is the same picture when drawn twice', () => {
    const poses: Exclude<PersonPose, 'sofaRead' | 'sofaDrink'>[] = [
      ...(['stand', 'walk', 'climb', 'reach', 'crouch', 'pour', 'drink', 'wind'] as const),
      ...(['type', 'telescope', 'water', 'stretch', 'sitFloor', 'lean', 'wave'] as const),
    ];
    const facings: Facing[] = ['front', 'back', 'left', 'right'];
    const holds: Hold[] = ['nothing', 'mug', 'teapot', 'book', 'record', 'wateringCan', 'log'];
    for (const who of WHO) {
      for (const pose of poses)
        for (const facing of facings)
          check(`${who} ${pose} ${facing}`, (p) =>
            drawPerson(p, who, X, FEET, { pose, facing, step: 1 }),
          );
      for (const hold of [...holds, 'catFood', 'tray'] as Hold[])
        for (const facing of facings)
          check(`${who} ${hold} ${facing}`, (p) =>
            drawPerson(p, who, X, FEET, { pose: 'walk', facing, hold, step: 3 }),
          );
      // the feet of the sitting ones are 11 rows under the seat
      for (const pose of ['sofaRead', 'sofaDrink'] as const)
        check(`${who} ${pose}`, (p) => drawOnSofa(p, who, X, FEET - 11, { pose }));
    }
    for (const pose of PAIRS)
      for (const step of [0, 1, 2, 3])
        check(`${pose} ${step}`, (p) => drawPair(p, X, FEET, { pose, step }));
  });

  it('shows one alone on the sofa as in the picture of both', () => {
    for (const [pair, hers] of [
      ['read', 'sofaRead'],
      ['idle', 'sofaDrink'],
    ] as const) {
      for (const blink of [false, true]) {
        const [both, apart] = [new Picture(FRAME), new Picture(FRAME)];
        drawPose(both, X, 40, pair, { blinkHer: blink, blinkHim: blink });
        drawOnSofa(apart, 'her', X - 10, 40, { pose: hers, blink });
        drawOnSofa(apart, 'him', X + 10, 40, { pose: 'sofaRead', blink });
        expect(apart.colour).toEqual(both.colour);
      }
    }
  });
});
