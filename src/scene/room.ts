import { seededRandom } from '../core/random';

import type { Mood } from './mood';

/** Flat drawing of the room, shown only when the browser cannot draw in 3D. */

type Draw = CanvasRenderingContext2D;

const box = (g: Draw, color: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};

function skyFor(hour: number): [string, string] {
  if (hour < 6 || hour >= 21) return ['#141a33', '#1f2a4d'];
  if (hour < 8 || hour >= 18) return ['#6b4a6e', '#e08a5b'];
  return ['#7fb4d6', '#b9d9e3'];
}

/** Everything that does not move, drawn once. */
export function paintRoom(g: Draw, hour: number): void {
  const random = seededRandom(11);
  box(g, '#4a3527', 0, 0, 320, 148);
  for (let y = 0; y < 148; y += 16) {
    box(g, '#3f2c20', 0, y + 15, 320, 1);
    for (let x = (y / 16) % 2 ? 24 : 0; x < 320; x += 48) box(g, '#3f2c20', x, y, 1, 15);
  }
  for (let x = 0; x < 320; x += 16) {
    box(g, x % 32 ? '#8a5f3c' : '#7d5535', x, 148, 16, 32);
    box(g, '#6b472b', x, 148, 1, 32);
  }
  box(g, '#a87a4d', 0, 148, 320, 2);

  box(g, '#6b472b', 16, 20, 96, 128);
  const covers = ['#9c4a3c', '#4f7a5b', '#4a6a8c', '#c79a4b', '#7a5a86', '#d8c6a0'];
  for (let y = 24; y < 144; y += 24) {
    box(g, '#2b1d14', 20, y, 88, 20);
    for (let x = 21; x < 104;) {
      const w = 3 + Math.floor(random() * 4);
      const h = 11 + Math.floor(random() * 7);
      if (random() > 0.12) {
        const cover = covers[Math.floor(random() * covers.length)] ?? '#9c4a3c';
        box(g, cover, x, y + 20 - h, w, h);
        box(g, 'rgba(255,240,210,0.35)', x, y + 23 - h, w, 1);
      }
      x += w + 1;
    }
  }

  const [top, bottom] = skyFor(hour);
  box(g, '#8a5f3c', 132, 32, 72, 60);
  box(g, top, 136, 36, 64, 28);
  box(g, bottom, 136, 64, 64, 24);
  if (hour < 6 || hour >= 21) {
    box(g, '#f3e6cf', 180, 42, 8, 8);
    for (const [x, y] of [
      [144, 44],
      [156, 56],
      [166, 41],
      [148, 70],
    ] as const)
      box(g, '#f3e6cf', x, y, 1, 1);
  }
  box(g, '#8a5f3c', 166, 36, 4, 52);
  box(g, '#8a5f3c', 136, 62, 64, 4);
  box(g, '#a87a4d', 128, 92, 80, 4);

  box(g, '#6f4038', 136, 154, 88, 14);
  box(g, '#c79a4b', 140, 157, 80, 1);
  box(g, '#c79a4b', 140, 164, 80, 1);

  box(g, '#5f7a5a', 146, 112, 44, 36);
  box(g, '#4f684b', 146, 132, 44, 16);
  box(g, '#6f8c69', 140, 124, 10, 24);
  box(g, '#6f8c69', 186, 124, 10, 24);
  box(g, '#2b1d14', 208, 96, 2, 52);
  box(g, '#2b1d14', 203, 146, 12, 2);

  for (let y = 68; y < 148; y += 8) {
    for (let x = 232 - ((y / 8) % 2) * 8; x < 304; x += 16) {
      const left = Math.max(x, 232);
      box(g, random() > 0.5 ? '#7c746c' : '#6e665f', left, y, Math.min(x + 15, 304) - left, 7);
    }
  }
  box(g, '#8a5f3c', 226, 62, 84, 7);
  box(g, '#17100b', 248, 104, 40, 44);
  box(g, '#5a3a22', 252, 141, 32, 5);
}

/** Lamp and fire. During focus the lamp is lit; during rest the fire takes over. */
export function paintLight(g: Draw, mood: Mood, frame: number): void {
  const lamp = mood === 'focus';
  box(g, lamp ? '#ffd58a' : '#8c7350', 201, 84, 16, 12);
  if (lamp) {
    g.fillStyle = 'rgba(255, 213, 138, 0.13)';
    g.beginPath();
    g.moveTo(201, 96);
    g.lineTo(217, 96);
    g.lineTo(238, 148);
    g.lineTo(150, 148);
    g.fill();
  }
  const height = mood === 'rest' ? 26 : 8;
  const random = seededRandom(Math.floor(frame / 3));
  for (let x = 254; x < 282; x += 4) {
    const centre = 1 - Math.abs(x + 2 - 268) / 18;
    const h = Math.round(height * centre * (0.7 + random() * 0.4));
    box(g, '#d9622b', x, 141 - h, 4, h);
    box(g, '#ffb454', x, 141 - Math.round(h * 0.55), 4, Math.round(h * 0.55));
  }
  if (mood === 'rest') box(g, 'rgba(255, 150, 70, 0.10)', 216, 90, 104, 90);
}
