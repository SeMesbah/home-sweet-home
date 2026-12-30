/**
 * Themes one can hum: eight bars in three-four time, a question of four that stays open and an
 * answer of four that comes home. Many are tried, the best is kept, and later returns dress it up
 * without touching the notes one remembers.
 *
 * The rules also hold for eight bars of four beats, where a note may come half a beat before the
 * chord it belongs to. The lo-fi café brings its own rhythms and its own taste along.
 *
 * Pitches are MIDI notes on the white keys, C major or A minor. The songs move them.
 */
import { pick, weighted, type Random } from './harmony';
import { BARS, BEATS, chordAt, type Harmony, type Mode } from './progressions';

export interface Sung {
  /** Beats from the start of the section. */
  beat: number;
  beats: number;
  midi: number;
  /** It rubs against the chord on purpose and melts into the next note. */
  leans?: boolean;
}

/* ------------------------------------------------------------------------------------ rhythm */

/** The lengths of the notes in a bar. A number below zero is a rest. */
type Bar = readonly number[];

/** One rhythmic idea of two bars each. It opens the question and comes back to open the answer. */
// prettier-ignore
export const IDEAS: readonly (readonly [Bar, Bar])[] = [
  [[1.5, 0.5, 1], [2, 1]],
  [[2, 1], [1.5, 0.5, 1]],
  [[1, 1, 1], [2, 1]],
  [[2, 1], [3]],
  [[1.5, 0.5, 1], [3]],
  [[1, 2], [1, 2]],
  [[2, 0.5, 0.5], [2, 1]],
  [[2, 0.5, 0.5], [3]],
  [[-1, 1, 1], [2, 1]],
  [[-1, 1, 1], [3]],
  [[1, 1, 1], [3]],
  [[1, 1.5, 0.5], [2, 1]],
  [[-1, 0.5, 0.5, 1], [2, 1]],
  [[1, 2], [1, 1, 1]],
  [[2.5, 0.5], [2, 1]],
  [[1, 0.5, 0.5, 1], [3]],
  [[2, 1], [2, 0.5, 0.5]],
  [[3], [1, 1, 1]],
  [[3], [1.5, 0.5, 1]],
];

/** What may carry the line on in the third bar of a half. */
const CARRIES: readonly Bar[] = [[1.5, 0.5, 1], [1, 1, 1], [2, 1], [1, 0.5, 0.5, 1], [2, 0.5, 0.5]]; // prettier-ignore
/** Where the question waits, sometimes with an upbeat into the answer, and where the answer rests. */
const WAITS: readonly (readonly [number, number])[] = [[0, 3], [1, 3], [2, 2], [3, 2]]; // prettier-ignore
const WAIT_BARS: readonly Bar[] = [[3], [2, -1], [1, 2], [2, 1]];
const REST_BARS: readonly Bar[] = [[3], [1, 2], [1, 2], [2, -1]];

export interface Slot {
  beat: number;
  beats: number;
}
const same = (a: Bar, b: Bar) => a.length === b.length && a.every((length, i) => length === b[i]);
const bend = (bar: Bar) => bar.reduce((sum, length) => sum + (length < 1 && length > 0 ? 1 : 0), 0);

function rhythm(random: Random, idea: readonly [Bar, Bar], fades: boolean): Slot[] {
  const [head, tail] = idea;
  for (;;) {
    const carry = (after: Bar) =>
      random() < 0.5 && !same(head, after) ? head : pick(random, CARRIES.filter((c) => !same(c, after))); // prettier-ignore
    const wait = WAIT_BARS[weighted(random, WAITS)] as Bar;
    const rest = pick(random, REST_BARS);
    const bars = [head, tail, carry(tail), wait, head, tail, ...(fades ? [rest] : [carry(tail), rest])]; // prettier-ignore
    const lengths = new Set(bars.flat().filter((length) => length > 0));
    const quick = bars.reduce((sum, bar) => sum + bend(bar), 0);
    const twins = bars.some((bar, i) => i > 1 && same(bar, bars[i - 1] as Bar) && same(bar, bars[i - 2] as Bar)); // prettier-ignore
    // Neither ticking along nor busy.
    if (lengths.size < 3 || quick > 7 || twins) continue;
    return bars.flatMap((bar, b) => {
      let beat = b * BEATS;
      return bar.flatMap((length) => {
        const slot = { beat, beats: length };
        beat += Math.abs(length);
        return length > 0 ? [slot] : [];
      });
    });
  }
}

