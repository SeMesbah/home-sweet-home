/** A few birds some way off, each with its own kind of song and time to listen in between. */
import { seededRandom } from '../../core/random';
import type { StereoLoops } from '../noise';
import { between, matchLoudness, place, stereoBuffer, type Random } from './dsp';

interface Note {
  /** Seconds from the start of the song. */
  at: number;
  seconds: number;
  from: number;
  to: number;
  level: number;
  /** A fast wobble of the pitch, as a fraction of it. */
  trill?: number;
}

type Song = (random: Random) => Note[];

/** Two clear whistles, high then low, said a few times over. */
const caller: Song = (random) => {
  const high = between(random, 3400, 4000);
  const low = high * between(random, 0.75, 0.82);
  return Array.from({ length: 2 + Math.floor(random() * 3) }, (_, n) => [
    { at: n * 0.52, seconds: 0.15, from: high * 1.04, to: high, level: 0.8 },
    { at: n * 0.52 + 0.22, seconds: 0.2, from: low, to: low * 0.97, level: 0.7 },
  ]).flat();
};

/** A busy little phrase of slides that never comes out the same twice. */
const warbler: Song = (random) => {
  let at = 0;
  return Array.from({ length: 6 + Math.floor(random() * 8) }, () => {
    const from = between(random, 2200, 4600);
    const note = {
      at,
      seconds: between(random, 0.05, 0.13),
      from,
      to: from * between(random, 0.75, 1.35),
      level: between(random, 0.35, 0.8),
    };
    at += note.seconds + between(random, 0.015, 0.09);
    return note;
  });
};

/** Low, round cooing. */
const dove: Song = (random) => {
  const pitch = between(random, 480, 540);
  return [
    { at: 0, seconds: 0.32, from: pitch, to: pitch * 1.06, level: 0.55 },
    { at: 0.46, seconds: 0.62, from: pitch * 1.12, to: pitch * 0.96, level: 0.75 },
    { at: 1.24, seconds: 0.34, from: pitch, to: pitch * 0.94, level: 0.5 },
  ];
};

/** One sweep up and a soft rolling trill. */
const triller: Song = (random) => {
  const pitch = between(random, 2700, 3300);
  return [
    { at: 0, seconds: 0.22, from: pitch * 0.8, to: pitch * 1.1, level: 0.6 },
    { at: 0.3, seconds: between(random, 0.6, 1), from: pitch, to: pitch, level: 0.45, trill: 0.07 },
  ];
};

function sing(notes: Note[], sampleRate: number) {
  const end = Math.max(...notes.map((n) => n.at + n.seconds));
  const out = new Float32Array(Math.ceil(end * sampleRate) + 1);
  for (const note of notes) {
    const start = Math.floor(note.at * sampleRate);
    const length = Math.floor(note.seconds * sampleRate);
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const wobble = note.trill ? note.trill * Math.sin((2 * Math.PI * 24 * i) / sampleRate) : 0;
      const pitch = note.from * (note.to / note.from) ** (i / length) * (1 + wobble);
      phase += (2 * Math.PI * pitch) / sampleRate;
      // Swells and fades like a breath, with a little of the octave for colour.
      const shape = Math.sin((Math.PI * (i + 0.5)) / length) ** 1.5;
      out[start + i] =
        (out[start + i] ?? 0) +
        0.1 * note.level * shape * (Math.sin(phase) + 0.12 * Math.sin(2 * phase));
    }
  }
  return out;
}

const ECHOES = [
  [0, 1, 0],
  [0.043, 0.28, -0.6],
  [0.097, 0.18, 0.7],
  [0.163, 0.11, -0.2],
  [0.271, 0.06, 0.4],
] as const;

/** Faint late copies from around the garden are what make a bird sound far away. */
function fromAfar(
  into: StereoLoops,
  song: Float32Array,
  start: number,
  perch: { pan: number; near: number },
  sampleRate: number,
) {
  for (const [delay, level, side] of ECHOES) {
    const copy = song.map((v) => v * perch.near * level);
    place(into, copy, start + Math.round(delay * sampleRate), delay === 0 ? perch.pan : side);
  }
}

function garden(
  seconds: number,
  singers: readonly Song[],
  sampleRate: number,
  random: Random,
): StereoLoops {
  const out = stereoBuffer(seconds * sampleRate);
  // Each bird keeps its own perch.
  const perches = singers.map(() => ({
    pan: between(random, -0.8, 0.8),
    near: between(random, 0.5, 1),
  }));
  let time = between(random, 0.2, 1.5);
  let last = -1;
  while (time < seconds - 3) {
    let who = Math.floor(random() * singers.length);
    if (who === last) who = (who + 1) % singers.length;
    last = who;
    const song = sing((singers[who] as Song)(random), sampleRate);
    const perch = perches[who] as (typeof perches)[number];
    const start = Math.floor(time * sampleRate);
    fromAfar(out, song, start, perch, sampleRate);
    time += song.length / sampleRate + between(random, 1.8, 6.5);
  }
  return out;
}

export function birds(sampleRate: number, seed: number): StereoLoops[] {
  const random = seededRandom(seed);
  return matchLoudness(
    [
      garden(67, [caller, warbler, dove], sampleRate, random),
      garden(83, [triller, warbler, caller], sampleRate, random),
    ],
    sampleRate,
  );
}
