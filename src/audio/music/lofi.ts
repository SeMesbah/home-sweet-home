/**
 * Mellow beats that never go round in a circle. Chords wander by the same rules as the rest of the
 * music, every bar of drums is played anew, and patterns, instruments and parts change over minutes.
 */
import { seededRandom } from '../../core/random';
import type { Drum, DrumBar, Hit } from './drums';
import { TAKES } from './drums';
import {
  between,
  calmScale,
  chordWalk,
  ladder,
  nearest,
  pick,
  tonalPlan,
  voiceLead,
  weighted,
  type Chord,
  type Random,
} from './harmony';
import { change, freshMotif, newTune, tuneMemory, type Motif } from './motif';
import { tell, type Composer, type Instrument, type Note } from './note';

export const BEATS_RANGE = { low: 34, high: 83 } as const;
export const PHRASE_BARS = 4;
/** Places in a bar are counted in sixteenth notes. */
const STEPS = 16;

/** Speed, and how late the notes between the beats come. */
export function beatFeel(seed: number) {
  const random = seededRandom(seed * 53 + 1);
  const bpm = 71 + Math.round(random() * 11);
  const beat = 60 / bpm;
  const lateEighth = between(random, 0.53, 0.57);
  const lateSixteenth = between(random, 0.57, 0.62);
  const eighth = (n: number) => (Math.floor(n / 2) + (n % 2) * lateEighth) * beat;
  return {
    bpm,
    bar: beat * 4,
    /** Seconds from the start of a bar to one of its sixteenth notes. */
    at(step: number): number {
      const from = eighth(Math.floor(step / 2));
      return from + (step % 2) * lateSixteenth * (eighth(Math.floor(step / 2) + 1) - from);
    },
  };
}

type Levels = Record<'chords' | 'bass' | 'kick' | 'brush' | 'hat' | 'tune' | 'pad', number>;

const SCENES = {
  settle: { chords: 1, bass: 0.85, kick: 0, brush: 0.55, hat: 0, tune: 0.4, pad: 0.6 },
  groove: { chords: 1, bass: 1, kick: 1, brush: 0.9, hat: 0.7, tune: 0, pad: 0 },
  full: { chords: 0.95, bass: 1, kick: 1, brush: 1, hat: 1, tune: 1, pad: 0 },
  airy: { chords: 1, bass: 0.95, kick: 0.85, brush: 0, hat: 0.8, tune: 0.8, pad: 0.5 },
  bare: { chords: 1, bass: 1, kick: 0.95, brush: 0.7, hat: 0, tune: 0.7, pad: 0.4 },
  quiet: { chords: 1.15, bass: 0.75, kick: 0, brush: 0, hat: 0, tune: 0.8, pad: 1 },
} satisfies Record<string, Levels>;
type Scene = keyof typeof SCENES;

const NEXT_SCENE: Record<Scene, readonly (readonly [Scene, number])[]> = {
  settle: [['groove', 3], ['bare', 1]], // prettier-ignore
  groove: [['full', 3], ['airy', 1], ['bare', 1]], // prettier-ignore
  full: [['groove', 2], ['airy', 2], ['bare', 1]], // prettier-ignore
  airy: [['full', 2], ['groove', 2]], // prettier-ignore
  bare: [['full', 2], ['groove', 2], ['airy', 1]], // prettier-ignore
  quiet: [['settle', 2], ['bare', 1]], // prettier-ignore
};

/** How a chord is played: held, with an answer after it, or one note after the other. */
type Style = 'held' | 'answered' | 'broken';
/** The way the drummer feels like playing for a while. */
type Drumming = 'boom' | 'lazy' | 'rolling';

interface Mood {
  scene: Scene;
  style: Style;
  drumming: Drumming;
  chordsOn: 'keys' | 'guitar';
  tuneOn: 'vibes' | 'keys' | 'guitar';
  register: number;
  motif: Motif;
  /** How busy the hats are, from 0 to 1. */
  busy: number;
}

interface Slot {
  chord: Chord;
  hand: number[];
  /** First sixteenth and length, counted within the phrase. */
  start: number;
  length: number;
}

const SLOT_SHAPES = [
  [16, 16, 16, 16],
  [16, 16, 16, 16],
  [16, 16, 16, 8, 8],
  [32, 16, 16],
  [16, 16, 32],
  [16, 8, 8, 16, 16],
] as const;

