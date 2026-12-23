// Pixel drawing kit: pure Node, no browser. Every mock is 480x270 and saved 4x larger without smoothing.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
export const W = 480, H = 270;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const [p, q] = [rgb(a), rgb(b)]; return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const FONT = { ' ': '0000000000', '!': '00005f0000', "'": '0000070000', '-': '0808080808', '.': '0060600000', '/': '2010080402', '+': '08083e0808', '&': '3649562050', '>': '007f3e1c08', 0: '3e5149453e', 1: '00427f4000', 2: '7249494946', 3: '2141494d33', 4: '1814127f10', 5: '2745454539', 6: '3c4a494931', 7: '4121110907', 8: '3649494936', 9: '464949291e', ':': '0036360000', A: '7c1211127c', B: '7f49494936', C: '3e41414122', D: '7f4141413e', E: '7f49494941', F: '7f09090901', G: '3e41415173', H: '7f0808087f', I: '00417f4100', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f021c027f', N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '2649494932', T: '03017f0103', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0304780403', Z: '6159494d43' };

export class Picture {
  constructor(width = W, height = H, background = '#000000') { this.width = width; this.height = height; this.data = new Float32Array(width * height * 3); this.lit = new Uint8Array(width * height); this.emit = false; this.rect(0, 0, width, height, background); }
  /** One pixel. Out of range is ignored. */
  px(x, y, hex) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.width || y >= this.height || !hex) return; const i = y * this.width + x, c = rgb(hex); this.data.set(c, i * 3); this.lit[i] = this.emit ? 1 : 0; }
  get(x, y) { const i = (y * this.width + x) * 3; return '#' + [0, 1, 2].map((k) => Math.max(0, Math.min(255, Math.round(this.data[i + k]))).toString(16).padStart(2, '0')).join(''); }
  rect(x, y, w, h, hex) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, hex); }
  frame(x, y, w, h, hex) { this.rect(x, y, w, 1, hex); this.rect(x, y + h - 1, w, 1, hex); this.rect(x, y, 1, h, hex); this.rect(x + w - 1, y, 1, h, hex); }
  line(x0, y0, x1, y1, hex) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, hex); }
  ellipse(cx, cy, rx, ry, hex) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.px(x, y, hex); }
  /** Two colours dithered from top to bottom. */
  gradient(x, y, w, h, top, bottom, steps = 6) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (j / Math.max(1, h - 1)) * steps, b = BAYER[((y + j) % 4) * 4 + ((x + i) % 4)]; this.px(x + i, y + j, mix(top, bottom, Math.min(steps, Math.floor(t) + (t % 1 > b ? 1 : 0)) / steps)); } }
  /** rows: strings, one character per pixel. palette: {char: '#rrggbb'}. '.' and ' ' are see-through. */
  sprite(rows, palette, x, y, { flip = false } = {}) { rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.' && c !== ' ') { if (!palette[c]) throw new Error(`no colour for "${c}"`); this.px(x + (flip ? row.length - 1 - i : i), y + j, palette[c]); } })); }
  /** 5x7 capitals. size enlarges, gap is the space between letters. Returns the width. */
  text(message, x, y, hex, { size = 1, gap = 1, shadow } = {}) { if (shadow) this.text(message, x + size, y + size, shadow, { size, gap }); let at = x; for (const c of message.toUpperCase()) { const g = FONT[c]; if (!g) throw new Error(`no letter "${c}"`); for (let i = 0; i < 5; i++) { const col = parseInt(g.slice(i * 2, i * 2 + 2), 16); for (let j = 0; j < 7; j++) if (col & (1 << j)) this.rect(at + i * size, y + j * size, size, size, hex); } at += (5 + gap) * size; } return at - x - gap * size; }
  /** Everything drawn inside keeps its full colour when the picture is lit: neon, lamps, screens, flames. */
  glowing(draw) { const was = this.emit; this.emit = true; draw(); this.emit = was; }
  /**
   * Lights the picture. ambient: colour of the darkness, 0 to 1 per channel. Each light: {x, y, rx, ry, color, power}.
   * Falloff is cut into bands and dithered, which gives the soft stepped pools of light of good pixel art.
   */
  light(ambient, lights, bands = 7) { const ls = lights.map((l) => ({ ...l, c: rgb(l.color).map((v) => v / 255), ry: l.ry ?? l.rx, power: l.power ?? 1 })); for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) { const i = y * this.width + x; if (this.lit[i]) continue; const sum = [...ambient], b = BAYER[(y % 4) * 4 + (x % 4)]; for (const l of ls) { const d = Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry); if (d >= 1) continue; const f = (1 - d) ** 1.3 * bands, q = (Math.floor(f) + (f % 1 > b ? 1 : 0)) / bands; for (let k = 0; k < 3; k++) sum[k] += l.c[k] * q * l.power; } for (let k = 0; k < 3; k++) this.data[i * 3 + k] = Math.min(255, this.data[i * 3 + k] * Math.min(1.7, sum[k])); } }
  /** Coloured haze around a neon sign or lamp, laid over everything. */
  bloom(x, y, rx, ry, hex, power = 0.3, bands = 5) { const c = rgb(hex); for (let j = Math.floor(y - ry); j <= y + ry; j++) for (let i = Math.floor(x - rx); i <= x + rx; i++) { if (i < 0 || j < 0 || i >= this.width || j >= this.height) continue; const d = Math.hypot((i - x) / rx, (j - y) / ry); if (d >= 1) continue; const f = (1 - d) ** 1.6 * bands, q = (Math.floor(f) + (f % 1 > BAYER[(j % 4) * 4 + (i % 4)] ? 1 : 0)) / bands, at = (j * this.width + i) * 3; for (let k = 0; k < 3; k++) { const v = this.data[at + k]; this.data[at + k] = v + (255 - v) * (c[k] / 255) * q * power; } } }
  save(path, scale = 4) { const w = this.width * scale, h = this.height * scale, raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (Math.floor(y / scale) * this.width + Math.floor(x / scale)) * 3, t = y * (w * 3 + 1) + 1 + x * 3; for (let k = 0; k < 3; k++) raw[t + k] = Math.max(0, Math.min(255, Math.round(this.data[s + k]))); } const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); const crc = (b) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; const chunk = (type, body) => { const d = Buffer.concat([Buffer.from(type), body]), o = Buffer.alloc(d.length + 8); o.writeUInt32BE(body.length, 0); d.copy(o, 4); o.writeUInt32BE(crc(d), d.length + 4); return o; }; const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); }
  /** A cut-out, enlarged, to check details: crop(path, x, y, w, h, scale). */
  crop(path, x, y, w, h, scale = 10) { const p = new Picture(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (x + i < this.width && y + j < this.height) p.px(i, j, this.get(x + i, y + j)); p.save(path, scale); }
}

/** The timer and the corner buttons: the same in all five pictures. Draw last, after the lighting. Only the colours change. */
export function hud(p, { panel = '#15152a', edge = '#05050d', line = '#4a4a78', ink = '#fff1d0', accent = '#ffc24a' } = {}) {
  const box = (x, y, w, h, fill = panel) => { p.rect(x + 1, y, w - 2, h, edge); p.rect(x, y + 1, w, h - 2, edge); p.rect(x + 1, y + 1, w - 2, h - 2, line); p.rect(x + 2, y + 2, w - 4, h - 4, fill); };
  const button = (label, x, y, w, on = false) => { box(x, y, w, 15, on ? accent : panel); p.text(label, x + Math.round((w - label.length * 6 + 1) / 2), y + 4, on ? edge : ink); };
  p.glowing(() => {
    button('MENU', 376, 8, 36, true); button('SETTINGS', 416, 8, 56);
    box(160, 224, 160, 40);
    p.text('FOCUS', 170, 231, accent); p.text('ROUND 2/4', 170, 247, ink);
    p.text('24:10', 236, 230, ink, { size: 2, gap: 1 }); p.rect(236, 251, 74, 4, edge); p.rect(237, 252, 26, 2, accent);
  });
}