/* ------------------------------------------------------------------------------------- rules */

export interface Wish {
  harmony: readonly Harmony[];
  mode: Mode;
  /**
   * The answer comes home, or it stays open because something follows. A soft ending rests on any
   * note of the last chord except a foreign one.
   */
  ending: 'home' | 'open' | 'soft';
  /** One of the rhythms above. */
  idea?: number;
  /** Beats of a bar. Three if nothing is said. */
  bar?: number;
  /** Rhythms of its own instead of an idea. */
  rhythm?: (random: Random) => Slot[];
  /** The chords of the question return in the answer, and the tune begins on the same notes. */
  loops?: boolean;
  /** How many tunes are tried instead of the usual number. */
  tries?: number;
  /** What else a listener would mind, the lower the better, or Infinity for never. */
  taste?: (tune: readonly Sung[]) => number;
  /** Lowest and highest note allowed. */
  low: number;
  high: number;
  /** The highest note must lie above this one. */
  above?: number;
  /** The highest note must not lie above this one. */
  below?: number;
  /** For the end of a song: it sinks, and rests in the seventh bar already. */
  fades?: boolean;
  /** A tune whose first two bars it should remember. */
  recalls?: readonly Sung[];
  /** True if it was heard before and must not be taken. */
  known?: (tune: readonly Sung[]) => boolean;
}

export const homeOf = (mode: Mode) => (mode === 'major' ? 0 : 9);
/** Steps of the white scale, so that a third counts two, whether large or small. */
const LINE = [0, 0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6];
export const placeOf = (midi: number) => 7 * Math.floor(midi / 12) + (LINE[midi % 12] as number);

/**
 * How well-known tunes begin, as steps up and down the scale. Nothing written here may begin like
 * one of them: birthday and lullaby tunes, carols, waltzes and evergreens.
 */
// prettier-ignore
const FAMOUS: readonly (readonly number[])[] = [
  [0, 1, -1, 3, -1], [3, 2, -2, 2, -1], [1, -1, -2, 2, 1], [2, 1, 1, 1, -1, -1], [2, 4, -1, -3],
  [4, -1, -1, -1, -1], [-1, -1, 1, 1, 1, 1], [-2, -1, -1, 1, 1, 2], [0, 2, -2, 0, 2], [0, 1, 1, 0, -1],
  [0, 4, 0, 1, 0], [1, 1, 1, -1, 1, 3], [2, 1, 2, 0, -1], [7, -1, -2, 1, 1], [3, 0, 0, 2, -1],
  [-1, -1, -1, -1, 1, 1, 2], [1, 1, 3], [0, 4, 0, -3, 1], [-4, 1, 1, 1, 1, -2], [2, 0, -2, -1, -1],
  [-1, -1, 1, 1, 0, 0], [3, 2, 2, 0], [4, 0, -3, -1], [1, -1, -1, -1, -2, 0], [-1, -1, -1, -1, -1, 1, 1],
  [4, -4, 1, 1, 1, -1], [1, 1, 2, -2], [2, 2, 0, 0], [-2, 0, 1, -2], [2, -1, -1, 2, -1, -1],
];

/** The half tones that a move of so many steps may have. Bent intervals are hard to sing. */
const CLEAN: Record<number, readonly number[]> = {
  1: [1, 2],
  2: [3, 4],
  3: [5],
  4: [7],
  5: [8, 9],
};
/** A half tone above the bass or the root grinds, even if it melts away. */
const grinds = (chord: Harmony, midi: number) =>
  !firmIn(chord, midi) && [chord.bass, chord.root].includes((midi + 11) % 12);

const moves = (tune: readonly Sung[]) =>
  tune.slice(1).map((n, i) => n.midi - (tune[i] as Sung).midi);
