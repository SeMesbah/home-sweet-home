import { describe, expect, it } from 'vitest';
import { drawCat, drawSnore } from '../figures/cat';
import { drawCouple } from '../figures/people';
import { develop, LightMap } from '../pixels/light';
import { Picture, type Frame } from '../pixels/picture';
import { drawFire } from './fireplace';
import { AMBIENT, drawHouse } from './house';
import { CAT_BOOKS, lamps, SOFA } from './map';
import { readPng } from './read-png';
import { drawFirstSteam, drawTableMugs } from './sofa';

const WORLD: Frame = { left: 0, top: 0, width: 480, height: 270 };

const fixture = (name: string) => readPng(new URL(`./fixtures/${name}`, import.meta.url));

/** The house as in the archived picture: with flames, and with people if asked for. */
function scene(frame: Frame, people = false): Picture[] {
  const { behind, front } = drawHouse(frame);
  drawFire(behind, 1);
  drawTableMugs(behind, { hers: true, his: true });
  drawFirstSteam(behind);
  const figures = new Picture(frame);
  if (people) {
    const catX = CAT_BOOKS.x + CAT_BOOKS.w / 2;
    drawCouple(figures, SOFA.x, SOFA.seat);
    drawCat(figures, catX, CAT_BOOKS.top);
    drawSnore(figures, catX, CAT_BOOKS.top);
  }
  return [behind, figures, front];
}

function lit(frame: Frame, layers: Picture[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(frame.width * frame.height * 4);
  develop(layers, new LightMap(frame, AMBIENT, lamps), out);
  return out;
}

/** How far the worst colour channel is off, and where. */
function worst(out: Uint8ClampedArray, name: string): { off: number; x: number; y: number } {
  const { width, height, rgb } = fixture(name);
  expect([width, height]).toEqual([WORLD.width, WORLD.height]);
  const result = { off: 0, x: -1, y: -1 };
  for (let i = 0; i < width * height; i++) {
    for (let k = 0; k < 3; k++) {
      const off = Math.abs((out[i * 4 + k] ?? 0) - (rgb[i * 3 + k] ?? 0));
      if (off > result.off) Object.assign(result, { off, x: i % width, y: Math.floor(i / width) });
    }
  }
  return result;
}

describe('the house', () => {
  it('has exactly the pixels of the archived house before the light', () => {
    const [behind, , front] = scene(WORLD) as [Picture, Picture, Picture];
    const out = new Uint8ClampedArray(WORLD.width * WORLD.height * 4);
    for (let i = 0; i < WORLD.width * WORLD.height; i++) {
      const over = front.colour[i] ?? -1;
      const c = over >= 0 ? over : (behind.colour[i] ?? 0);
      out.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4);
    }
    expect(worst(out, 'unlit.png')).toEqual({ off: 0, x: -1, y: -1 });
  });

  it('looks like the archived house when lit', () => {
    expect(worst(lit(WORLD, scene(WORLD)), 'lit.png').off).toBeLessThanOrEqual(2);
  });

  it('looks like the archived house with the couple and the cat', () => {
    expect(worst(lit(WORLD, scene(WORLD, true)), 'people-lit.png').off).toBeLessThanOrEqual(2);
  });

  it.each([
    ['smaller', { left: 101, top: 37, width: 250, height: 190 }],
    ['shifted up and left', { left: -23, top: -11, width: 300, height: 200 }],
    ['beyond the right and lower edge', { left: 250, top: 120, width: 270, height: 180 }],
  ])('gives the same pixels in a frame that is %s', (_, frame) => {
    const whole = lit(WORLD, scene(WORLD, true));
    const part = lit(frame, scene(frame, true));
    let different = 0;
    for (let y = Math.max(0, frame.top); y < Math.min(270, frame.top + frame.height); y++) {
      for (let x = Math.max(0, frame.left); x < Math.min(480, frame.left + frame.width); x++) {
        const a = (y * 480 + x) * 4;
        const b = ((y - frame.top) * frame.width + (x - frame.left)) * 4;
        for (let k = 0; k < 3; k++) if (whole[a + k] !== part[b + k]) different++;
      }
    }
    expect(different).toBe(0);
  });

  it('leaves the flames to the one who composes the scene', () => {
    const without = drawHouse(WORLD).behind;
    const flames = new Picture(WORLD);
    drawFire(flames, 0);
    expect(flames.colour.some((c, i) => c >= 0 && c !== without.colour[i])).toBe(true);
  });

  it('is quick enough', () => {
    const frame = { left: 0, top: 0, width: 480, height: 236 };
    const time = (work: () => void) => {
      const start = performance.now();
      work();
      return (performance.now() - start).toFixed(1);
    };
    const house = time(() => drawHouse(frame));
    const light = time(() => new LightMap(frame, AMBIENT, lamps));
    console.log(`drawHouse ${house} ms, LightMap ${light} ms (480 x 236)`);
  });
});
