/**
 * A garden with two to four birds at a time. Each has its own repertoire and habit, comes, changes
 * its perch, answers a neighbour, and leaves again after some minutes. Leaves move softly behind it.
 */
import type { StereoLoops } from '../noise';
import {
  addBed,
  addScaled,
  between,
  blend,
  chance,
  clamp,
  curve,
  decibels,
  emptyPiece,
  finish,
  FULL_POWER,
  hash,
  heardAt,
  PIECE,
  randomFor,
  slowCurve,
  type Curve,
  type Piece,
} from './dsp';
import { SPECIES, songLength, type Note, type Species, type SpeciesName } from './songs';

interface Seat {
  name: string;
  cast: SpeciesName[];
  /** Seconds one bird stays, and where in that time the garden begins. */
  stay: number;
  offset: number;
  /** Seconds the seat is empty before the next bird comes. */
  empty: [number, number];
}

/** The first seat is always taken and the other two are never empty together: two to four birds. */
const SEATS: Seat[] = [
  {
    name: 'near',
    cast: ['blackbird', 'songThrush', 'blackbird', 'robin'],
    stay: 340,
    offset: 0.5,
    empty: [3, 8],
  },
  {
    name: 'middle',
    cast: ['greatTit', 'robin', 'chiffchaff', 'goldfinch'],
    stay: 290,
    offset: 0.3,
    empty: [15, 45],
  },
  {
    name: 'far',
    cast: ['woodPigeon', 'wren', 'goldfinch', 'woodPigeon', 'chiffchaff'],
    stay: 290,
    offset: 0.8,
    empty: [15, 45],
  },
];

export interface Song {
  /** Seconds since the garden began. */
  time: number;
  species: SpeciesName;
  /** Which bird, so that each keeps its own repertoire. */
  bird: number;
  motif: number;
  /** Counts the songs of a seat, for the small differences between two of them. */
  turn: number;
  pan: number;
  distance: number;
  answer: boolean;
}

/** Goes through a whole repertoire in a new order each time, so no motif comes back early. */
export function fresh(n: number, size: number, ...own: (number | string)[]): number {
  const round = Math.floor(n / size);
  const order = Array.from({ length: size }, (_, i) => i);
  const random = randomFor(...own, 'round', round);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order[((n % size) + size) % size] as number;
}

interface Visit {
  number: number;
  species: SpeciesName;
  bird: number;
  begin: number;
  end: number;
}

function visitAt(seed: number, seat: Seat, time: number): Visit | null {
  const edge = (k: number) =>
    (k - seat.offset + 0.24 * (chance(seed, seat.name, 'edge', k) - 0.5)) * seat.stay;
  let number = Math.floor(time / seat.stay + seat.offset);
  if (time < edge(number)) number--;
  else if (time >= edge(number + 1)) number++;
  const begin = edge(number) + between(randomFor(seed, seat.name, 'empty', number), ...seat.empty);
  if (time < begin) return null;
  // Birds that never meet in the same seat: the cast goes round in an order of its own.
  const which = fresh(number, seat.cast.length, seed, seat.name);
  const species = seat.cast[which] as SpeciesName;
  return { number, species, bird: hash(seed, seat.name, which), begin, end: edge(number + 1) };
}

/** Where a bird sits: a perch for about a minute, further off when it has just come or will leave. */
function perch(seed: number, seat: Seat, visit: Visit, time: number) {
  const stay = 38 + 40 * chance(visit.bird, 'patience');
  const spot = randomFor(seed, seat.name, visit.number, Math.floor((time - visit.begin) / stay));
  const [close, far] = SPECIES[visit.species].distance;
  const settled = clamp(Math.min(time - visit.begin, visit.end - time) / 30);
  const distance = blend(close, far, spot() * (0.6 + 0.4 * spot()));
  return { pan: between(spot, -0.85, 0.85), distance: blend(1, distance, settled) };
}

