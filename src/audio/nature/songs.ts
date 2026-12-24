/** What each kind of bird sings: motifs made of short, softly swelling notes. All below 5 kHz. */
import { between, type Random } from './dsp';

export interface Note {
  /** Seconds from the start of the song. */
  at: number;
  seconds: number;
  /** Pitch at the start, in the middle and at the end. */
  pitch: [number, number, number];
  level: number;
  /** A fast wobble: how often a second, and how far as a share of the pitch. */
  wobble?: [number, number];
  /** Breath and roughness in the voice, from 0 to 1. */
  rough?: number;
}

export interface Species {
  /** How many motifs one bird knows. */
  motifs: number;
  /** How many times in a row it sings one before it takes another. 1 means always a new one. */
  repeats: number;
  /** Seconds from song to song, before chance moves them. */
  every: number;
  /** Songs in a row before it rests for one turn. */
  bout: number;
  /** The nearest and farthest it comes, from 0 beside the window to 1 beyond the gardens. */
  distance: [number, number];
  /** Decibels that make its kind of song as loud as the others. Set by measurement. */
  level: number;
  /** Share of the overtones. */
  overtones: number;
  motif: (random: Random, own: Random) => Note[];
}

type Shape = [from: number, middle: number, to: number];
const HIGHEST = 4700;
const inRange = (pitch: number) => Math.min(HIGHEST, pitch);

function note(at: number, seconds: number, shape: Shape, level: number, more: Partial<Note> = {}) {
  return { at, seconds, pitch: shape.map(inRange) as Shape, level, ...more };
}

const lastEnd = (notes: Note[]) => Math.max(0, ...notes.map((n) => n.at + n.seconds));

/** Slow, fluting and low, with a short, quiet twitter at the end. */
function blackbird(random: Random): Note[] {
  const notes: Note[] = [];
  const home = between(random, 1750, 2250);
  let at = 0;
  for (let n = 0, count = 3 + Math.floor(random() * 4); n < count; n++) {
    const pitch = home * ([0.84, 0.94, 1, 1.12, 1.26, 1.33][Math.floor(random() * 6)] as number);
    const seconds = between(random, 0.11, 0.32);
    const slide = between(random, 0.86, 1.18);
    notes.push(
      note(at, seconds, [pitch, pitch * between(random, 0.96, 1.08), pitch * slide], 0.8, {
        rough: 0.12,
        wobble: random() < 0.25 ? [between(random, 13, 22), 0.03] : undefined,
      }),
    );
    at += seconds + between(random, 0.02, 0.12);
  }
  for (let n = 0, count = Math.floor(random() * 7); n < count && at < 2.5; n++) {
    const pitch = between(random, 2700, 4000);
    const seconds = between(random, 0.03, 0.075);
    notes.push(note(at, seconds, [pitch, pitch * 1.12, pitch * 0.9], 0.24, { rough: 0.5 }));
    at += seconds + between(random, 0.01, 0.05);
  }
  return notes;
}

/** Thin and silvery: quick runs that change between high and low. */
function robin(random: Random): Note[] {
  const notes: Note[] = [];
  let at = 0;
  let high = random() < 0.6;
  for (let part = 0, parts = 2 + Math.floor(random() * 3); part < parts; part++) {
    const centre = high ? between(random, 3500, 4300) : between(random, 2300, 3000);
    const quick = between(random, 0.045, 0.16);
    const drift = between(random, 0.93, 1.05);
    for (let n = 0, count = 2 + Math.floor(random() * 5); n < count && at < 2.4; n++) {
      const pitch = centre * drift ** n * between(random, 0.94, 1.06);
      const seconds = quick * between(random, 0.7, 1.3);
      notes.push(
        note(at, seconds, [pitch, pitch * between(random, 0.92, 1.12), pitch * 0.95], 0.6, {
          rough: 0.08,
          wobble: seconds > 0.13 ? [between(random, 24, 34), 0.035] : undefined,
        }),
      );
      at += seconds + between(random, 0.012, 0.05);
    }
    high = !high;
    at += between(random, 0.02, 0.1);
  }
  return notes;
}

/** Two or three clear notes, said over and over like a small saw. */
function greatTit(random: Random): Note[] {
  const high = between(random, 3300, 4100);
  const low = high * between(random, 0.72, 0.84);
  const first = between(random, 0.08, 0.15);
  const second = between(random, 0.1, 0.18);
  const gap = between(random, 0.03, 0.07);
  const three = random() < 0.35;
  const syllable = first + second + (three ? 0.08 : 0) + gap * 2.4;
  const count = Math.min(6, Math.floor(2.5 / syllable));
  return Array.from({ length: Math.max(3, count) }, (_, n) => {
    const at = n * syllable;
    const level = 0.55 + 0.2 * Math.min(1, n / 2);
    const notes = [
      note(at, first, [high * 1.03, high, high * 0.99], level, { rough: 0.1 }),
      note(at + first + gap, second, [low, low * 1.01, low * 0.97], level * 0.9, { rough: 0.1 }),
    ];
    if (three)
      notes.push(note(at + first + second + gap * 1.6, 0.06, [low * 1.1, low, low], level * 0.5));
    return notes;
  }).flat();
}

/** Says its own name: a few pitches in an order that never settles. */
function chiffchaff(random: Random, own: Random): Note[] {
  const base = between(own, 3500, 3900);
  const steps = [1, 0.88, 1.08];
  const beat = between(own, 0.27, 0.33);
  return Array.from({ length: 6 + Math.floor(random() * 4) }, (_, n) => {
    const pitch = base * (steps[Math.floor(random() * 3)] as number) * between(random, 0.99, 1.01);
    return note(
      n * beat + between(random, 0, 0.03),
      between(random, 0.08, 0.11),
      [pitch * 1.17, pitch * 1.02, pitch * 0.93],
      between(random, 0.5, 0.7),
      { rough: 0.1 },
    );
  });
}