const barOf = (n: { beat: number }, bar = BEATS) => Math.floor(n.beat / bar);
/**
 * The beat a note stands for. In four-four time a longer note half a beat early belongs to the
 * strong beat after it, and so to the chord that comes there.
 */
export const standsOn = ({ beat, beats }: Slot, bar = BEATS) =>
  bar === 4 && beats >= 1 && beat % 2 === 1.5 ? beat + 0.5 : beat;
/** True if the note carries weight: at the start of a bar, or in the middle of four beats. */
const heavy = (slot: Slot, bar: number) => standsOn(slot, bar) % (bar === 4 ? 2 : bar) === 0;
const firmIn = (chord: Harmony, midi: number) => chord.tones.includes(midi % 12);

/** Everything that rules a tune out. The first reason is enough, the others help when reading. */
export function faults(tune: readonly Sung[], wish: Omit<Wish, 'idea' | 'known'>): string[] {
  const { harmony, mode, ending, above, below, bar = BEATS } = wish;
  const half = (BARS * bar) / 2;
  const found: string[] = [];
  const pitches = tune.map((n) => n.midi);
  const [top, bottom] = [Math.max(...pitches), Math.min(...pitches)];
  const going = moves(tune);
  const home = homeOf(mode);

  if (going.filter((m) => Math.abs(m) <= 2).length < 0.6 * going.length) found.push('leaps about');
  if (top - bottom > 16 || top - bottom < 7) found.push('too wide or too narrow');
  if (pitches.filter((p) => p === top).length !== 1) found.push('no single highest note');
  if (above !== undefined && top <= above) found.push('does not rise');
  if (below !== undefined && top > below) found.push('rises too high');
  going.forEach((move, i) => {
    const [size, next] = [Math.abs(move), going[i + 1]];
    const [from, to] = [tune[i] as Sung, tune[i + 1] as Sung];
    const steps = Math.abs(placeOf(to.midi) - placeOf(from.midi));
    if (size !== 0 && !CLEAN[steps]?.includes(size)) found.push('awkward leap');
    // After a wide leap the tune turns round and walks.
    if (size >= 7 && next !== undefined && (next * move > 0 || Math.abs(next) > 4))
      found.push('leap that is not caught');
    if (move === 0 && next === 0) found.push('the same note three times');
    // Two thirds the same way must not add up to a tritone.
    if (next !== undefined && size > 2 && Math.abs(next) > 2 && Math.abs(move + next) === 6)
      found.push('outlines a tritone');
    // Quick notes pass by. They are no place to jump from or to.
    if (size > 4 && (from.beats < 1 || to.beats < 1)) found.push('jumps on a quick note');
    if (size === 1 && going[i + 1] === move && going[i + 2] === move) found.push('creeps by half tones'); // prettier-ignore
  });
  const begins = tune[0] as Sung;
  if (!firmIn(chordAt(harmony, standsOn(begins, bar)), begins.midi))
    found.push('begins outside the chord');
  tune.forEach((note, i) => {
    const chord = chordAt(harmony, standsOn(note, bar));
    const next = tune[i + 1];
    const until = note.beat + note.beats;
    const later = chordAt(harmony, until - 0.01);
    if (later !== chord && !firmIn(later, note.midi)) found.push('held into a foreign chord');
    if (firmIn(chord, note.midi)) return;
    const step = next ? next.midi - note.midi : 9;
    const melts = next && step !== 0 && Math.abs(step) <= 2 && next.beat - until < 0.1;
    if (heavy(note, bar) || note.beats >= 2 || note.beat === chord.beat) {
      if (grinds(chord, note.midi)) found.push('grinds against the bass');
      if (
        !melts ||
        !note.leans ||
        (bar === BEATS && barOf(next) !== barOf(note)) ||
        !firmIn(chordAt(harmony, standsOn(next, bar)), next.midi)
      )
        found.push('strong beat off the chord');
    } else if (note.beats >= 1 && !melts) found.push('foreign note without a reason');
  });
  const asked = tune.findLast((n) => n.beat < half) as Sung;
  const waits = tune.filter((n) => standsOn(n, bar) >= half - bar && n.beat < half);
  const rests = waits.reduce((longest, n) => (n.beats > longest.beats ? n : longest), asked);
  if (rests.midi % 12 === home) found.push('question closes');
  const final = tune.at(-1) as Sung;
  if (ending !== 'soft' && (final.midi % 12 === home) !== (ending === 'home')) found.push('wrong ending'); // prettier-ignore
  if (ending === 'soft' && !firmIn(harmony.at(-1) as Harmony, final.midi)) found.push('wrong ending'); // prettier-ignore
  if (rests.beats < 2 || final.beats < 2) found.push('no breath');
  for (const start of [0, half]) {
    const from = tune.findIndex((n) => n.beat >= start);
    const line = tune.slice(from).map((n) => placeOf(n.midi));
    const steps = line.slice(1).map((p, i) => p - (line[i] as number));
    if (FAMOUS.some((known) => known.every((step, i) => steps[i] === step))) found.push('known tune'); // prettier-ignore
  }
  return found;
}

