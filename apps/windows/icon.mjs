/** Writes an .ico from the 192px app icon: pixel art, so every size takes whole pixels. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

function read(file) {
  const png = readFileSync(file);
  const data = [];
  let width, height, step;
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    const type = png.toString('latin1', at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + png.readUInt32BE(at));
    if (type === 'IHDR') {
      [width, height] = [body.readUInt32BE(0), body.readUInt32BE(4)];
      step = { 2: 3, 6: 4 }[body[9]];
      if (body[8] !== 8 || !step || body[12] !== 0) throw new Error('Unexpected kind of PNG');
    }
    if (type === 'IDAT') data.push(body);
  }
  const lines = inflateSync(Buffer.concat(data));
  const row = width * step;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = lines[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x >= step ? pixels[y * row + x - step] : 0;
      const up = y > 0 ? pixels[(y - 1) * row + x] : 0;
      const corner = x >= step && y > 0 ? pixels[(y - 1) * row + x - step] : 0;
      const guess = left + up - corner;
      const [a, b, c] = [left, up, corner].map((v) => Math.abs(guess - v));
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
      const add = [0, left, up, (left + up) >> 1, paeth][filter];
      pixels[y * row + x] = lines[y * (row + 1) + 1 + x] + add;
    }
  }
  const at = (x, y) => {
    const i = y * row + x * step;
    return [pixels[i], pixels[i + 1], pixels[i + 2], step === 4 ? pixels[i + 3] : 255];
  };
  return { width, height, at };
}

function chunk(type, body) {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

function resize(source, size) {
  const lines = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const of = (v, length) => Math.floor(((v + 0.5) * length) / size);
      lines.set(
        source.at(of(x, source.width), of(y, source.height)),
        y * (size * 4 + 1) + 1 + x * 4,
      );
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6], 8);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(lines)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function writeIcon(from, to) {
  const source = read(from);
  const sizes = [16, 24, 32, 48, 64, 256];
  const images = sizes.map((size) => resize(source, size));
  const table = Buffer.alloc(6 + 16 * sizes.length);
  table.writeUInt16LE(1, 2);
  table.writeUInt16LE(sizes.length, 4);
  let offset = table.length;
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i;
    table.set([size % 256, size % 256, 0, 0], at);
    table.writeUInt16LE(1, at + 4);
    table.writeUInt16LE(32, at + 6);
    table.writeUInt32LE(images[i].length, at + 8);
    table.writeUInt32LE(offset, at + 12);
    offset += images[i].length;
  });
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, Buffer.concat([table, ...images]));
}
