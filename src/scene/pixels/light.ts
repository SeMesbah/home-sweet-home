/** Lighting of pixel pictures, kept apart from the drawing. No browser code. */

import { GLOW, dither, type Colour, type Frame, type Picture } from './picture';

export interface Lamp {
  room: string;
  name: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: Colour;
  power: number;
  /** [radius, power, radius from top to bottom]: a coloured haze laid over the lit picture. */
  bloom?: readonly [number, number, number?];
  /** Colour of the haze, if it is not `color`. */
  glow?: Colour;
  /**
   * Light through a window instead of a pool: `width` wide at the top of the lamp's box, where it is
   * faint, and moved by `shift` at its lower edge. It must stay inside x � rx and y � ry.
   */
  beam?: { left: number; width: number; shift: number };
}

/** `strength` from 0 to 1 dims the lamp and its haze. Without it the lamp is fully on. */
export type LitLamp = Lamp & { strength?: number };

/** Colour of the darkness, 0 to 1 per channel. */
export type Ambient = readonly [number, number, number];

const BANDS = 7;
const MOST_LIGHT = 1.7;

/**
 * Calls `at` for every pixel of the frame inside the ellipse. The falloff is cut into bands and
 * dithered, which gives the soft stepped pools of light of good pixel art.
 */
function pool(
  frame: Frame,
  { x, y }: Lamp,
  rx: number,
  ry: number,
  curve: number,
  bands: number,
  at: (index: number, q: number) => void,
): void {
  const endY = Math.min(y + ry, frame.top + frame.height - 1);
  const endX = Math.min(x + rx, frame.left + frame.width - 1);
  for (let j = Math.max(Math.floor(y - ry), frame.top); j <= endY; j++) {
    for (let i = Math.max(Math.floor(x - rx), frame.left); i <= endX; i++) {
      const d = Math.hypot((i - x) / rx, (j - y) / ry);
      if (d >= 1) continue;
      const f = (1 - d) ** curve * bands;
      const q = (Math.floor(f) + (f % 1 > dither(i, j) ? 1 : 0)) / bands;
      at(((j - frame.top) * frame.width + (i - frame.left)) * 3, q);
    }
  }
}

/** The slanting light of a window, in dithered bands like the pools. */
function shaft(frame: Frame, { y, ry, beam }: Lamp, at: (index: number, q: number) => void): void {
  if (!beam) return;
  const top = Math.round(y - ry);
  const rows = Math.round(ry * 2);
  for (let j = Math.max(top, frame.top); j < Math.min(top + rows, frame.top + frame.height); j++) {
    const down = (j - top) / rows;
    const from = beam.left + Math.round(beam.shift * down);
    for (let i = from; i < from + beam.width; i++) {
      if (i < frame.left || i >= frame.left + frame.width) continue;
      const rim = Math.min(1, (Math.min(i - from, from + beam.width - 1 - i) + 1) / 4);
      const f = (0.25 + 0.75 * down) * rim * BANDS;
      const q = (Math.floor(f) + (f % 1 > dither(i, j) ? 1 : 0)) / BANDS;
      at(((j - frame.top) * frame.width + (i - frame.left)) * 3, q);
    }
  }
}

const channels = (colour: Colour) =>
  [(colour >> 16) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255] as const;

export class LightMap {
  readonly frame: Frame;
  /** Three numbers per pixel: what each colour channel is multiplied by. */
  readonly light: Float32Array;
  /** Three numbers per pixel: how much of the way to white stays after all haze. */
  readonly haze: Float32Array;

  constructor(frame: Frame, ambient: Ambient, lamps: readonly LitLamp[]) {
    this.frame = { ...frame };
    const size = frame.width * frame.height * 3;
    const light = new Float32Array(size);
    const haze = new Float32Array(size).fill(1);
    for (let i = 0; i < size; i += 3) {
      light[i] = ambient[0];
      light[i + 1] = ambient[1];
      light[i + 2] = ambient[2];
    }
    for (const lamp of lamps) {
      const strength = lamp.strength ?? 1;
      const power = lamp.power * strength;
      if (power !== 0) {
        const [r, g, b] = channels(lamp.color);
        const add = (i: number, q: number) => {
          light[i] = (light[i] ?? 0) + r * q * power;
          light[i + 1] = (light[i + 1] ?? 0) + g * q * power;
          light[i + 2] = (light[i + 2] ?? 0) + b * q * power;
        };
        if (lamp.beam) shaft(frame, lamp, add);
        else pool(frame, lamp, lamp.rx, lamp.ry, 1.3, BANDS, add);
      }
      if (!lamp.bloom) continue;
      const [radius, bloomPower, radiusY = radius] = lamp.bloom;
      const thick = bloomPower * strength;
      if (thick === 0) continue;
      const [r, g, b] = channels(lamp.glow ?? lamp.color);
      pool(frame, lamp, radius, radiusY, 1.6, radius < 8 ? 3 : 5, (i, q) => {
        haze[i] = (haze[i] ?? 1) * (1 - r * q * thick);
        haze[i + 1] = (haze[i + 1] ?? 1) * (1 - g * q * thick);
        haze[i + 2] = (haze[i + 2] ?? 1) * (1 - b * q * thick);
      });
    }
    for (let i = 0; i < size; i++) {
      if ((light[i] ?? 0) > MOST_LIGHT) light[i] = MOST_LIGHT;
    }
    this.light = light;
    this.haze = haze;
  }
}

/** A light for people and the cat alone. */
export interface FigureLight {
  light: Float32Array;
  /** What stays of each colour afterwards. Darkening the light instead would redden bright skin. */
  kept: Ambient;
}

/**
 * Writes the lit picture as RGBA into `out`, which covers the whole frame. The layers lie on top of
 * each other in the order given; layers and map share one frame. With `area` (world coordinates)
 * only that part of `out` is written.
 */
export function develop(
  layers: readonly Picture[],
  map: LightMap & { figures?: FigureLight | undefined },
  out: Uint8ClampedArray,
  area: Frame = map.frame,
): void {
  const { left, top, width, height } = map.frame;
  const x0 = Math.max(0, area.left - left);
  const x1 = Math.min(width, area.left + area.width - left);
  const y1 = Math.min(height, area.top + area.height - top);
  const { light, haze, figures } = map;
  for (let y = Math.max(0, area.top - top); y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * width + x;
      let colour = 0;
      let glows = 0;
      for (let n = layers.length - 1; n >= 0; n--) {
        const layer = layers[n] as Picture;
        const c = layer.colour[i] as number;
        if (c < 0) continue;
        colour = c;
        glows = layer.glows[i] as number;
        break;
      }
      const own = glows === GLOW.figure ? figures : undefined;
      const by = own?.light ?? light;
      for (let k = 0; k < 3; k++) {
        let v = (colour >> (16 - k * 8)) & 255;
        if (!glows || glows === GLOW.figure) v = Math.min(255, v * (by[i * 3 + k] as number));
        if (own) v *= own.kept[k] as number;
        out[i * 4 + k] = 255 - (255 - v) * (haze[i * 3 + k] as number);
      }
      out[i * 4 + 3] = 255;
    }
  }
}