/** Every song that starts in a stretch of time. The same stretch always gives the same songs. */
export function songsBetween(seed: number, from: number, to: number): Song[] {
  const songs: Song[] = [];
  const lively = slowCurve(seed, 'lively', 200);
  const talkative = slowCurve(seed, 'talkative', 220);
  for (const seat of SEATS) {
    // Visits differ in pace, so each one has a grid of its own. Answers may start a little later.
    for (let time = from - 12; time < to;) {
      const visit = visitAt(seed, seat, time);
      if (!visit) {
        time += 1;
        continue;
      }
      const kind: Species = SPECIES[visit.species];
      const n = Math.max(0, Math.floor((time - visit.begin) / kind.every));
      const slot = visit.begin + n * kind.every;
      time = Math.max(time, Math.min(slot + kind.every, visit.end)) + 0.001;
      const own = randomFor(seed, seat.name, visit.number, 'turn', n);
      const at = slot + own() * Math.max(0.3, kind.every - 3.6) * 0.8;
      if (at >= visit.end) continue;
      // After some songs it listens for a turn, and in calm minutes more often.
      const quiet = own() < 0.16 - 0.14 * lively(at);
      if ((n + 1) % (kind.bout + 1) === 0 || quiet) continue;
      const turn = visit.number * 1000 + n;
      const place = perch(seed, seat, visit, at);
      const motifFor = (bird: number) =>
        fresh(Math.floor(turn / kind.repeats), kind.motifs, bird, 'order');
      const song = { species: visit.species, turn, answer: false, ...place };
      if (at >= from && at < to)
        songs.push({ ...song, time: at, bird: visit.bird, motif: motifFor(visit.bird) });

      if (seat.name === 'far' || own() > 0.22 + 0.2 * talkative(at)) continue;
      const neighbour = hash(visit.bird, 'neighbour');
      const later = at + between(own, 2.9, 4.6);
      if (later < from || later >= to) continue;
      songs.push({
        ...song,
        time: later,
        bird: neighbour,
        motif: motifFor(neighbour),
        answer: true,
        pan: clamp(-place.pan + between(own, -0.3, 0.3), -0.9, 0.9),
        distance: clamp(place.distance + 0.3, 0.6, 1),
      });
    }
  }
  return songs.sort((a, b) => a.time - b.time);
}

function notesOf(song: Song): Note[] {
  const kind: Species = SPECIES[song.species];
  return kind.motif(randomFor(song.bird, 'motif', song.motif), randomFor(song.bird, 'voice'));
}

/** Sings into `out`, a little differently every time, and returns the sung length and its power. */
function sing(song: Song, notes: Note[], out: Float32Array, rate: number) {
  const kind: Species = SPECIES[song.species];
  const random = randomFor(song.bird, song.motif, song.turn, 'mood');
  const tune = between(random, 0.988, 1.012);
  const pace = between(random, 0.94, 1.06);
  const length = Math.min(out.length, Math.ceil((songLength(notes) * pace + 0.02) * rate));
  out.fill(0, 0, length);
  let power = 0;
  // A bird that says one thing over and over does not always finish it.
  const until = songLength(notes) * (kind.repeats > 1 ? between(random, 0.5, 1.05) : 2);
  for (const note of notes) {
    if (random() < 0.03 || note.at > until) continue;
    const start = Math.floor((note.at * pace + 0.006 * random()) * rate);
    const count = Math.min(Math.floor(note.seconds * pace * rate), length - start);
    if (count < 8) continue;
    const [from, middle, to] = note.pitch.map((p) => p * tune) as Note['pitch'];
    const level = note.level * between(random, 0.82, 1.12);
    const rough = note.rough ?? 0;
    // High notes get next to no overtones, and distance takes them away first.
    const bright = clamp((3600 - middle) / 2200) * (1 - 0.7 * song.distance);
    const second = kind.overtones * bright;
    const third = second * 0.35;
    const air = 1 / (1 + (song.distance * middle) / 5200) ** 1.5;
    const wobbleTurn = (2 * Math.PI * (note.wobble?.[0] ?? 0)) / rate;
    const depth = note.wobble?.[1] ?? 0;
    // A note leans to its start: it opens quickly and closes slowly.
    const lean = between(random, 0.75, 1);
    let phase = 0;
    let shiver = 0;
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const v = 1 - u;
      let pitch = v * v * from + 2 * u * v * (2 * middle - (from + to) / 2) + u * u * to;
      if (depth) pitch *= 1 + depth * Math.sin(wobbleTurn * i);
      shiver += (random() * 2 - 1 - shiver) * 0.02;
      phase += ((2 * Math.PI * pitch) / rate) * (1 + 0.12 * rough * shiver);
      const open = Math.sin(Math.PI * u ** lean);
      const shape = open * Math.sqrt(open) * (1 + 1.6 * rough * shiver);
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      // sin 2x and sin 3x from sin x and cos x.
      const tone = s + second * 2 * s * c + third * s * (3 - 4 * s * s);
      const value = level * air * shape * tone;
      sum += value * value;
      out[start + i] = (out[start + i] as number) + value;
    }
    power += (sum * heardAt(middle, rate)) / (1 + (middle / dullAbove(song)) ** 2);
  }
  return { length, power: power / length };
}