/* ------------------------------------------------------------------------------------- taste */

/** The lower the better: what a listener would find dull, restless or clumsy. */
function dislike(tune: readonly Sung[], wish: Wish, slots: number): number {
  const { harmony, fades, taste, bar: length = BEATS } = wish;
  const half = (BARS * length) / 2;
  let cost = taste?.(tune) ?? 0;
  const pitches = tune.map((n) => n.midi);
  const top = Math.max(...pitches);
  const range = top - Math.min(...pitches);
  const going = moves(tune);
  const steps = going.filter((m) => m !== 0 && Math.abs(m) <= 2).length / going.length;
  // Only steps would be a scale, not a tune.
  cost += 30 * Math.max(0, steps - 0.82) + 20 * Math.max(0, 0.62 - steps);
  cost += 1.5 * Math.max(0, 9 - range) + Math.max(0, range - 14);
  let wide = 0;
  going.forEach((move, i) => {
    const next = going[i + 1] ?? 0;
    const size = Math.abs(move);
    if (move === 0) cost += 1.6;
    if (size >= 5) wide++;
    if (size > 2 && Math.abs(next) > 2) cost += move * next > 0 ? (Math.abs(move + next) > 7 ? 4 : 1) : 1.6; // prettier-ignore
    if (size >= 5 && move * next >= 0) cost += 1.5;
    // Back and forth between two notes.
    if (move === -next && move === (going[i + 2] ?? 99)) cost += 3;
  });
  cost += 1.5 * Math.max(0, wide - 3) + (wide === 0 ? 1.5 : 0);

  // One pitch must not rule, and the line of the first beats should lead somewhere.
  const heard = new Map<number, number>();
  for (const n of tune) heard.set(n.midi, (heard.get(n.midi) ?? 0) + n.beats);
  cost += 22 * Math.max(0, Math.max(...heard.values()) / (2 * half) - 0.24);
  const first = tune.filter((n, i) => barOf(n, length) !== barOf(tune[i - 1] ?? { beat: -1 }, length)); // prettier-ignore
  let turns = 0;
  first.forEach((n, i) => {
    const [a, b] = [first[i + 1], first[i + 2]];
    if (a && a.midi === n.midi) cost += 1.6;
    if (a && b && (a.midi - n.midi) * (b.midi - a.midi) < 0) turns++;
    const chord = chordAt(harmony, standsOn(n, length));
    const above = (n.midi - chord.root + 120) % 12;
    // Thirds, sevenths and ninths glow. The root of a chord says only what the bass says.
    if (i < first.length - 1) cost += above === 0 ? 0.8 : above === 7 || above === 5 ? 0 : -0.45;
    if (!a) return;
    const [here, there] = [chord.bass, chordAt(harmony, standsOn(a, length)).bass];
    const [now, then] = [(n.midi - here + 120) % 12, (a.midi - there + 120) % 12];
    if (now === then && (now === 0 || now === 7) && a.midi !== n.midi) cost += 1.5;
  });
  cost += 1.3 * Math.max(0, turns - 3);

  const peak = tune.find((n) => n.midi === top) as Sung;
  const bar = barOf(peak, length);
  cost += (fades ? [0, 0, 1, 2, 1, 2, 5] : [4, 3, 1.6, 3, 1, 0, 0.6, 5])[bar] as number;
  if (peak.beats < 1) cost += 3;
  else if (peak.beats >= 1.5) cost -= 0.8;

  const leaning = tune.filter((n) => n.leans).length;
  cost += leaning === 0 ? 1.6 : 1.5 * Math.max(0, leaning - 3);
  cost += Math.max(0, tune.filter((n) => ![0, 2, 4, 5, 7, 9, 11].includes(n.midi % 12)).length - 2);

  // A bent note and its plain neighbour close together sound like a mistake.
  tune.forEach((n, i) => {
    for (const after of tune.slice(i + 2, i + 4))
      if (after.midi !== n.midi && placeOf(after.midi) === placeOf(n.midi)) cost += 1.5;
  });

  // The answer begins as the question did.
  const [asks, answers] = [0, half].map((from) => tune.filter((n) => n.beat >= from && n.beat < from + 2 * length)) as [Sung[], Sung[]]; // prettier-ignore
  const shape = (part: Sung[]) => part.slice(1).map((n, i) => placeOf(n.midi) - placeOf((part[i] as Sung).midi)); // prettier-ignore
  const reply = shape(answers);
  cost += shape(asks).reduce((sum, step, i) => sum + Math.min(2, Math.abs(step - (reply[i] ?? 9))) * 1.4, 0); // prettier-ignore
  if (asks[0]?.midi === answers[0]?.midi) cost -= 0.8;
  // A third bar with the rhythm and the shape of the first makes it easy to remember.
  const [one, three] = [0, 2 * length].map((from) => tune.filter((n) => n.beat >= from && n.beat < from + length)) as [Sung[], Sung[]]; // prettier-ignore
  if (one.length > 1 && one.map((n) => n.beats).join() === three.map((n) => n.beats).join())
    cost -= shape(one).join() === shape(three).join() ? 1.6 : 0.6;

  const [before, last] = tune.slice(-2) as [Sung, Sung];
  const into = Math.abs(before.midi - last.midi);
  cost += into === 0 ? 3 : into <= 2 ? -1 : 4;
  const waits = tune.findLastIndex((n) => n.beat < half);
  const over = Math.abs((tune[waits + 1] as Sung).midi - (tune[waits] as Sung).midi);
  cost += over > 7 ? 2.5 : over > 5 ? 1 : 0;
  // About twenty notes in eight bars.
  return cost + 0.4 * Math.max(0, slots - 21);
}

