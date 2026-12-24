/**
 * A quiet evening trio: soft piano, a walking double bass and brushes, with a vibraphone or guitar
 * now and then. Songs come and go, every chorus is played anew, and no figure returns for long.
 */
import { seededRandom } from '../../core/random';
import {
  EIGHTHS,
  pitches,
  SECTION_BARS,
  slotAt,
  songbook,
  type Chord,
  type Section,
  type Slot,
} from './changes';
import { TAKES, type Brush, type DrumBar, type Hit } from './drums';
import { between, ladder, nearest, pick, voiceLead, weighted, type Random } from './harmony';
import { change, freshMotif, tuneMemory, type Motif } from './motif';
import { tell, type Composer, type Instrument, type Note } from './note';
import { bassLine } from './walking';

export const JAZZ_RANGE = { low: 28, high: 84 } as const;
const SECTION = SECTION_BARS * EIGHTHS;

/** Speed, and how late the eighth notes between the beats come: about two to one. */
export function jazzFeel(seed: number) {
  const random = seededRandom(seed * 59 + 3);
  const bpm = 92 + Math.round(random() * 8);
  const swing = between(random, 0.63, 0.67);
  const beat = 60 / bpm;
  return {
    bpm,
    bar: beat * 4,
    /** Seconds from the start of a section to one of its eighth notes. */
    at: (step: number) => (Math.floor(step / 2) + (step % 2) * swing) * beat,
  };
}

type Singer = 'piano' | 'vibes' | 'guitar';
const SINGERS: Record<Singer, { low: number; high: number; aim: number; level: number }> = {
  piano: { low: 64, high: 84, aim: 72, level: 0.39 },
  vibes: { low: 62, high: 82, aim: 70, level: 0.3 },
  guitar: { low: 57, high: 77, aim: 66, level: 0.36 },
};

/** How loud each brush is in the ways the drummer plays. */
const DRUMMING = {
  none: { stir: 0, tap: 0, ride: 0 },
  stirring: { stir: 1, tap: 0.75, ride: 0 },
  tapping: { stir: 0.8, tap: 1, ride: 0 },
  riding: { stir: 0.6, tap: 0.75, ride: 1 },
} satisfies Record<string, Record<Brush, number>>;
type Drumming = keyof typeof DRUMMING;

interface Scene {
  singer: Singer;
  walks: boolean;
  drumming: Drumming;
  /** The melody rests for most of the section. */
  breath: boolean;
}

/** Loudness of each part against the others. Set by measurement. */
const LEVEL = { chords: 0.17, bass: 0.37 };
const BRUSH_LEVEL: Record<Brush, number> = { stir: 0.08, tap: 0.15, ride: 0.05 };

/** When the left hand comes down in a bar and for how many eighth notes, and how much it is liked. */
type Comp = readonly (readonly [step: number, length: number])[];
const COMPS: readonly (readonly [Comp, number])[] = [
  [[[0, 3], [3, 3]], 3], // prettier-ignore
  [[[0, 8]], 2],
  [[[3, 5]], 2],
  [[[0, 2], [5, 3]], 1.5], // prettier-ignore
  [[[2, 1], [5, 2]], 1.5], // prettier-ignore
  [[[1, 5]], 1.5],
  [[[0, 5], [7, 4]], 1.5], // prettier-ignore
  [[[3, 2], [7, 4]], 1], // prettier-ignore
  [[[2, 5]], 1],
  [[], 1],
];
const COMPS_FOR_TWO: readonly (readonly [Comp, number])[] = [
  [[[0, 3], [4, 3]], 2], // prettier-ignore
  [[[0, 3], [3, 4]], 3], // prettier-ignore
  [[[1, 2], [4, 3]], 1.5], // prettier-ignore
  [[[0, 4], [5, 2]], 1.5], // prettier-ignore
  [[[1, 2], [3, 4], [7, 3]], 1], // prettier-ignore
  [[[2, 1], [3, 5]], 1], // prettier-ignore
];

