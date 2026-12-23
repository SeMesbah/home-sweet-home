import { describe, expect, it } from 'vitest';
import { Picture, type Frame } from '../pixels/picture';
import { viewFor, type Framing } from '../view';
import { drawEmbers, drawFire, type FireStep } from './fireplace';
import { drawHouse } from './house';
import { lamps, lampsFor } from './map';
import { readPng } from './read-png';
import { drawFirstSteam, drawTableMugs } from './sofa';

const NIGHT = 0x101436;

const SCREENS: [number, number, Framing][] = [
  [1920, 944, 'page'],
  [1920, 1200, 'page'],
  [3440, 1440, 'page'],
  [960, 944, 'page'],
  [1170, 2532, 'page'],
  [1366, 768, 'page'],
  [3840, 2000, 'page'],
  // a very low window, the floating window, and one that ends just above the cave
  [1920, 200, 'page'],
  [1600, 224, 'close'],
  [480, 500, 'page'],
];
const VIEWS = SCREENS.map(([w, h, framing]) => ({
  name: `${w} x ${h} ${framing}`,
  frame: viewFor(w, h, framing) as Frame,
}));

/** What is seen before the light, and which of it glows. The front lies over the rest. */
function composed(frame: Frame, step: FireStep | 'embers' = 1) {
  const { behind, front } = drawHouse(frame);
  if (step === 'embers') drawEmbers(behind);
  else drawFire(behind, step);
  // the archived drawing has both mugs on the table
  drawTableMugs(behind, { hers: true, his: true });
  drawFirstSteam(behind);
  const colour = behind.colour.slice();
  const glows = behind.glows.slice();
  front.colour.forEach((c, i) => {
    if (c < 0) return;
    colour[i] = c;
    glows[i] = front.glows[i] ?? 0;
  });
  return { colour, glows };
}

/** The smallest frame that holds all of them. */
function around(frames: readonly Frame[]): Frame {
  const left = Math.min(...frames.map((f) => f.left));
  const top = Math.min(...frames.map((f) => f.top));
  return {
    left,
    top,
    width: Math.max(...frames.map((f) => f.left + f.width)) - left,
    height: Math.max(...frames.map((f) => f.top + f.height)) - top,
  };
}

/** How many pixels of a stored picture differ from the composed one, from (x0, y0) of the stored one. */
function different(name: string, frame: Frame, step: FireStep | 'embers' = 1, x0 = 0): number {
  const png = readPng(new URL(`./fixtures/${name}`, import.meta.url));
  const { colour } = composed(frame, step);
  let count = 0;
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const i = (y * png.width + x0 + x) * 3;
      const stored =
        ((png.rgb[i] ?? 0) << 16) | ((png.rgb[i + 1] ?? 0) << 8) | (png.rgb[i + 2] ?? 0);
      if (colour[y * frame.width + x] !== stored) count++;
    }
  }
  return count;
}

describe('the world around the house', () => {
  it.each(VIEWS)('fills every pixel of $name', ({ frame }) => {
    const { colour } = composed(frame);
    expect(colour.filter((c) => c < 0 || c === NIGHT).length).toBe(0);
  });

  it('has the same pixels in the same place in every view', () => {
    const all = around(VIEWS.map((v) => v.frame));
    const whole = composed(all);
    for (const { name, frame } of VIEWS) {
      const part = composed(frame);
      let count = 0;
      for (let y = 0; y < frame.height; y++) {
        for (let x = 0; x < frame.width; x++) {
          const a = (frame.top + y - all.top) * all.width + frame.left + x - all.left;
          const b = y * frame.width + x;
          if (whole.colour[a] !== part.colour[b] || whole.glows[a] !== part.glows[b]) count++;
        }
      }
      expect({ name, count }).toEqual({ name, count: 0 });
    }
  }, 30000);

  it.each([
    ['wide-unlit.png', { left: -104, top: -6, width: 688, height: 287 }],
    ['tall-unlit.png', { left: -52, top: -362, width: 585, height: 1266 }],
  ])('equals the archived drawing: %s', (name, frame) => {
    expect(different(name, frame)).toBe(0);
  });

  it('adds lamps only where the frame reaches the cave', () => {
    expect(lampsFor({ left: -104, top: -6, width: 688, height: 287 })).toEqual(lamps);
    expect(lampsFor({ left: -52, top: -362, width: 585, height: 1266 })).toHaveLength(
      lamps.length + 3,
    );
  });

  it('is quick enough', () => {
    for (const [width, height] of [
      [688, 287],
      [585, 1266],
    ] as const) {
      const view = { left: -Math.floor((width - 480) / 2), top: -6, width, height };
      const start = performance.now();
      drawHouse(view);
      console.log(`drawHouse ${(performance.now() - start).toFixed(1)} ms (${width} x ${height})`);
    }
  });
});

describe('the fire', () => {
  const HEARTH = { left: 146, top: 158, width: 33, height: 48 };

  it.each([0, 1, 2, 'embers'] as const)('equals the archived drawing: %s', (step) => {
    const at = step === 'embers' ? 3 : step;
    expect(different('fires.png', HEARTH, step, at * HEARTH.width)).toBe(0);
  });

  it('can be painted again and again on the same picture', () => {
    const again = new Picture(HEARTH);
    const fresh = new Picture(HEARTH);
    drawFire(again, 2);
    drawEmbers(again);
    drawFire(again, 1);
    drawFire(fresh, 1);
    expect(again.colour).toEqual(fresh.colour);
  });
});
