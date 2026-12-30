/**
 * Reads recorded notes and finds where a note begins and how high it is. The files come from
 * outside, so the reader checks every length before it reads.
 */
import { readFileSync } from 'node:fs';

/** The end of the id that says "this extensible file holds PCM". */
const PCM_GUID_END = '000000001000800000aa00389b71';

/** A WAV file with PCM of 16 or 24 bit and 1 or 2 channels, as numbers from -1 to 1. */
export function readWav(path) {
  const bytes = readFileSync(path);
  const fail = (why) => {
    throw new Error(`${path}: ${why}`);
  };
  const text = (at) => bytes.toString('latin1', at, at + 4);
  if (bytes.length < 12 || text(0) !== 'RIFF' || text(8) !== 'WAVE') fail('not a WAV file');

  let format;
  let data;
  for (let at = 12; at + 8 <= bytes.length && !(format && data);) {
    const id = text(at);
    const size = bytes.readUInt32LE(at + 4);
    const start = at + 8;
    if (size > bytes.length - start) fail(`the chunk "${id}" is longer than the file`);
    if (id === 'fmt ') format = bytes.subarray(start, start + size);
    if (id === 'data') data = bytes.subarray(start, start + size);
    // A chunk of odd length is followed by one filling byte.
    at = start + size + (size % 2);
  }
  if (!format || format.length < 16) fail('no format chunk');
  if (!data) fail('no data chunk');

  let kind = format.readUInt16LE(0);
  const count = format.readUInt16LE(2);
  const rate = format.readUInt32LE(4);
  const block = format.readUInt16LE(12);
  const bits = format.readUInt16LE(14);
  if (kind === 0xfffe) {
    if (format.length < 40 || format.toString('hex', 26, 40) !== PCM_GUID_END)
      fail('extensible format without PCM');
    kind = format.readUInt16LE(24);
  }
  if (kind !== 1) fail(`format ${kind} is not PCM`);
  if (bits !== 16 && bits !== 24) fail(`${bits} bit is not supported`);
  if (count !== 1 && count !== 2) fail(`${count} channels are not supported`);
  if (rate < 8000 || rate > 192_000) fail(`sample rate ${rate} is not supported`);
  const width = bits / 8;
  if (block !== width * count) fail('the block size does not fit the format');

  const length = Math.floor(data.length / block);
  if (length === 0) fail('no samples');
  const full = 2 ** (bits - 1);
  const channels = Array.from({ length: count }, (_, side) => {
    const samples = new Float32Array(length);
    for (let i = 0; i < length; i++)
      samples[i] = data.readIntLE(i * block + side * width, width) / full;
    return samples;
  });
  return { rate, channels };
}

/** The largest distance from zero. */
export const peakOf = (samples) => samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

/**
 * Seconds until the note really begins: the first millisecond that reaches a twentieth of the
 * peak, then back down the rise to a two-hundredth, and a few milliseconds more.
 */
export function onsetOf(samples, rate) {
  const peak = peakOf(samples);
  if (peak === 0) return 0;
  const step = Math.max(1, Math.round(rate / 1000));
  const levels = [];
  for (let at = 0; at < samples.length; at += step)
    levels.push(peakOf(samples.subarray(at, at + step)));
  let first = levels.findIndex((level) => level >= peak * 0.05);
  // Low notes cross zero slowly, so one quiet millisecond does not end the rise.
  const quiet = (i) => levels.slice(Math.max(0, i - 15), i).every((level) => level < peak * 0.005);
  while (first > 0 && !quiet(first)) first--;
  return Math.max(0, (first * step) / rate - 0.005);
}

const toMidi = (hertz) => 69 + 12 * Math.log2(hertz / 440);
const toHertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** No instrument here goes lower (in Hz). Below it there is only the rumble of the room. */
const LOWEST = 30;

/** Takes away what lies below a frequency, like the rumble of the room (two filter stages). */
function highPass(samples, rate, hertz) {
  let out = Float64Array.from(samples);
  const turn = (2 * Math.PI * hertz) / rate;
  for (const q of [0.541, 1.307]) {
    const cos = Math.cos(turn);
    const alpha = Math.sin(turn) / (2 * q);
    const b = (1 + cos) / 2 / (1 + alpha);
    const a1 = (-2 * cos) / (1 + alpha);
    const a2 = (1 - alpha) / (1 + alpha);
    const next = new Float64Array(out.length);
    for (let i = 0; i < out.length; i++)
      next[i] =
        b * (out[i] - 2 * (out[i - 1] ?? 0) + (out[i - 2] ?? 0)) -
        a1 * (next[i - 1] ?? 0) -
        a2 * (next[i - 2] ?? 0);
    out = next;
  }
  return out;
}

