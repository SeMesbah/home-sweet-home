// Draws the app icon, our storybook house at night, and writes it in every size that phones and computers ask for.
// Run: node scripts/icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const SIZE = 32;
const folder = new URL('../public/', import.meta.url);

// The colours of the house, as in src/scene/house/base.ts.
const O = 0x1b0c1c;
const wood = [0x2a1420, 0x44212a, 0x63322f, 0x8a4e36, 0xb8743f];
const tile = [0x2a1438, 0x46204a, 0x66305a, 0x8c4668, 0xb86c78];
const brick = [0x3c1c2c, 0x6c2e34, 0x8e4438, 0xb46a48];
const light = [0xf09a3c, 0xffc46b, 0xffe09a, 0xfff6d2];
const sky = [0x141a44, 0x1b2456, 0x26316a, 0x33407c];
const ground = [0x0d1a2c, 0x1e4048, 0x2f5c56];

const picture = new Map();
const px = (x, y, colour) => picture.set(y * SIZE + x, colour);
const rect = (x, y, w, h, colour) => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, colour);
};

function drawHouse() {
  [0, 8, 15, 21].forEach((y, i) => rect(0, y, SIZE, SIZE - y, sky[i]));
  for (const [x, y] of [
    [3, 3],
    [29, 13],
    [2, 13],
    [21, 2],
  ]) {
    px(x, y, 0xdfe6ff);
  }
  // the moon
  rect(25, 3, 3, 5, 0xffeec0);
  rect(24, 4, 5, 3, 0xffeec0);
  px(26, 5, 0xe8cf9c);

  rect(0, 28, SIZE, 4, ground[1]);
  rect(0, 28, SIZE, 1, ground[2]);
  rect(0, 31, SIZE, 1, ground[0]);

  // the chimney, half behind the roof
  rect(6, 4, 6, 10, O);
  rect(7, 5, 4, 1, brick[3]);
  rect(7, 6, 4, 8, brick[2]);
  rect(7, 8, 4, 1, brick[1]);
  rect(7, 11, 4, 1, brick[1]);

  // the wall between its two posts
  rect(5, 16, 22, 13, O);
  rect(6, 17, 20, 11, wood[2]);
  for (const x of [6, 24]) {
    rect(x, 17, 2, 11, wood[3]);
    rect(x, 17, 1, 11, wood[4]);
  }
  rect(6, 27, 20, 1, wood[1]);

  // the roof: steep at the top and flatter at the eaves, with the boards of the attic under it
  for (let x = 1; x < 31; x++) {
    const away = Math.floor(Math.abs(x - 15.5));
    const top = Math.round(3 + 12.5 * (away / 14) ** 1.12);
    if (away < 10) rect(x, top + 7, 1, Math.max(0, 10 - top), x % 3 ? wood[2] : wood[1]);
    rect(x, top, 1, 7, O);
    if (away === 14) continue;
    rect(x, top + 1, 1, 1, tile[4]);
    rect(x, top + 2, 1, 2, tile[3]);
    rect(x, top + 4, 1, 1, tile[2]);
    rect(x, top + 5, 1, 1, wood[4]);
  }

  // the window, with the fire behind it
  rect(11, 13, 10, 1, O);
  rect(10, 14, 12, 1, O);
  rect(9, 15, 14, 12, O);
  rect(12, 14, 8, 1, wood[4]);
  rect(10, 15, 12, 11, wood[4]);
  rect(12, 15, 8, 1, light[2]);
  rect(11, 16, 10, 10, light[1]);
  rect(11, 16, 10, 3, light[2]);
  rect(12, 16, 3, 2, light[3]);
  rect(11, 24, 10, 2, light[0]);
  rect(15, 15, 2, 11, wood[3]);
  rect(11, 20, 10, 1, wood[3]);
  rect(9, 26, 14, 1, wood[4]);

  // its light on the grass
  rect(9, 29, 14, 1, 0x8a7a4a);
  rect(12, 30, 8, 1, 0x5c6a4c);
}

/** The house enlarged `scale` times in the middle; sky and grass go on to the edges. */
function pixels(size, scale) {
  const border = (size - SIZE * scale) / 2;
  if (!Number.isInteger(border) || border < 0) throw new Error(`no even border at ${size}`);
  const at = (i) => Math.floor((i - border) / scale);
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = Math.min(SIZE - 1, Math.max(0, at(y)));
      // Beyond the drawing there is only what its outermost column shows.
      const column = Math.min(SIZE - 1, Math.max(0, at(x)));
      raw.writeUIntBE(picture.get(row * SIZE + column), y * (size * 3 + 1) + 1 + x * 3, 3);
    }
  }
  return raw;
}

function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** 8 bit RGB, so nothing is transparent. */
function png(size, scale) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(pixels(size, scale), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** One path for each colour, made of the horizontal runs of its pixels. */
function svg() {
  const paths = new Map();
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE;) {
      const colour = picture.get(y * SIZE + x);
      let end = x + 1;
      while (end < SIZE && picture.get(y * SIZE + end) === colour) end++;
      paths.set(colour, `${paths.get(colour) ?? ''}M${x} ${y}h${end - x}v1H${x}z`);
      x = end;
    }
  }
  const drawn = [...paths].map(
    ([colour, d]) => `<path fill="#${colour.toString(16).padStart(6, '0')}" d="${d}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" shape-rendering="crispEdges">${drawn.join('')}</svg>\n`;
}

drawHouse();
mkdirSync(new URL('icons/', folder), { recursive: true });
const write = (name, data) => {
  writeFileSync(new URL(name, folder), data);
  console.log(`wrote public/${name}`);
};
write('favicon.svg', svg());
write('icons/icon-192.png', png(192, 6));
write('icons/icon-512.png', png(512, 16));
// Round icons cut the corners, so the house stays in the inner 80 percent.
write('icons/icon-maskable-512.png', png(512, 12));
write('icons/apple-touch-icon.png', png(180, 5));