/** Kicks beside the one on the first beat, and how much each place is liked. */
const KICKS: Record<Drumming, readonly (readonly [number, number])[]> = {
  boom: [[8, 3], [10, 3], [7, 1], [14, 0.5]], // prettier-ignore
  lazy: [[10, 3], [11, 1.5], [6, 1]], // prettier-ignore
  rolling: [[7, 3], [10, 2.5], [6, 1.5], [14, 1]], // prettier-ignore
};

/** Loudness of each part against the others. Set by measurement. */
const LEVEL = { chords: 0.3, bass: 0.5, tune: 0.3, pad: 0.13 };
const DRUM_LEVEL: Record<Drum, number> = {
  kick: 0.28,
  brush: 0.2,
  swish: 0.08,
  hat: 0.1,
  tick: 0.05,
};

export interface BeatMusic {
  notes: Composer;
  /** Drum bars that begin within the span. */
  bars: (from: number, to: number) => DrumBar[];
}

export function beatComposer(seed: number): BeatMusic {
  const feel = beatFeel(seed);
  const plan = tonalPlan(seed);
  const walk = chordWalk();
  const memory = tuneMemory();
  const drumBars: DrumBar[] = [];
  let mood: Mood | undefined;
  let hand: number[] | null = null;
  let phrasesLeft = 0;
  let untilQuiet = 0;
  let levels: Levels = SCENES.settle;
  let slots: Slot[] = [];
  let following: Slot[] = [];
  let before = levels;

  function newMood(random: Random, last?: Mood): Mood {
    let scene: Scene = 'settle';
    if (last) scene = untilQuiet <= 0 ? 'quiet' : weighted(random, NEXT_SCENE[last.scene]);
    if (!last || scene === 'quiet') untilQuiet = 20 + Math.floor(random() * 14);
    phrasesLeft =
      scene === 'settle' ? 2 : scene === 'quiet' ? pick(random, [3, 4]) : 2 + Math.floor(random() * 5); // prettier-ignore
    // Not everything changes at once, so that one mood leads into the next.
    const keep = <T>(value: T | undefined, chance: number, make: () => T): T =>
      value !== undefined && random() < chance ? value : make();
    const chordsOn = keep(last?.chordsOn, 0.7, () => weighted(random, [['keys', 3], ['guitar', 1.3]])); // prettier-ignore
    const singers = (['vibes', 'keys', 'guitar'] as const).filter((s) => s !== last?.tuneOn);
    return {
      scene,
      style: weighted(random, [['held', 2], ['answered', 3], ['broken', scene === 'quiet' ? 6 : 1.5]]), // prettier-ignore
      drumming: keep(last?.drumming, 0.6, () => pick(random, ['boom', 'lazy', 'rolling'])),
      chordsOn,
      tuneOn: keep(last?.tuneOn, 0.4, () => pick(random, singers)),
      register: keep(last?.register, 0.5, () => pick(random, [62, 64, 66])),
      motif: last && random() < 0.6 ? change(last.motif, random) : freshMotif(random, pick(random, [3, 4, 4, 5]), [2, 2, 3, 4]), // prettier-ignore
      busy: random(),
    };
  }

  function newSlots(random: Random, time: number, register: number): Slot[] {
    let start = 0;
    return pick(random, SLOT_SHAPES).map((length) => {
      const chord = walk(random, plan(time));
      hand = voiceLead(chord.tones, hand, register);
      const slot = { chord, hand, start, length };
      start += length;
      return slot;
    });
  }

  function drums(
    random: Random,
    level: Levels,
    { drumming, busy }: Mood,
    kicks: number[],
    last: boolean,
  ) {
    // prettier-ignore
    const hits: Hit[] = [];
    const hit = (drum: Drum, step: number, velocity: number, late: number, pan = 0) =>
      hits.push({
        drum,
        take: Math.floor(random() * TAKES),
        offset: feel.at(step) + late * random(),
        velocity: DRUM_LEVEL[drum] * velocity,
        pan,
      });
    if (level.kick > 0.05)
      for (const step of kicks) hit('kick', step, level.kick * (step ? between(random, 0.6, 0.8) : between(random, 0.9, 1)), 0.007); // prettier-ignore
    if (level.brush > 0.05) {
      // Two and four come a little late: that is what makes it lean back.
      for (const step of drumming === 'lazy' && random() < 0.4 ? [12] : [4, 12]) {
        hit('brush', step, level.brush * between(random, 0.85, 1), 0.012, 0.08);
        (hits.at(-1) as Hit).offset += 0.008;
      }
      for (const step of [3, 7, 9, 14, 15])
        if (random() < (drumming === 'rolling' ? 0.2 : 0.1))
          hit('brush', step, level.brush * between(random, 0.18, 0.33), 0.01, 0.12);
      for (const step of [0, 8])
        if (random() < (drumming === 'lazy' ? 0.8 : 0.35)) hit('swish', step, level.brush * between(random, 0.6, 1), 0.02, -0.15); // prettier-ignore
      // A phrase may end with a few light strokes, no louder than the rest.
      if (last && random() < 0.4)
        for (const step of [13, 14, 15])
          if (random() < 0.65) hit('brush', step, level.brush * between(random, 0.22, 0.42), 0.008, 0.2); // prettier-ignore
    }
    if (level.hat > 0.05)
      for (let step = 0; step < STEPS; step++) {
        const off = step % 4 === 2;
        const chance = off ? 0.92 : step % 2 === 0 ? 0.35 + 0.5 * busy : 0.05 + 0.12 * busy;
        if (random() >= chance) continue;
        const accent = off ? 0.85 : step % 2 === 0 ? 0.6 : 0.35;
        hit('hat', step, level.hat * accent * between(random, 0.75, 1.2), 0.009, -0.25);
      }
    // Dust on the record. It keeps turning through the quiet stretches too.
    const wait = () => -Math.log(1 - random()) * 0.4;
    for (let at = wait(); at < feel.bar; at += wait())
      hits.push({
        drum: 'tick',
        take: Math.floor(random() * TAKES),
        offset: at,
        velocity: DRUM_LEVEL.tick * (0.15 + 0.85 * random() ** 3),
        pan: 1.2 * (random() - 0.5),
      });
    return hits.sort((a, b) => a.offset - b.offset);
  }

  const notes = tell((index, start) => {
    const random = seededRandom(seed * 104729 + index * 7919);
    const inPhrase = index % PHRASE_BARS;
    if (inPhrase === 0) {
      before = levels;
      if (!mood || phrasesLeft <= 0) mood = newMood(random, mood);
      levels = SCENES[mood.scene];
      phrasesLeft--;
      untilQuiet--;
      // One phrase is always known ahead, so that the bass can walk towards it.
      if (index === 0) following = newSlots(random, start, mood.register);
      slots = following;
      following = newSlots(random, start + PHRASE_BARS * feel.bar, mood.register);
    }
    const { style: usual, drumming, chordsOn, tuneOn } = mood as Mood;
    // Parts swell in and out over a whole phrase, so none begins or ends abruptly.
    const share = (inPhrase + 1) / PHRASE_BARS;
    const level = { ...levels };
    for (const part of Object.keys(level) as (keyof Levels)[])
      level[part] = before[part] * (1 - share) + levels[part] * share;

    const from = inPhrase * STEPS;
    const kicks = [0];
    for (let n = random() < 0.35 ? 2 : 1; n > 0; n--) {
      const step = weighted(random, KICKS[drumming]);
      if (kicks.every((k) => Math.abs(k - step) > 1)) kicks.push(step);
    }
    kicks.sort((a, b) => a - b);
    drumBars.push({
      time: start,
      hits: drums(random, level, mood as Mood, kicks, inPhrase === PHRASE_BARS - 1),
    });

    const played: Note[] = [];
    let strikes = index * 16;
    let together: number | undefined;
    const add = (
      instrument: Instrument,
      midi: number,
      step: number,
      until: number,
      velocity: number,
      late: number,
      pan: number,
    ) => {
      if (velocity < 0.02) return;
      const release = instrument === 'bass' ? 0.12 : 0.35;
      const offset = feel.at(step) + late;
      const end = until >= STEPS ? feel.bar + 0.04 : feel.at(until);
      played.push({
        time: start + offset,
        midi,
        instrument,
        velocity,
        touch: Math.min(0.99, 0.65 * random() + 0.5 * velocity),
        attack: 0.004,
        duration: Math.max(0.35, end - offset) + release,
        release,
        pan,
        ...(together === undefined ? {} : { strike: together }),
      });
    };

    for (const slot of slots) {
      if (slot.start >= from + STEPS || slot.start + slot.length <= from) continue;
      const { chord } = slot;
      const begin = Math.max(0, slot.start - from);
      const end = Math.min(STEPS, slot.start + slot.length - from);
      const whole = end - begin === STEPS;
      const next = [...slots, ...following.map((s) => ({ ...s, start: s.start + PHRASE_BARS * STEPS }))].find((s) => s.start === from + end); // prettier-ignore
      const root = nearest([24, 36, 48].map((o) => o + chord.root), 42); // prettier-ignore

      const style = random() < 0.72 ? usual : pick(random, ['held', 'answered'] as const);
      const touch = LEVEL.chords * level.chords * between(random, 0.88, 1.06);
      const side = (n: number) => -0.3 + n * 0.2;
      const low = root < 45 ? root + 12 : root;
      together = ++strikes;
      // The root gives the chord its ground, softly while the bass is there.
      add(chordsOn, low, begin, end, touch * (0.95 - 0.35 * level.bass), 0.01 * random(), 0);
      if (style === 'broken' && whole) {
        together = undefined;
        const order = pick(random, [[0, 1, 2, 3], [0, 2, 1, 3], [1, 0, 2, 3], [0, 2, 3, 1]]); // prettier-ignore
        let step = pick(random, [1, 2, 2]);
        for (const n of order) {
          add(chordsOn, slot.hand[n] as number, step, end, touch * between(random, 0.95, 1.2), 0.012 * random(), side(n)); // prettier-ignore
          step += pick(random, [2, 2, 3]);
        }
      } else {
        const again = style === 'answered' && whole ? pick(random, [5, 6, 7, 8, 10, 10, 11]) : null;
        const spread = between(random, 0.008, 0.024);
        const strike = (step: number, until: number, force: number, voices: number[]) =>
          voices.forEach(
            (midi, n) =>
            add(chordsOn, midi, step, until, force * between(random, 0.88, 1.08), spread * n + 0.006 * random(), side(n)), // prettier-ignore
          );
        strike(begin, again ?? end, touch, slot.hand);
        together = ++strikes;
        if (again !== null)
          strike(again, end, touch * 0.62, random() < 0.5 ? slot.hand.slice(1) : slot.hand);
      }
      together = undefined;
      if (level.pad > 0.05 && slot.start >= from)
        for (const n of [0, 2])
          played.push({
            time: start + feel.at(begin),
            midi: slot.hand[n] as number,
            instrument: 'pad',
            velocity: LEVEL.pad * level.pad,
            touch: 0,
            attack: 0.9,
            duration: (slot.length / STEPS) * feel.bar + 1.4,
            release: 1.4,
            pan: n ? 0.3 : -0.3,
          });

      // The bass, together with the kick.
      const force = LEVEL.bass * level.bass * between(random, 0.9, 1.02);
      const target = next && nearest([24, 36, 48].map((o) => o + next.chord.root), 42); // prettier-ignore
      const walks = whole && target !== undefined && random() < 0.32;
      const last = walks ? 14 : end;
      const second = kicks.find((k) => k >= 6) ?? pick(random, [6, 8, 10]);
      const plays = whole && random() < 0.8;
      add('bass', root, begin, plays ? second : last, force, 0.004 * random(), 0);
      if (plays) {
        const fifth = (root + 7) % 12;
        const other = chord.tones.includes(fifth) ? nearest(ladder([fifth], 34, 52), root) : root;
        const midi = weighted(random, [[root, 3], [other, 1.6]]); // prettier-ignore
        add('bass', midi, second, last, force * 0.72, 0.008 * random(), 0);
      }
      if (walks) {
        const near = ladder(calmScale(chord.tonic), 34, 52).filter((m) => m !== target && Math.abs(m - target) <= 3); // prettier-ignore
        if (near.length) add('bass', pick(random, near), 14, end, force * 0.6, 0.006 * random(), 0);
      }

      // Now and then a few notes of a tune, landing on a note of the chord.
      if (begin > 0 || level.tune < 0.05 || random() > 0.55) continue;
      const scale = ladder(calmScale(chord.tonic), 66, tuneOn === 'vibes' ? 83 : 79);
      const landing = scale.filter((m) => chord.tones.includes(m % 12));
      const idea = random() < 0.35 ? (mood as Mood).motif : change((mood as Mood).motif, random);
      const tune = newTune(memory, random, idea, scale, between(random, 68, 77), landing);
      const first = pick(random, [1, 2, 3, 4, 6]);
      tune.forEach((note, n) => {
        const step = first + Math.round(note.at);
        const until = first + Math.round(tune[n + 1]?.at ?? note.at + 6);
        if (step < STEPS)
          add(tuneOn, note.midi, step, Math.max(step + 2, until + 1), LEVEL.tune * level.tune * between(random, 0.75, 1), 0.014 * random(), 0.25); // prettier-ignore
      });
    }
    return { length: feel.bar, notes: played };
  });

  return {
    notes,
    bars(from, to) {
      notes(from, to);
      const first = Math.max(0, Math.floor(from / feel.bar) - 1);
      return drumBars
        .slice(first, Math.ceil(to / feel.bar) + 1)
        .filter((bar) => bar.time >= from && bar.time < to);
    },
  };
}
