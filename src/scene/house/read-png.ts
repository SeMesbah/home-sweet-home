/** Test helper: reads the stored reference pictures (8 bit RGB, filter 0, as the archived kit writes them). */

import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export interface Png {
  width: number;
  height: number;
  /** Three numbers per pixel. */
  rgb: Uint8Array;
}

export function readPng(path: URL): Png {
  const file = readFileSync(path);
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const data: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    if (file.toString('ascii', at + 4, at + 8) === 'IDAT') {
      data.push(file.subarray(at + 8, at + 8 + length));
    }
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data));
  const line = width * 3 + 1;
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    if (raw[y * line] !== 0) throw new Error('only filter 0 is read');
    rgb.set(raw.subarray(y * line + 1, (y + 1) * line), y * width * 3);
  }
  return { width, height, rgb };
}
