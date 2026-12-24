/** Draws the house of public/favicon.svg as a Mac icon, in every size `iconutil` wants. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const HOUSE = 32;
/** Points per pixel and direction that are averaged, so that no edge is ragged. */
const FINE = 4;

function readHouse() {
  const svg = readFileSync(new URL('../../public/favicon.svg', import.meta.url), 'utf8');
  const house = new Uint32Array(HOUSE * HOUSE);
  for (const [, colour, runs] of svg.matchAll(/fill="#([0-9a-f]{6})" d="([^"]+)"/g)) {
    for (const [, x, y, length] of runs.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
      const from = Number(y) * HOUSE + Number(x);
      house.fill(parseInt(colour, 16), from, from + Number(length));
    }
  }
  return house;
}

/** macOS wants a rounded square with some room around it. The smallest sizes need every pixel. */
function drawing(house, size) {
  const width = size <= 64 ? size : (size * 13) / 16;
  const border = (size - width) / 2;
  const radius = width * 0.225;
  const inside = (x, y) => {
    const [dx, dy] = [x, y].map((v) => Math.max(radius - v, v - (width - radius), 0));
    return dx * dx + dy * dy <= radius * radius;
  };
  return (x, y) => {
    const sum = [0, 0, 0];
    let hits = 0;
    for (let i = 0; i < FINE * FINE; i++) {
      const px = x - border + ((i % FINE) + 0.5) / FINE;
      const py = y - border + (Math.floor(i / FINE) + 0.5) / FINE;
      if (px < 0 || py < 0 || px >= width || py >= width || !inside(px, py)) continue;
      const cell = (v) => Math.floor((v * HOUSE) / width);
      const colour = house[cell(py) * HOUSE + cell(px)];
      sum.forEach((_, part) => (sum[part] += (colour >> (16 - part * 8)) & 0xff));
      hits++;
    }
    return [...sum.map((v) => Math.round(v / (hits || 1))), (255 * hits) / FINE ** 2];
  };
}

function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name, 'ascii'), data]);
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

function png(size, colourAt) {
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) rows.set(colourAt(x, y), y * (size * 4 + 1) + 1 + x * 4);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6], 8);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node icon.mjs <folder.iconset>');
mkdirSync(folder, { recursive: true });
const house = readHouse();
for (const points of [16, 32, 128, 256, 512]) {
  for (const scale of [1, 2]) {
    const name = `icon_${points}x${points}${scale === 2 ? '@2x' : ''}.png`;
    writeFileSync(`${folder}/${name}`, png(points * scale, drawing(house, points * scale)));
  }
}
