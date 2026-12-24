/**
 * Test helper: the pictures of the cat, its corner, the steam and the moving things that are kept
 * as fixtures. Each sheet is one row of small pictures side by side.
 */

import type { drawCat } from '../figures/cat/draw';
import { Picture, type Frame } from '../pixels/picture';
import type { drawCatCorner, drawFishSign } from './cat-corner';
import { drawCatCushion, drawTableMugs } from './coffee-table';
import { readPng } from './read-png';
import type { drawHotSteam } from './steam';
import {
  drawKettle,
  drawRecord,
  drawScreen,
  type drawNotes,
  type drawShootingStar,
} from './things';

/** Stands in the fixtures for "nothing painted". */
const NIGHT = 0x101436;

export interface Cell {
  frame: Frame;
  draw: (p: Picture) => void;
}

export interface Sheet {
  width: number;
  height: number;
  colour: Int32Array;
  glows: Uint8Array;
}

export function sheet(cells: readonly Cell[]): Sheet {
  const width = cells.reduce((sum, { frame }) => sum + frame.width, 0);
  const height = Math.max(...cells.map(({ frame }) => frame.height));
  const colour = new Int32Array(width * height).fill(NIGHT);
  const glows = new Uint8Array(width * height);
  let left = 0;
  for (const { frame, draw } of cells) {
    const p = new Picture(frame);
    draw(p);
    p.colour.forEach((c, i) => {
      if (c < 0) return;
      const at = Math.floor(i / frame.width) * width + left + (i % frame.width);
      colour[at] = c;
      glows[at] = p.glows[i] ?? 0;
    });
    left += frame.width;
  }
  return { width, height, colour, glows };
}

export function stored(path: URL): Int32Array {
  const { rgb } = readPng(path);
  return Int32Array.from(
    { length: rgb.length / 3 },
    (_, i) => ((rgb[i * 3] ?? 0) << 16) | ((rgb[i * 3 + 1] ?? 0) << 8) | (rgb[i * 3 + 2] ?? 0),
  );
}

/** The movable things when nothing happens: cushion and both mugs on the table, no steam, no music. */
export function drawAtRest(p: Picture): void {
  drawCatCushion(p);
  drawTableMugs(p, { hers: true, his: true });
  drawKettle(p);
  drawRecord(p);
  drawScreen(p);
}

export const CAT_FRAMES = [
  ['walk', 4],
  ['climb', 2],
  ['jump', 2],
  ['sit', 2],
  ['sleep', 2],
  ['eat', 2],
  ['drink', 2],
  ['wash', 2],
  ['stretch', 1],
  ['play', 2],
  ['gaze', 2],
  ['climbOver', 3],
  ['walkUp', 4],
  ['walkDown', 4],
] as const;

export const catCells = (draw: typeof drawCat): Cell[] =>
  CAT_FRAMES.flatMap(([pose, steps]) =>
    Array.from({ length: steps }, (_, step) => ({
      frame: { left: 0, top: 0, width: 33, height: 28 },
      draw: (p: Picture) => draw(p, 16, 28, { pose, step }),
    })),
  );

export const cornerCells = (sign: typeof drawFishSign, corner: typeof drawCatCorner): Cell[] =>
  ([0, 1, 2] as const).map((food) => ({
    frame: { left: 42, top: 122, width: 24, height: 28 },
    draw: (p) => {
      sign(p);
      corner(p, { food, water: food > 0 });
    },
  }));

export const STEAM_LEANS = [-6, -3, 0, 3, 6] as const;

export const steamCells = (draw: typeof drawHotSteam): Cell[] =>
  ([2, 1] as const).flatMap((heat) =>
    STEAM_LEANS.flatMap((lean) =>
      [0, 1, 2, 3].map((step) => ({
        frame: { left: 0, top: 0, width: 24, height: 16 },
        draw: (p: Picture) => draw(p, 12, 15, step, heat, lean),
      })),
    ),
  );

export interface Things {
  drawKettle: typeof drawKettle;
  drawRecord: typeof drawRecord;
  drawNotes: typeof drawNotes;
  drawScreen: typeof drawScreen;
  drawShootingStar: typeof drawShootingStar;
}

export function thingCells(things: Things): Cell[] {
  const kettle = { left: 74, top: 108, width: 24, height: 28 };
  const music = { left: 44, top: 150, width: 66, height: 36 };
  const screen = { left: 380, top: 162, width: 26, height: 20 };
  const sky = { left: 382, top: 8, width: 74, height: 40 };
  const screens = [
    ['cat', 0],
    ['cat', 1],
    ['game', 0],
    ['game', 1],
    ['game', 2],
    ['game', 3],
    ['off', 0],
  ] as const;
  return [
    ...[0, 1, 2, 3].map((step) => ({
      frame: kettle,
      draw: (p: Picture) => things.drawKettle(p, { boiling: true, step }),
    })),
    { frame: kettle, draw: (p) => things.drawKettle(p, {}) },
    { frame: kettle, draw: (p) => things.drawKettle(p, { lifted: true }) },
    ...[0, 1, 2, 3].map((step) => ({
      frame: music,
      draw: (p: Picture) => {
        things.drawRecord(p, step);
        things.drawNotes(p, step);
      },
    })),
    ...screens.map(([what, step]) => ({
      frame: screen,
      draw: (p: Picture) => things.drawScreen(p, what, step),
    })),
    ...[0, 1, 2, 3, 4].map((step) => ({
      frame: sky,
      draw: (p: Picture) => things.drawShootingStar(p, step),
    })),
  ];
}