/** How strong each frequency is (a plain FFT). The sound is faded at both ends and padded. */
function spectrum(part, size) {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < part.length; i++)
    re[i] = part[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (part.length - 1)));
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j |= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let span = 2; span <= size; span *= 2) {
    for (let k = 0; k < span / 2; k++) {
      const cos = Math.cos((-2 * Math.PI * k) / span);
      const sin = Math.sin((-2 * Math.PI * k) / span);
      for (let a = k; a < size; a += span) {
        const b = a + span / 2;
        const x = re[b] * cos - im[b] * sin;
        const y = re[b] * sin + im[b] * cos;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => Math.hypot(re[i], im[i]));
}

/**
 * The measured pitch as a MIDI number with a fraction (440 Hz = 69). The expected number only
 * bounds the search, more than an octave to each side, so that the names may count octaves in
 * their own way. It works with a weak fundamental, because the overtones count too.
 */
export function pitchOf(samples, rate, expectedMidi) {
  const lowest = toHertz(expectedMidi - 15);
  const highest = toHertz(expectedMidi + 15);
  // Shortly after the attack, when the hammer or finger noise is over. High notes die fast, so
  // they are heard sooner and shorter.
  const high = expectedMidi >= 90;
  const from = Math.round((onsetOf(samples, rate) + (high ? 0.02 : 0.08)) * rate);
  const length = Math.round((high ? 0.2 : 0.5) * rate);
  const clean = highPass(samples.subarray(0, from + length), rate, Math.max(LOWEST, lowest * 0.7));
  const part = clean.subarray(from);
  if (part.length < rate / 10) throw new Error('The note is too short to measure.');
  const size = 2 ** 17;
  const heights = spectrum(part, size);
  const wide = rate / size;

  /** The highest point within some cents of a frequency, placed between the bins. */
  const near = (hertz, cents) => {
    const first = Math.max(1, Math.floor((hertz * 2 ** (-cents / 1200)) / wide));
    const last = Math.min(heights.length - 2, Math.ceil((hertz * 2 ** (cents / 1200)) / wide));
    let top = first;
    for (let i = first + 1; i <= last; i++) if (heights[i] > heights[top]) top = i;
    const [a, b, c] = [heights[top - 1], heights[top], heights[top + 1]];
    const bend = a - 2 * b + c;
    // At the edge of the stretch there may be no top at all, only a slope.
    const shift = bend < 0 && b >= a && b >= c ? (a - c) / (2 * bend) : 0;
    // Only what stands clearly above the noise around it counts.
    const around = Math.ceil(Math.max(40, hertz * 0.03) / wide);
    const noise = heights.slice(Math.max(1, top - around), top + around).sort();
    const height = bend < 0 ? Math.max(0, b - 3 * noise[noise.length >> 1]) : 0;
    return { hertz: (top + shift) * wide, height };
  };
  const overtones = (base, count) =>
    Array.from({ length: count }, (_, i) => i + 1)
      .filter((k) => base * k < rate * 0.45)
      .map((k) => ({ k, ...near(base * k, 35) }));

  // Every clear top may be the fundamental or one of its first overtones. The guess whose whole
  // row of overtones is strongest wins.
  const start = Math.ceil(lowest / wide);
  const to = Math.min(heights.length - 2, Math.floor((highest * 4) / wide));
  let most = 0;
  for (let i = start; i <= to; i++) most = Math.max(most, heights[i]);
  let best = { score: 0, hertz: 0 };
  for (let i = start; i <= to; i++) {
    if (heights[i] < most * 0.05 || heights[i] < heights[i - 1] || heights[i] <= heights[i + 1])
      continue;
    for (let k = 1; k <= 4; k++) {
      const hertz = (i * wide) / k;
      if (hertz < Math.max(lowest, LOWEST) || hertz > highest) continue;
      const score = overtones(hertz, 6).reduce((sum, o) => sum + o.height * 0.8 ** o.k, 0);
      if (score > best.score) best = { score, hertz };
    }
  }

  let found = overtones(best.hertz, 4);
  // With a weak fundamental the guess can be an octave too high. Then at least two odd overtones
  // of half of it are there too, and both point to the same note.
  const half = best.hertz / 2;
  if (half >= Math.max(lowest, LOWEST)) {
    const below = overtones(half, 8);
    const loudest = Math.max(...below.map((o) => o.height));
    const odd = below.filter(
      (o) =>
        o.k % 2 &&
        o.height >= loudest * 0.03 &&
        Math.abs(1200 * Math.log2(o.hertz / o.k / half)) < 20,
    );
    if (odd.length >= 2) found = below;
  }
  const loudest = Math.max(...found.map((o) => o.height));

  // Each clear overtone says how high the note is. The middle one of these answers is not
  // misled by a single overtone that the body of the instrument blurs.
  const said = found
    .filter((o) => o.height >= loudest * 0.15)
    .map((o) => o.hertz / o.k)
    .sort((a, b) => a - b);
  const middle = (said.length - 1) / 2;
  return toMidi((said[Math.floor(middle)] + said[Math.ceil(middle)]) / 2);
}

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The MIDI number that the file name means if middle C is called C4. */
export function namedMidi(name) {
  const found = /_([A-G])(#?)(-?\d)_/.exec(name);
  if (!found) throw new Error(`No note in the file name: ${name}`);
  const [, letter, sharp, octave] = found;
  return 12 * (Number(octave) + 1) + STEPS[letter] + (sharp ? 1 : 0);
}