/** How much softer a distant song is. Most of the distance is in its treble and echo. */
const nearness = (song: Song) => blend(1, 0.76, song.distance);
/** Above this pitch the air and the leaves in between swallow the treble. */
const dullAbove = (song: Song) => blend(9000, 3000, song.distance);

const MINUTE = 60;

/**
 * Some minutes have two birds close by, others one far away. This looks at the songs planned around
 * a moment and says how much to give or take, so that no stretch is much louder than the others.
 */
function evenness(seed: number): Curve {
  const known = new Map<number, number>();
  const planned = (k: number) => {
    let db = known.get(k);
    if (db !== undefined) return db;
    const from = (k - 1) * MINUTE;
    const step = 0.4;
    const powers = new Float32Array((2 * MINUTE) / step);
    for (const song of songsBetween(seed, from, from + 2 * MINUTE)) {
      const start = Math.floor((song.time - from) / step);
      const end = Math.min(powers.length, start + songLength(notesOf(song)) / step);
      for (let i = start; i < end; i++) powers[i] = (powers[i] as number) + nearness(song) ** 2;
    }
    const sung = powers.filter((p) => p > 0);
    const mean = sung.reduce((s, p) => s + p, 0) / Math.max(1, sung.length);
    db = sung.length > 0 ? 10 * Math.log10(mean) : 0;
    known.set(k, db);
    return db;
  };
  return (time) => {
    const k = Math.floor(time / MINUTE);
    const db = blend(planned(k), planned(k + 1), time / MINUTE - k);
    return decibels(clamp(-0.9 * db, -3, 3));
  };
}

/** Power of a song that is near, as a multiple of the full power. Set by measurement. */
const SONG = 1.3;
/** The loudest a single song may become. */
const LIMIT = 0.3;

function addSong(piece: Piece, song: Song, scratch: Float32Array, even: number) {
  const { rate } = piece;
  const { length, power } = sing(song, notesOf(song), scratch, rate);
  if (power === 0) return;
  const keep = 1 - Math.exp((-2 * Math.PI * dullAbove(song)) / rate);
  let low = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    low += ((scratch[i] as number) - low) * keep;
    scratch[i] = low;
    peak = Math.max(peak, Math.abs(low));
  }
  const loud =
    even *
    nearness(song) *
    decibels(SPECIES[song.species].level) *
    Math.sqrt((SONG * FULL_POWER) / power);
  const gain = (LIMIT * Math.tanh((loud * peak) / LIMIT)) / peak;
  addScaled(piece, scratch, length, song.time, song.pan, gain);

  // Faint late copies from around the garden. Each perch has its own, further birds have more.
  const garden = randomFor(song.bird, Math.round(song.pan * 50));
  const echo = blend(0.2, 0.5, song.distance);
  for (let n = 0; n < 7; n++) {
    const delay = 0.028 + 0.33 * ((n + garden()) / 7) ** 1.3;
    low = 0;
    for (let i = 0; i < length; i++) {
      low += ((scratch[i] as number) - low) * 0.6;
      scratch[i] = low;
    }
    const level = gain * echo * Math.exp(-4.5 * delay) * (n % 2 ? -1 : 1);
    addScaled(piece, scratch, length, song.time + delay, between(garden, -0.95, 0.95), level);
  }
}

function leaves(piece: Piece, seed: number) {
  const calm = slowCurve(seed, 'wind', 220);
  const breeze = curve(seed, 'breeze', 8);
  const side = curve(seed, 'side', 11);
  const wind: Curve = (t) => 0.026 * 2 ** (0.6 * calm(t) + 0.6 * breeze(t));
  addBed(piece, seed, [
    { low: 250, high: 1100, level: (t, s) => wind(t) * 0.45 * (1 + 0.4 * s * side(t)) },
    { low: 1200, high: 3600, level: (t, s) => wind(t) * 0.55 * (1 + 0.5 * s * side(t)) },
  ]);
}

export function birds(sampleRate: number, seed: number, number: number): StereoLoops {
  const piece = emptyPiece(sampleRate, number);
  leaves(piece, seed);
  const even = evenness(seed);
  const scratch = new Float32Array(Math.ceil(3.6 * sampleRate));
  for (const song of songsBetween(seed, piece.begin, piece.begin + PIECE.hop))
    addSong(piece, song, scratch, even(song.time));
  return finish(piece, -0.5);
}
