/** Pixel pictures drawn by code. No browser code: the app copies the finished pixels to a canvas. */

export { seededRandom as random } from '../../core/random';

/** 0xRRGGBB. */
export type Colour = number;

/** Which part of the world a picture shows. */
export interface Frame {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A rectangle of the world, given by its edges. */
interface Clip {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What keeps its full colour: lamps and flames, the open sky, and the sky behind a window. */
export const GLOW = { lamp: 1, sky: 2, pane: 3, figure: 4 } as const;

/** Ordered dithering: thresholds between 0 and 1 in a 4 x 4 pattern. */
const BAYER = Float64Array.from(
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  (v) => (v + 0.5) / 16,
);

/** The threshold at a place in the world. It works for negative numbers too. */
export function dither(x: number, y: number): number {
  return BAYER[((y & 3) << 2) | (x & 3)] ?? 0;
}

export function mix(a: Colour, b: Colour, t: number): Colour {
  const r = a >> 16;
  const g = (a >> 8) & 255;
  const bl = a & 255;
  return (
    (Math.round(r + ((b >> 16) - r) * t) << 16) |
    (Math.round(g + (((b >> 8) & 255) - g) * t) << 8) |
    Math.round(bl + ((b & 255) - bl) * t)
  );
}

/** All drawing calls take world coordinates and ignore what lies outside the frame. */
export class Picture {
  readonly frame: Frame;
  /** Row by row. -1 = nothing painted. */
  readonly colour: Int32Array;
  /**
   * Not 0 = this pixel keeps its full colour when the picture is lit; which kind it is: `GLOW`.
   * Only `figure` is lit too, by the light for people and the cat.
   */
  readonly glows: Uint8Array;
  private emit: number = 0;
  /** Drawing calls leave everything outside this untouched. Right and bottom are not included. */
  private clip: Clip = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };

  constructor(frame: Frame, background?: Colour) {
    this.frame = { ...frame };
    this.colour = new Int32Array(frame.width * frame.height).fill(background ?? -1);
    this.glows = new Uint8Array(frame.width * frame.height);
  }

  /** One pixel. */
  px(x: number, y: number, colour: Colour): void {
    const wx = Math.round(x);
    const wy = Math.round(y);
    const { clip } = this;
    if (wx < clip.left || wy < clip.top || wx >= clip.right || wy >= clip.bottom) return;
    const i = this.index(wx, wy);
    if (i < 0) return;
    this.colour[i] = colour;
    this.glows[i] = this.emit;
  }

  /** The colour at a place, -1 where nothing is painted or outside the frame. */
  get(x: number, y: number): Colour {
    const i = this.index(x, y);
    return i < 0 ? -1 : (this.colour[i] ?? -1);
  }

  rect(x: number, y: number, w: number, h: number, colour: Colour): void {
    const { left, top, width, height } = this.frame;
    const x0 = Math.round(x) - left;
    const y0 = Math.round(y) - top;
    const { clip } = this;
    const from = Math.max(0, x0, clip.left - left);
    const to = Math.min(width, x0 + Math.ceil(w), clip.right - left);
    const end = Math.min(height, y0 + Math.ceil(h), clip.bottom - top);
    if (from >= to) return;
    for (let row = Math.max(0, y0, clip.top - top); row < end; row++) {
      this.colour.fill(colour, row * width + from, row * width + to);
      this.glows.fill(this.emit, row * width + from, row * width + to);
    }
  }

  /** The one pixel wide edge of a rectangle. */
  outline(x: number, y: number, w: number, h: number, colour: Colour): void {
    this.rect(x, y, w, 1, colour);
    this.rect(x, y + h - 1, w, 1, colour);
    this.rect(x, y, 1, h, colour);
    this.rect(x + w - 1, y, 1, h, colour);
  }

  line(x0: number, y0: number, x1: number, y1: number, colour: Colour): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      this.px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, colour);
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, colour: Colour): void {
    const { left, top, width, height } = this.frame;
    const endY = Math.min(cy + ry, top + height - 1);
    const endX = Math.min(cx + rx, left + width - 1);
    for (let y = Math.max(Math.floor(cy - ry), top); y <= endY; y++) {
      for (let x = Math.max(Math.floor(cx - rx), left); x <= endX; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.px(x, y, colour);
      }
    }
  }

  /** Two colours dithered from top to bottom. */
  gradient(
    x: number,
    y: number,
    w: number,
    h: number,
    top: Colour,
    bottom: Colour,
    steps = 6,
  ): void {
    const shades = Array.from({ length: steps + 1 }, (_, k) => mix(top, bottom, k / steps));
    const frame = this.frame;
    const endJ = Math.min(h, frame.top + frame.height - y);
    const endI = Math.min(w, frame.left + frame.width - x);
    for (let j = Math.max(0, frame.top - y); j < endJ; j++) {
      const t = (j / Math.max(1, h - 1)) * steps;
      for (let i = Math.max(0, frame.left - x); i < endI; i++) {
        const step = Math.min(steps, Math.floor(t) + (t % 1 > dither(x + i, y + j) ? 1 : 0));
        this.px(x + i, y + j, shades[step] ?? bottom);
      }
    }
  }

  /** One character per pixel. '.' and ' ' are see-through. */
  sprite(
    rows: readonly string[],
    palette: Readonly<Record<string, Colour>>,
    x: number,
    y: number,
    { flip = false }: { flip?: boolean } = {},
  ): void {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = row.charAt(i);
        if (c === '.' || c === ' ') continue;
        const colour = palette[c];
        if (colour === undefined) throw new Error(`no colour for "${c}"`);
        this.px(x + (flip ? row.length - 1 - i : i), y + j, colour);
      }
    });
  }

  /** Draws with everything outside the area left untouched. Missing sides are open; clips nest. */
  clipped(area: Partial<Clip>, draw: () => void): void {
    const was = this.clip;
    this.clip = {
      left: Math.max(was.left, area.left ?? -Infinity),
      top: Math.max(was.top, area.top ?? -Infinity),
      right: Math.min(was.right, area.right ?? Infinity),
      bottom: Math.min(was.bottom, area.bottom ?? Infinity),
    };
    draw();
    this.clip = was;
  }

  /** Everything drawn inside keeps its full colour when lit: neon, lamps, screens, flames. */
  glowing(draw: () => void, kind: keyof typeof GLOW = 'lamp'): void {
    const was = this.emit;
    this.emit = GLOW[kind];
    draw();
    this.emit = was;
  }

  private index(x: number, y: number): number {
    const i = x - this.frame.left;
    const j = y - this.frame.top;
    if (i < 0 || j < 0 || i >= this.frame.width || j >= this.frame.height) return -1;
    return j * this.frame.width + i;
  }
}