/* ----------------------------------------------------------------------------------- writing */

/** How gladly a tune moves by so many steps of the scale. */
const GLADLY = [0.35, 5, 1.5, 0.75, 0.45, 0.25];

function sketch(random: Random, slots: readonly Slot[], wish: Wish): Sung[] | null {
  const { harmony, low, high, mode, ending, above, fades, recalls, bar = BEATS } = wish;
  const home = homeOf(mode);
  const half = (BARS * bar) / 2;
  // The line it has in mind: from the start over a small hill to the open end, then higher and home.
  const start = low + 2 + random() * (high - low) * 0.55;
  const hill = start + (random() - 0.4) * 9;
  const open = start + (random() - 0.5) * 6;
  const summit = fades ? start : Math.min(high, Math.max(start, hill, above ?? 0) + 1 + random() * 5); // prettier-ignore
  const top = fades ? half + 1 : half + 1 + random() * (2 * bar + 1);
  const mind = (beat: number) => {
    const along = (from: number, to: number, a: number, b: number) =>
      a + ((b - a) * (beat - from)) / Math.max(1, to - from);
    if (beat < bar + 2) return along(0, bar + 2, start, hill);
    if (beat < half) return along(bar + 2, half, hill, open);
    if (beat < top) return along(half, top, start, summit);
    return along(top, 2 * half, summit, (low + start) / 2);
  };
  const shift = pick(random, [0, 0, 0, 1, -1, 2]);
  const moved = wish.loops ? 0 : shift;
  const tune: Sung[] = [];
  let forced: number | undefined;
  for (let i = 0; i < slots.length; i++) {
    const { beat, beats } = slots[i] as Slot;
    const next = slots[i + 1];
    const before = tune[i - 1];
    const last = before ? before.midi : Math.round(start);
    const caught = i > 1 ? last - (tune[i - 2] as Sung).midi : 0;
    const chord = chordAt(harmony, standsOn({ beat, beats }, bar));
    const later = chordAt(harmony, beat + beats - 0.01);
    const strong = heavy({ beat, beats }, bar) || beats >= 2 || beat === chord.beat;
    const following = next && next.beat - beat - beats < 0.1 && next.beats >= 1 && (bar !== BEATS || barOf(next) === barOf({ beat })) ? chordAt(harmony, standsOn(next, bar)) : undefined; // prettier-ignore
    // The note in the same place of the bars that are answered, or of the first bar.
    const back = beat >= half && beat < half + 2 * bar ? half : beat >= 2 * bar && beat < 3 * bar ? 2 * bar : 0; // prettier-ignore
    const echoAt = back ? slots.findIndex((s) => s.beat === beat - back && s.beats === beats) : -1;
    const echo = tune[echoAt];
    const echoFrom = tune[echoAt - 1];
    const known = recalls?.[i];
    const knownFrom = recalls?.[i - 1];
    const options: (readonly [number, number])[] = [];
    for (let midi = Math.max(low, last - 9); midi <= Math.min(high, last + 9); midi++) {
      if (!chord.scale.includes(midi % 12)) continue;
      const steps = placeOf(midi) - placeOf(last);
      const size = Math.abs(steps);
      const semis = Math.abs(midi - last);
      if (before && semis !== 0 && !CLEAN[size]?.includes(semis)) continue;
      const firm = firmIn(chord, midi);
      if (!before && !firm) continue;
      if (before && semis > 4 && (beats < 1 || before.beats < 1)) continue;
      if (later !== chord && !firmIn(later, midi)) continue;
      let w = before ? (GLADLY[size] as number) : 1;
      if (!firm && (strong || beats >= 1)) {
        // It may lean on the chord if the next note can be the one it leans on.
        const rests = following && [1, 2].some((down) => firmIn(following, midi - down) && following.scale.includes((midi - down) % 12)); // prettier-ignore
        if (!rests || grinds(chord, midi)) continue;
        w *= strong ? (size === 1 ? 0.5 : 0.25) : 0.5;
      } else if (!firm && size !== 1) continue;
      const off = (midi - mind(beat)) / 3.4;
      w *= Math.exp(-0.5 * off * off);
      if (Math.abs(caught) > 4 && steps * caught >= 0) w *= 0.08;
      else if (Math.abs(caught) > 2 && size > 1) w *= 0.3;
      if (echo && back === half) {
        const aim = placeOf(echo.midi) + moved;
        w *= placeOf(midi) === aim ? 60 : Math.abs(placeOf(midi) - aim) === 1 ? 3 : 1;
      } else if (echo && echoFrom && steps === placeOf(echo.midi) - placeOf(echoFrom.midi)) w *= 4;
      if (known && beat < 2 * bar && known.beat === beat) {
        const wanted = knownFrom ? placeOf(known.midi) - placeOf(knownFrom.midi) : 0;
        if (knownFrom ? steps === wanted : midi === known.midi) w *= 12;
      }
      // The end is known before it is reached.
      const isHome = midi % 12 === home;
      if (!next && ending !== 'soft' && isHome !== (ending === 'home')) continue;
      if (beat < half && beat >= half - bar && beats >= 2 && isHome) continue;
      options.push([midi, w]);
    }
    if (forced !== undefined) {
      const melts = forced;
      const possible = options.some(([midi]) => midi === melts) || firmIn(chord, melts);
      if (!possible) return null;
      if (!next && ending !== 'soft' && (melts % 12 === home) !== (ending === 'home')) return null; // prettier-ignore
      tune.push({ beat, beats, midi: melts });
      forced = undefined;
      continue;
    }
    if (!options.length) return null;
    const midi = weighted(random, options);
    const leans = !firmIn(chord, midi) && (strong || beats >= 1);
    if (leans && following) forced = [1, 2].map((down) => midi - down).find((m) => firmIn(following, m)); // prettier-ignore
    tune.push({ beat, beats, midi, ...(leans && strong ? { leans } : {}) });
  }
  return tune;
}

