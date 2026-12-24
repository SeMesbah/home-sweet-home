/**
 * Rain and snow in motion. They fall in front of everything that is open to the sky, and behind the
 * glass of the windows; never inside a room. Drawn onto the finished picture, so it costs little.
 */

import { seededRandom } from '../../core/random';
import type { Outside } from '../mood';
import { GLOW, type Colour, type Frame, type Picture } from '../pixels/picture';
import { kindAt, landings } from './open-air';

/** Where it may be drawn. */
const OPEN = 1;
const PANE = 2;

interface Stream {
  x: number;
  /** Rows between two drops of the stream. */
  every: number;
  from: number;
  speed: number;
  /** Drawn while this is below the density. */
  rank: number;
  near: boolean;
  long: number;
  sway: number;
}

const KINDS = {
  rain: { spacing: 5, every: 64, more: 70, slant: 0.24 },
  snow: { spacing: 3, every: 44, more: 46, slant: 0 },
} as const;

/** [near, far]: colour, and how much of it is laid over the picture. */
const TINTS: Record<
  'rain' | 'snow',
  Record<'dark' | 'bright', readonly [Colour, number, Colour, number]>
> = {
  rain: {
    dark: [0xa8bce8, 0.42, 0x8498c8, 0.26],
    bright: [0xf6fbff, 0.52, 0xe4eef6, 0.32],
  },
  snow: {
    dark: [0xf4f8ff, 0.95, 0xb4c4f0, 0.7],
    bright: [0xffffff, 1, 0xf4f8ff, 0.75],
  },
};

/** One splash at a time lands in each stretch of this many pixels. */
const STRETCH = 9;

const hash = (a: number, b: number) =>
  seededRandom((Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0);

export class Falling {
  private readonly where: Uint8Array;
  private readonly streams: Stream[] = [];
  private readonly kind: 'rain' | 'snow';
  private readonly tints: readonly [Colour, number, Colour, number];

  constructor(
    private readonly frame: Frame,
    { time, weather }: Outside,
    behind: Picture,
    front: Picture,
  ) {
    const { left, top, width, height } = frame;
    this.kind = weather === 'snow' ? 'snow' : 'rain';
    this.tints = TINTS[this.kind][time === 'night' || time === 'sunset' ? 'dark' : 'bright'];
    this.where = new Uint8Array(width * height);
    for (let i = 0, y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++, i++) {
        if (kindAt(x, y) === 'open') this.where[i] = OPEN;
        else if (behind.glows[i] === GLOW.pane && (front.colour[i] ?? -1) < 0) this.where[i] = PANE;
      }
    }
    const { spacing, every, more, slant } = KINDS[this.kind];
    const lean = Math.ceil(Math.abs(slant) * (Math.abs(top) + height)) + 16;
    for (let n = Math.floor((left - lean) / spacing); n * spacing < left + width + lean; n++) {
      const R = hash(n, this.kind === 'rain' ? 31 : 32);
      const near = R() < 0.42;
      this.streams.push({
        x: n * spacing + Math.floor(R() * spacing),
        every: every + Math.floor(R() * more),
        from: R() * 500,
        speed: (near ? 1 : 0.72) * (0.9 + R() * 0.2),
        rank: R(),
        near,
        long: near ? 5 + Math.floor(R() * 3) : 3 + Math.floor(R() * 2),
        sway: R() * 6.28,
      });
    }
  }

  /**
   * `fallen`: how many rows it has come down so far. `count`: the pictures so far, for the
   * splashes. `share`: from 0 to 1, how much of it there is.
   */
  draw(
    out: Uint8ClampedArray,
    moving: Picture,
    fallen: number,
    count: number,
    share: number,
  ): void {
    const { left, top, width, height } = this.frame;
    const { where } = this;
    const [nearTint, nearMuch, farTint, farMuch] = this.tints;
    const put = (x: number, y: number, tint: Colour, much: number) => {
      const i = x - left;
      const j = y - top;
      if (i < 0 || j < 0 || i >= width || j >= height) return;
      const n = j * width + i;
      const place = where[n];
      // whoever stands at the window is in front of the glass
      if (!place || (place === PANE && (moving.colour[n] as number) >= 0)) return;
      const at = n * 4;
      const r = out[at] as number;
      const g = out[at + 1] as number;
      const b = out[at + 2] as number;
      out[at] = r + ((tint >> 16) - r) * much;
      out[at + 1] = g + (((tint >> 8) & 255) - g) * much;
      out[at + 2] = b + ((tint & 255) - b) * much;
    };
    const { slant } = KINDS[this.kind];
    const snow = this.kind === 'snow';
    for (const { x, every, from, speed, rank, near, long, sway } of this.streams) {
      if (rank >= share) continue;
      const tint = near ? nearTint : farTint;
      const much = near ? nearMuch : farMuch;
      const way = from + fallen * speed;
      const turn = Math.floor(way / every);
      const down = way - turn * every;
      for (let m = Math.floor((top - long) / every) - 1; m * every + down < top + height; m++) {
        const y = Math.floor(m * every + down);
        // which drop this is, the same all the way down
        const id = m - turn;
        const aside = ((Math.imul(id, 2654435761) >>> 24) % 23) - 11;
        if (!snow) {
          for (let j = 0; j < long; j++) {
            put(x + aside - Math.floor((y + j) * slant), y + j, tint, much);
          }
          continue;
        }
        const wide = near ? 3.2 : 1.8;
        const sx = x + aside + Math.round(Math.sin(way / 13 + sway + id) * wide);
        put(sx, y, tint, much);
        if (!near || (id + x) % 2) continue;
        // the largest are two pixels wide and high
        put(sx + 1, y, tint, much);
        put(sx, y + 1, tint, much);
        put(sx + 1, y + 1, tint, much * 0.8);
      }
    }
    if (!snow) this.splashes(put, count, share);
  }

  /** A drop lands: a point, then two that spring aside, then two lower ones. */
  private splashes(
    put: (x: number, y: number, tint: Colour, much: number) => void,
    count: number,
    share: number,
  ): void {
    const { left, width } = this.frame;
    const [tint] = this.tints;
    // one place in every stretch of the world, whatever the view shows of it
    for (let n = Math.floor(left / STRETCH) - 1; n * STRETCH < left + width; n++) {
      const time = count + (Math.imul(n, 7) & 1023);
      const R = hash(n, 1000 + Math.floor(time / 4));
      if (R() >= share * 0.8) continue;
      const x = n * STRETCH + Math.floor(R() * STRETCH);
      const lands = landings(x);
      const y = lands[Math.floor(R() * lands.length)];
      if (y === undefined) continue;
      const step = time % 4;
      if (step === 0) put(x, y - 1, tint, 0.75);
      else if (step === 1) {
        put(x - 1, y - 2, tint, 0.7);
        put(x + 1, y - 2, tint, 0.7);
      } else if (step === 2) {
        put(x - 2, y - 1, tint, 0.5);
        put(x + 2, y - 1, tint, 0.5);
      }
    }
  }
}