/** What the melody does in four times two bars. */
type Turn = 'ask' | 'answer' | 'close' | 'rest';
const TALKS: readonly (readonly Turn[])[] = [
  ['ask', 'answer', 'ask', 'close'],
  ['ask', 'ask', 'answer', 'close'],
  ['ask', 'answer', 'rest', 'close'],
  ['ask', 'rest', 'answer', 'close'],
  ['rest', 'ask', 'answer', 'rest'],
  ['ask', 'answer', 'close', 'rest'],
];
const BREATHS: readonly (readonly Turn[])[] = [
  ['rest', 'rest', 'ask', 'rest'],
  ['rest', 'ask', 'rest', 'rest'],
  ['rest', 'close', 'rest', 'rest'],
];

interface TuneNote {
  /** Eighth notes from the start of the section. */
  at: number;
  until: number;
  midi: number;
}

export interface JazzMusic {
  notes: Composer;
  /** Drum bars that begin within the span. */
  bars: (from: number, to: number) => DrumBar[];
  /** The chord at a time that has been composed. */
  chordAt: (time: number) => Chord;
}

export function jazzComposer(seed: number): JazzMusic {
  const feel = jazzFeel(seed);
  const nextSection = songbook();
  const memory = tuneMemory();
  const line = bassLine();
  const drumBars: DrumBar[] = [];
  const told: Section[] = [];
  const tides = [0, 1].map((n) => seededRandom(seed * 61 + n)() * 2 * Math.PI) as [number, number];
  let following: Section | undefined;
  let scene: Scene | undefined;
  let idea: Motif | undefined;
  let hand: number[] | null = null;
  let recentComps: Comp[] = [];
  /** The left hand has already played the first chord of the next bar. */
  let early = false;
  let brushes: Record<Brush, number> = DRUMMING.none;

  /** From 0 to 1: how lively the evening is, in slow waves of eleven and of four minutes. */
  const tide = (time: number) =>
    0.5 + 0.32 * Math.sin(time / 105 + tides[0]) + 0.18 * Math.sin(time / 41 + tides[1]);

  function newScene(random: Random, { song, chorus, place, part }: Section, last?: Scene): Scene {
    const [head, final] = [chorus === 0, chorus === song.choruses - 1];
    const solo = !head && !final;
    let singer = last?.singer ?? 'piano';
    if (place === 0)
      singer = solo ? weighted(random, [['piano', 3], ['vibes', 2], ['guitar', 1.6]]) : weighted(random, [['piano', 5], ['vibes', 1]]); // prettier-ignore
    let drumming = last?.drumming ?? 'none';
    if (!solo && place === 0) drumming = head && random() < 0.4 ? 'none' : 'stirring';
    else if (solo && (place === 0 || random() < 0.3))
      drumming = pick(random, (['stirring', 'tapping', 'tapping', 'riding'] as const).filter((d) => d !== last?.drumming)); // prettier-ignore
    return {
      singer,
      drumming,
      walks: solo || random() < (part === 'B' ? 0.6 : last?.walks ? 0.5 : 0.15),
      breath: !last?.breath && random() < (last ? 0.14 : 0.5),
    };
  }

  function melody(
    random: Random,
    section: Section,
    slots: Slot[],
    { singer, breath }: Scene,
    energy: number,
  ) {
    // prettier-ignore
    const { low, high, aim } = SINGERS[singer];
    const { song, part, chorus } = section;
    const solo = chorus > 0 && chorus < song.choruses - 1;

    const sing = ({ steps, waits }: Motif, begin: number, height: number, end: number) => {
      const starts = [begin];
      let clock = begin;
      for (const wait of waits) starts.push(Math.round((clock += wait)));
      const heard = starts.filter((s) => s < end);
      let last = height;
      return heard.map((at, n): TuneNote => {
        const until = heard[n + 1] ?? at + pick(random, [3, 4, 5, 6]);
        const long = until - at > 1;
        // A long note just before the bar already belongs to what comes next.
        const { chord } = slotAt(slots, long && at % 4 === 3 ? at + 1 : at);
        const step = n ? (steps[n - 1] as number) : 0;
        const rungs = ladder(pitches(chord, chord.colour.scale), low, high);
        const from = rungs.indexOf(nearest(rungs, last));
        let midi = rungs[Math.min(rungs.length - 1, Math.max(0, from + step))] as number;
        if (long || at % 4 === 0) {
          const firm = ladder(pitches(chord, chord.colour.rest), low, high);
          midi = nearest(firm.filter((m) => !step || m !== last), midi); // prettier-ignore
        }
        last = midi;
        return { at, until, midi };
      });
    };

    const own = song.motifs[part];
    if (solo && (!idea || random() < 0.5))
      idea = freshMotif(random, pick(random, energy > 0.5 ? [5, 6, 7, 8] : [4, 5, 6]), pick(random, [[1, 1, 1, 2], [1, 1, 2, 3], [1, 1, 1, 1, 3]])); // prettier-ignore
    let motif = solo && idea ? idea : own;
    if (chorus > 0 && random() < 0.6) motif = change(motif, random, 8);
    const base = aim + 7 * (energy - 0.5);
    let height = base;
    const tune: TuneNote[] = [];
    pick(random, breath ? BREATHS : TALKS).forEach((turn, n) => {
      if (turn === 'rest') return;
      const begin = n * 2 * EIGHTHS + pick(random, [0, 1, 1, 2, 3, 4]);
      if (turn !== 'ask') motif = change(motif, random, 8);
      height = turn === 'close' ? base - between(random, 1, 5) : turn === 'answer' ? height + between(random, -3, 1) : base + between(random, -2, 5); // prettier-ignore
      // It bends a little further until it is something not heard before.
      let shape = motif;
      let phrase: TuneNote[] = [];
      for (let attempt = 0; attempt < 12; attempt++) {
        phrase = sing(shape, begin, height + (attempt ? between(random, -4, 4) : 0), (n + 1) * 2 * EIGHTHS - 2); // prettier-ignore
        if (!memory.knows(phrase)) break;
        shape = change(shape, random, 8);
      }
      memory.keep(phrase);
      tune.push(...phrase);
    });
    return tune;
  }

  function drums(random: Random, now: Record<Brush, number>, drumming: Drumming): Hit[] {
    const hits: Hit[] = [];
    const hit = (drum: Brush, step: number, force: number, late: number, pan: number) => {
      if (now[drum] < 0.05) return;
      hits.push({
        drum,
        take: Math.floor(random() * TAKES),
        offset: feel.at(step) + late * random(),
        velocity: BRUSH_LEVEL[drum] * now[drum] * force * between(random, 0.82, 1.08),
        pan,
      });
    };
    for (const step of [0, 4]) hit('stir', step, step ? 0.9 : 1, 0.05, step ? 0.2 : -0.2);
    for (const step of [2, 6]) hit('tap', step, 0.9, 0.012, 0.1);
    const lightly = drumming === 'tapping' ? 1 : 0.3;
    for (const [step, chance] of [
      [0, 0.5],
      [3, 0.6],
      [4, 0.45],
      [7, 0.55],
    ] as const)
      // prettier-ignore
      if (random() < chance * lightly) hit('tap', step, 0.36, 0.01, 0.15);
    for (const step of [0, 2, 3, 4, 6, 7])
      if (random() < (step % 2 ? 0.6 : 0.88)) hit('ride', step, step % 2 ? 0.55 : step % 4 ? 1 : 0.8, 0.008, 0.3); // prettier-ignore
    return hits.sort((a, b) => a.offset - b.offset);
  }

  const notes = tell((index, start) => {
    const random = seededRandom(seed * 95_279 + index * 7919);
    const section = following ?? nextSection(random);
    // One section is always known ahead, so that everybody can lead into it.
    following = nextSection(random);
    told.push(section);
    scene = newScene(random, section, scene);
    const { singer, drumming, walks } = scene;
    const slots = [...section.slots, ...following.slots.map((s) => ({ ...s, start: s.start + SECTION }))]; // prettier-ignore
    const energy = tide(start);

    const played: Note[] = [];
    let strikes = index * 64;
    const add = (
      instrument: Instrument,
      midi: number,
      step: number,
      until: number,
      velocity: number,
      late: number,
      pan: number,
      strike?: number,
    ) => {
      const release = instrument === 'upright' ? 0.09 : 0.28;
      const offset = feel.at(step) + late;
      played.push({
        time: start + offset,
        midi,
        instrument,
        velocity,
        touch: Math.min(0.99, 0.55 * random() + 0.9 * velocity),
        attack: 0.004,
        duration: Math.max(0.12, feel.at(until) - offset) + release,
        release,
        pan,
        ...(strike === undefined ? {} : { strike }),
      });
    };

    const tune = melody(random, section, slots, scene, energy);
    const { level } = SINGERS[singer];
    tune.forEach(({ at, until, midi }, n) => {
      const swell = 1 - 0.05 * Math.abs((n % 8) - 3);
      // On the beat the melody leans back a little; between the beats all meet again.
      const late = at % 2 ? between(random, 0.004, 0.014) : between(random, 0.012, 0.032);
      const force = level * swell * between(random, 0.82, 1.04) * (0.94 + 0.12 * energy);
      add(singer, midi, at, until, force, late, 0.2);
      if (singer !== 'piano' || until - at < 3 || random() > 0.35) return;
      const { chord } = slotAt(slots, at % 4 === 3 ? at + 1 : at);
      const under = ladder(pitches(chord, chord.colour.rest), midi - 9, midi - 3);
      if (under.length) add('piano', pick(random, under), at, until, force * 0.6, late, 0.1);
    });

    const target = DRUMMING[drumming];
    const before = brushes;
    const voicings = new Map<Slot, number[]>();
    for (let bar = 0; bar < SECTION_BARS; bar++) {
      const first = bar * EIGHTHS;
      const here = slots
        .filter((s) => s.start >= first && s.start < first + EIGHTHS)
        .map((s) => ({ ...s, start: s.start - first }));

      // The left hand, lighter while the melody is busy.
      const busy = tune.filter((n) => n.at >= first && n.at < first + EIGHTHS).length;
      const cells = (here.length > 1 ? COMPS_FOR_TWO : COMPS).filter(
        ([comp]) => !recentComps.includes(comp) && !(early && comp[0]?.[0] === 0),
      );
      const chances = cells.map(([comp, liked], n) => [n, liked / (1 + (busy > 3 ? comp.length : 0))] as const); // prettier-ignore
      const comp = (cells[weighted(random, chances)] as (typeof cells)[number])[0];
      recentComps = [comp, ...recentComps].slice(0, 2);
      early = comp.at(-1)?.[0] === 7;
      for (const [step, length] of comp) {
        const at = first + step;
        const slot = slotAt(slots, at % 4 === 3 ? at + 1 : at);
        let voicing = voicings.get(slot);
        if (!voicing) {
          const { chord, start: opens, length: lasts } = slot;
          // No finger lies a half tone under a long note of the melody.
          const above = tune.filter((n) => n.until - n.at > 1 && n.at < opens + lasts && n.until > opens).map((n) => n.midi % 12); // prettier-ignore
          const hands = chord.colour.hands.map((steps) => pitches(chord, steps));
          const clear = hands.filter((h) => !h.some((pc) => above.includes((pc + 1) % 12)));
          voicing = voiceLead(pick(random, clear.length ? clear : hands), hand, 58);
          voicings.set(slot, voicing);
          hand = voicing;
        }
        const force = LEVEL.chords * between(random, 0.8, 1.08) * (step % 2 ? 0.95 : 1) * (singer === 'piano' ? 1 : 1.12); // prettier-ignore
        const until = at + length * between(random, 0.75, 1);
        const spread = between(random, 0.004, 0.014);
        const late = between(random, 0.006, 0.02);
        const strike = ++strikes;
        voicing.forEach((midi, n) =>
          add('piano', midi, at, until, force * between(random, 0.85, 1.05), late + spread * n, -0.4 + 0.1 * n, strike)); // prettier-ignore
      }

      for (const note of line(random, here, slotAt(slots, first + EIGHTHS).chord, walks)) {
        const accent = note.at % 4 === 2 ? 1.04 : 0.98;
        const force = LEVEL.bass * note.force * accent * between(random, 0.88, 1.04);
        add('upright', note.midi, first + note.at, first + note.until, force, 0.007 * random(), 0);
      }

      // The brushes come and go over four bars.
      const share = Math.min(1, (bar + 1) / 4);
      brushes = { ...target };
      for (const brush of Object.keys(target) as Brush[])
        brushes[brush] = before[brush] * (1 - share) + target[brush] * share;
      drumBars.push({ time: start + bar * feel.bar, hits: drums(random, brushes, drumming) });
    }
    return { length: SECTION_BARS * feel.bar, notes: played };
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
    chordAt(time) {
      const bar = time / feel.bar + 1e-6;
      const { slots } = told[Math.floor(bar / SECTION_BARS)] as Section;
      return slotAt(slots, (bar % SECTION_BARS) * EIGHTHS).chord;
    },
  };
}