/** Five round, breathy notes. The second one carries. */
function woodPigeon(random: Random, own: Random): Note[] {
  const pitch = between(own, 430, 500);
  const pace = between(own, 0.92, 1.08);
  return (
    [
      [0, 0.24, 0.95, 0.5],
      [0.34, 0.58, 1.08, 0.85],
      [1.02, 0.5, 1.02, 0.75],
      [1.66, 0.26, 1, 0.5],
      [2.02, 0.36, 0.94, 0.55],
    ] as const
  ).map(([at, seconds, step, level]) => {
    const p = pitch * step * between(random, 0.99, 1.01);
    return note(at * pace, seconds * pace, [p * 0.96, p * 1.03, p * 0.95], level, { rough: 0.55 });
  });
}

/** Far away and hurried: runs of short notes with a rolling trill in the middle. */
function wren(random: Random): Note[] {
  const notes: Note[] = [];
  let at = 0;
  for (let part = 0; at < 2.5; part++) {
    const pitch = between(random, 2900, 4400);
    if (part % 3 === 1) {
      const seconds = between(random, 0.45, 0.8);
      notes.push(
        note(at, seconds, [pitch, pitch * 1.02, pitch * 0.96], 0.42, {
          wobble: [between(random, 17, 24), 0.1],
        }),
      );
      at += seconds + 0.05;
      continue;
    }
    const seconds = between(random, 0.045, 0.09);
    for (let n = 0, count = 3 + Math.floor(random() * 5); n < count; n++) {
      notes.push(note(at, seconds, [pitch * 1.08, pitch, pitch * 0.92], 0.5));
      at += seconds + 0.025;
    }
  }
  return notes;
}

/** Tinkling, liquid chatter in small skips. */
function goldfinch(random: Random): Note[] {
  const notes: Note[] = [];
  let at = 0;
  let pitch = between(random, 2900, 3900);
  for (let n = 0, count = 7 + Math.floor(random() * 12); n < count && at < 2.2; n++) {
    pitch = Math.min(4400, Math.max(2500, pitch * between(random, 0.76, 1.32)));
    const seconds = between(random, 0.035, 0.085);
    notes.push(
      note(
        at,
        seconds,
        [pitch * between(random, 0.88, 1.12), pitch, pitch * between(random, 0.85, 1.15)],
        between(random, 0.3, 0.65),
        { rough: 0.15 },
      ),
    );
    at += seconds + (random() < 0.2 ? between(random, 0.1, 0.2) : between(random, 0.012, 0.045));
  }
  return notes;
}

/** Clear short words, each said two to four times before the next. */
function songThrush(random: Random): Note[] {
  const notes: Note[] = [];
  let at = 0;
  for (let word = 0; word < 2; word++) {
    const count = 1 + Math.floor(random() * 3);
    const word1 = Array.from({ length: count }, () => {
      const pitch = between(random, 1900, 3500);
      return [pitch, pitch * between(random, 0.85, 1.2), between(random, 0.06, 0.15)] as const;
    });
    for (let again = 0, times = 2 + Math.floor(random() * 2); again < times && at < 2.3; again++) {
      for (const [from, to, seconds] of word1) {
        notes.push(note(at, seconds, [from, (from + to) / 2, to], 0.65, { rough: 0.14 }));
        at += seconds + 0.03;
      }
      at += 0.09;
    }
    at += between(random, 0.12, 0.3);
  }
  return notes;
}

export const SPECIES = {
  blackbird: {
    motifs: 48,
    repeats: 1,
    every: 8.2,
    bout: 7,
    distance: [0.1, 0.55],
    level: 0,
    overtones: 0.2,
    motif: blackbird,
  },
  songThrush: {
    motifs: 36,
    repeats: 1,
    every: 7.4,
    bout: 8,
    distance: [0.35, 0.75],
    level: 0.7,
    overtones: 0.14,
    motif: songThrush,
  },
  robin: {
    motifs: 60,
    repeats: 1,
    every: 9.4,
    bout: 6,
    distance: [0.2, 0.65],
    level: 0.5,
    overtones: 0.08,
    motif: robin,
  },
  greatTit: {
    motifs: 6,
    repeats: 4,
    every: 8.6,
    bout: 6,
    distance: [0.35, 0.8],
    level: 0,
    overtones: 0.08,
    motif: greatTit,
  },
  chiffchaff: {
    motifs: 400,
    repeats: 1,
    every: 9.8,
    bout: 5,
    distance: [0.45, 0.85],
    level: 1.6,
    overtones: 0.06,
    motif: chiffchaff,
  },
  woodPigeon: {
    motifs: 6,
    repeats: 1,
    every: 4.6,
    bout: 3,
    distance: [0.4, 0.8],
    level: 0.8,
    overtones: 0.22,
    motif: woodPigeon,
  },
  wren: {
    motifs: 14,
    repeats: 1,
    every: 11.5,
    bout: 5,
    distance: [0.75, 1],
    level: 0.2,
    overtones: 0.05,
    motif: wren,
  },
  goldfinch: {
    motifs: 120,
    repeats: 1,
    every: 8.8,
    bout: 5,
    distance: [0.3, 0.75],
    level: 1.6,
    overtones: 0.07,
    motif: goldfinch,
  },
} satisfies Record<string, Species>;

export type SpeciesName = keyof typeof SPECIES;
export const songLength = lastEnd;