/** How many tunes are tried for each one that is kept. */
export const TRIES = 200;

export function writeTheme(random: Random, wish: Wish): Sung[] {
  const idea = IDEAS[wish.idea ?? 0] as (typeof IDEAS)[number];
  let best: Sung[] | undefined;
  let least = Infinity;
  const round = wish.tries ?? TRIES;
  // Usually one round is enough. Where the rules leave little room, it goes on until one is found.
  for (let tried = 0; tried < round || (!best && tried < 40 * TRIES); tried++) {
    const slots = wish.rhythm?.(random) ?? rhythm(random, idea, wish.fades ?? false);
    const tune = sketch(random, slots, wish);
    if (!tune) continue;
    const cost = dislike(tune, wish, slots.length);
    if (cost >= least || faults(tune, wish).length || wish.known?.(tune)) continue;
    [best, least] = [tune, cost];
  }
  if (!best) throw new Error('No theme found');
  return best;
}

/* ------------------------------------------------------------------------------- dressing up */

/**
 * The same tune with a few ornaments: a quick turn, a note in passing, a little sigh. Every note one
 * remembers stays on its beat, and nothing rises to the highest note.
 */
export function ornament(
  random: Random,
  tune: readonly Sung[],
  harmony: readonly Harmony[],
  most: number,
  length = BEATS,
): Sung[] {
  const top = Math.max(...tune.map((n) => n.midi));
  const near = (midi: number, beat: number, up: number) => {
    const { scale } = chordAt(harmony, beat);
    for (let m = midi + up; Math.abs(m - midi) <= 2; m += up) if (scale.includes(m % 12)) return m;
    return undefined;
  };
  /** What a note may be split into. */
  const dressed = (note: Sung, next: Sung | undefined): Sung[] | undefined => {
    const { beat, beats, midi } = note;
    if (note.leans || !next || next.beat - beat - beats > 0.1 || beats < 1) return undefined;
    const split = (...parts: readonly (readonly [number, number | undefined])[]) => {
      let at = beat;
      const made: Sung[] = [];
      for (const [length, pitch] of parts) {
        if (pitch === undefined || (pitch !== midi && pitch >= top)) return undefined;
        made.push({ beat: at, beats: length, midi: pitch });
        at += length;
      }
      return made;
    };
    const move = next.midi - midi;
    const late = beat + beats - 0.5;
    const way = Math.sign(move);
    if (Math.abs(placeOf(next.midi) - placeOf(midi)) === 2)
      return split([beats - 0.5, midi], [0.5, near(midi, late, way)]);
    if (beats === 1.5) return split([1, midi], [0.25, near(midi, beat + 1, 1)], [0.25, midi]);
    if (move !== 0 && Math.abs(move) <= 2 && beats >= 2)
      return split([beats - 0.5, midi], [0.5, near(midi, late, -way)]);
    return undefined;
  };
  const places = tune.map((_, i) => i).filter((i) => dressed(tune[i] as Sung, tune[i + 1]));
  const chosen = new Set<number>();
  const taken = new Set<number>();
  while (places.length && chosen.size < most) {
    const [i] = places.splice(Math.floor(random() * places.length), 1) as [number];
    // Never two bars in a row, or the tune gets nervous.
    const bar = barOf(tune[i] as Sung, length);
    if (taken.has(bar) || taken.has(bar - 1) || taken.has(bar + 1)) continue;
    chosen.add(i);
    taken.add(bar);
  }
  return tune.flatMap((note, i) => (chosen.has(i) && dressed(note, tune[i + 1])) || [note]);
}
