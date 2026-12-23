// A Picture that shows any part of the world. All drawing keeps using world coordinates (the house is 0..480 x 0..270);
// only the given frame is painted. Dither patterns follow the world, so the same place looks the same in every view.
import { mix, Picture, rgb } from './kit.mjs';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Dither threshold of a world pixel. & 3 also works left of and above zero. */
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const colours = new Map();
/** Colour as [r, g, b], every hex text is read only once. */
export const ink = (hex) => { let c = colours.get(hex); if (!c) colours.set(hex, (c = rgb(hex))); return c; };

export class WidePicture extends Picture {
  /** frame: {left, top, width, height} in world pixels, whole numbers. */
  constructor(frame, background = '#000000') {
    super(0, 0); const { left, top, width, height } = frame;
    Object.assign(this, { left, top, width, height, clip: null, data: new Float32Array(width * height * 3), lit: new Uint8Array(width * height) });
    this.rect(left, top, width, height, background);
  }
  px(x, y, hex) { if (hex) this.put(Math.round(x), Math.round(y), ink(hex)); }
  /** One whole world pixel in an [r, g, b] colour. */
  put(x, y, c) {
    const k = this.clip; if (k && (x < k.left || y < k.top || x >= k.right || y >= k.bottom)) return;
    const i = x - this.left, j = y - this.top; if (!(i >= 0 && j >= 0 && i < this.width && j < this.height)) return;
    const at = j * this.width + i, d = this.data; d[at * 3] = c[0]; d[at * 3 + 1] = c[1]; d[at * 3 + 2] = c[2]; this.lit[at] = this.emit ? 1 : 0;
  }
  get(x, y) { const i = x - this.left, j = y - this.top; return i >= 0 && j >= 0 && i < this.width && j < this.height ? super.get(i, j) : '#000000'; }
  /** Draws with everything outside the given world rectangle left untouched. Missing sides are open. */
  clipped({ left = -Infinity, top = -Infinity, right = Infinity, bottom = Infinity }, draw) { const was = this.clip; this.clip = { left, top, right, bottom }; draw(); this.clip = was; }
  gradient(x, y, w, h, top, bottom, steps = 6) {
    const step = Array.from({ length: steps + 1 }, (_, i) => ink(mix(top, bottom, i / steps)));
    for (let j = Math.max(0, this.top - y); j < Math.min(h, this.top + this.height - y); j++) { const t = (j / Math.max(1, h - 1)) * steps, k = Math.floor(t); for (let i = Math.max(0, this.left - x); i < Math.min(w, this.left + this.width - x); i++) this.put(x + i, y + j, step[Math.min(steps, k + (t % 1 > dither(x + i, y + j) ? 1 : 0))]); }
  }
  /** Same sums in the same order as Picture.light, but every light only visits the pixels it reaches. */
  light(ambient, lights, bands = 7) {
    const { width: w, height: h, left, top, data, lit } = this, sum = new Float64Array(w * h * 3); for (let i = 0; i < sum.length; i++) sum[i] = ambient[i % 3];
    for (const l of lights) {
      const c = ink(l.color).map((v) => v / 255), ry = l.ry ?? l.rx, power = l.power ?? 1; if (!power) continue;
      for (let y = Math.max(top, Math.ceil(l.y - ry)); y <= Math.min(top + h - 1, l.y + ry); y++) for (let x = Math.max(left, Math.ceil(l.x - l.rx)); x <= Math.min(left + w - 1, l.x + l.rx); x++) {
        const at = (y - top) * w + x - left; if (lit[at]) continue; const d = Math.hypot((x - l.x) / l.rx, (y - l.y) / ry); if (d >= 1) continue;
        const f = (1 - d) ** 1.3 * bands, q = (Math.floor(f) + (f % 1 > dither(x, y) ? 1 : 0)) / bands; for (let k = 0; k < 3; k++) sum[at * 3 + k] += c[k] * q * power;
      }
    }
    for (let at = 0; at < lit.length; at++) if (!lit[at]) for (let k = at * 3; k < at * 3 + 3; k++) data[k] = Math.min(255, data[k] * Math.min(1.7, sum[k]));
  }
  bloom(x, y, rx, ry, hex, power = 0.3, bands = 5) {
    const c = ink(hex), { width: w, height: h, left, top, data } = this;
    for (let j = Math.max(top, Math.floor(y - ry)); j <= Math.min(top + h - 1, y + ry); j++) for (let i = Math.max(left, Math.floor(x - rx)); i <= Math.min(left + w - 1, x + rx); i++) {
      const d = Math.hypot((i - x) / rx, (j - y) / ry); if (d >= 1) continue;
      const f = (1 - d) ** 1.6 * bands, q = (Math.floor(f) + (f % 1 > dither(i, j) ? 1 : 0)) / bands, at = ((j - top) * w + i - left) * 3; for (let k = 0; k < 3; k++) { const v = data[at + k]; data[at + k] = v + (255 - v) * (c[k] / 255) * q * power; }
    }
  }
  /** Cut-out by world coordinates, enlarged. */
  crop(path, x, y, w, h, scale = 10) { const p = new Picture(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.px(i, j, this.get(x + i, y + j)); p.save(path, scale); }
}
/** The part of the world a window shows: the house in the middle, spare height 35% above and 65% below. */
export function frameFor(width, height) { const spare = Math.max(0, height - 270); return { left: -Math.floor(Math.max(0, width - 480) / 2), top: -Math.round(spare * 0.35), width, height }; }
