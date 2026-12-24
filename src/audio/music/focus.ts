/**
 * Music to work beside: quiet, dull and unhurried, but a piece that goes somewhere. Slow chords
 * follow one another over shared notes; small motifs come back turned, thinned or slowed down, and
 * every few minutes the key area, the register and the instruments change. No beat, no lead tune.
 */
import { seededRandom } from '../../core/random';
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
  type Random,
  type Section,
} from './harmony';
import { change, freshMotif, newTune, tuneMemory, type Motif } from './motif';
import { tell, type Composer, type Instrument, type Note } from './note';

export const FOCUS_BPM = 120;
/** Every note sits on 32nd notes, where the focus pulse has its peaks: free, but never against it. */
export const FOCUS_GRID = 60 / FOCUS_BPM / 8;
export const FOCUS_RANGE = { low: 36, high: 81 } as const;

/** The pieces to choose from, checked by measuring them. */
export const MUSIC_SEEDS = [4, 5, 6, 7, 8, 11, 20, 22, 23, 24] as const;

/** What plays in a section. The numbers are loudness, set so that all are about equally loud. */
interface Texture {
  pad: number;
  strings: number;
  low: number;
  /** The chord, touched one note after the other. */
  chord: number;
  motif: number;
  chordOn: 'piano' | 'vibes';
  motifOn: 'piano' | 'vibes';
  /** How often a motif is heard over a chord. */
  often: number;
}

const TEXTURES = {
  piano: { pad: 0.17, strings: 0.08, low: 0.5, chord: 0.5, motif: 0.48, chordOn: 'piano', motifOn: 'piano', often: 0.8 }, // prettier-ignore
  pianoAndPad: { pad: 0.24, strings: 0, low: 0.4, chord: 0.36, motif: 0.4, chordOn: 'piano', motifOn: 'piano', often: 0.65 }, // prettier-ignore
  bells: { pad: 0.26, strings: 0, low: 0.38, chord: 0.36, motif: 0.3, chordOn: 'piano', motifOn: 'vibes', often: 0.6 }, // prettier-ignore
  strings: { pad: 0.16, strings: 0.3, low: 0, chord: 0.38, motif: 0.4, chordOn: 'piano', motifOn: 'piano', often: 0.5 }, // prettier-ignore
  haze: { pad: 0.27, strings: 0.14, low: 0, chord: 0.24, motif: 0.3, chordOn: 'vibes', motifOn: 'piano', often: 0.4 }, // prettier-ignore
} satisfies Record<string, Texture>;
type TextureName = keyof typeof TEXTURES;

/** Seconds over which one texture gives way to the next. */
const MELT = 45;

interface Scene {
  texture: Texture;
  name: TextureName;
  /** Middle of the hands, as a MIDI note. */
  register: number;
  /** Usual seconds for a chord. */
  chordSeconds: number;
  motifs: Motif[];
}

const onGrid = (seconds: number) => Math.round(seconds / FOCUS_GRID) * FOCUS_GRID;
const WAITS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export function focusComposer(seed: number): Composer {
  const plan = tonalPlan(seed);
  const walk = chordWalk();
  const memory = tuneMemory();
  let section: Section | undefined;
  let scene: Scene | undefined;
  let earlier: Scene | undefined;
  let hand: number[] | null = null;
  /** Chords until the next stretch with very little in it, and how many of those are left. */
  let untilStill = 9;
  let still = 0;

  function newScene(random: Random, before?: Scene): Scene {
    const names = (Object.keys(TEXTURES) as TextureName[]).filter((n) => n !== before?.name);
    const name = before ? pick(random, names) : pick(random, ['piano', 'pianoAndPad'] as const);
    const fresh = () => freshMotif(random, pick(random, [3, 3, 4, 4, 5]), WAITS);
    return {
      texture: TEXTURES[name],
      name,
      register: before ? nearest([60, 62, 64, 66].filter((r) => r !== before.register), between(random, 59, 67)) : 63, // prettier-ignore
      chordSeconds: between(random, 10, 15.5),
      // One idea of the last section lives on beside a new one.
      motifs: before ? [change(pick(random, before.motifs), random), fresh()] : [fresh(), fresh()],
    };
  }

  return tell((index, start) => {
    const random = seededRandom(seed * 8191 + index * 7907);
    const here = plan(start);
    if (here !== section) {
      earlier = scene;
      scene = newScene(random, scene);
      section = here;
    }
    const now = scene as Scene;
    // During the change each chord belongs to one side or the other, more and more to the new one.
    const melted = !earlier || random() < (start - here.start) / MELT;
    const { texture, register } = melted ? now : (earlier as Scene);

    if (still > 0) still--;
    else if (--untilStill <= 0) {
      still = pick(random, [1, 2, 2, 3]);
      untilStill = 9 + Math.floor(random() * 10);
    }
    const sparse = still > 0;

    const chord = walk(random, here);
    hand = voiceLead(chord.tones, hand, register);
    const length = onGrid(
      Math.min(20, Math.max(8, now.chordSeconds * between(random, 0.75, 1.3) * (sparse ? 1.1 : 1))),
    );
    const notes: Note[] = [];
    const add = (
      instrument: Instrument,
      midi: number,
      at: number,
      velocity: number,
      pan: number,
      held?: { attack: number; duration: number; release: number },
    ) =>
      notes.push({
        time: start + onGrid(at),
        // A vibraphone has no low notes.
        midi: instrument === 'vibes' && midi < 58 ? midi + 12 : midi,
        instrument,
        velocity: velocity * (0.86 + 0.28 * random()),
        touch: Math.min(0.99, 0.75 * random() + velocity * 0.4),
        attack: 0.004,
        duration: 9,
        release: 0.5,
        pan,
        ...held,
      });

    // Held notes: an open position, the second highest finger moved an octave down.
    const open = [(hand[2] as number) - 12, hand[0], hand[1], hand[3]] as number[];
    const swell = () => ({
      attack: between(random, 2.4, 3.6),
      duration: length + 3.5,
      release: 3.4,
    });
    const padLevel = texture.pad * (sparse ? 1.25 : 1);
    if (padLevel > 0)
      open.forEach((midi, n) => {
        // Now and then a finger is lifted, so that the chord is not always equally full.
        if (n !== 1 && random() < 0.14) return;
        add('pad', midi, n * 0.25 * random(), padLevel, -0.3 + n * 0.2, swell());
      });
    if (texture.strings > 0) {
      const root = nearest([36, 48, 60].map((o) => o + chord.root), 45); // prettier-ignore
      add('strings', root, 0, texture.strings, -0.1, swell());
      const upper = open.filter((m) => m - root >= 5 && m <= 66);
      if (upper.length)
        add('strings', pick(random, upper), 0.5, texture.strings * 0.8, 0.2, swell());
    }

    // The hands touch the chord.
    let at = between(random, 0, 0.4);
    if (texture.low > 0 && random() < 0.8) {
      const root = nearest([24, 36, 48].map((o) => o + chord.root), 46); // prettier-ignore
      add('piano', root, at, texture.low * (sparse ? 0.7 : 1), -0.1);
      at += pick(random, [0.25, 0.5, 0.75, 1]);
    }
    const count = sparse ? 1 : weighted(random, [[2, 3], [3, 4], [4, 2]]); // prettier-ignore
    let fingers = [...hand].sort(() => random() - 0.5).slice(0, count);
    fingers.sort((a, b) => a - b);
    if (random() < 0.25) fingers = fingers.reverse();
    for (const midi of fingers) {
      add(texture.chordOn, midi, at, texture.chord, 0.12);
      at += pick(random, [0.25, 0.375, 0.5, 0.5, 0.75, 1, 1.5]);
    }

    // And a small motif over it, never quite as it was before.
    if (!sparse && random() < texture.often) {
      const m = Math.floor(random() * now.motifs.length);
      const motif = change(now.motifs[m] as Motif, random);
      if (random() < 0.3) now.motifs[m] = motif;
      const scale = ladder(calmScale(chord.tonic), register, 81);
      const landing = scale.filter((n) => chord.tones.includes(n % 12));
      const tune = newTune(
        memory,
        random,
        motif,
        scale,
        register + between(random, 5, 13),
        landing,
      );
      const begin = at + between(random, 0.75, 2.5);
      const pace = pick(random, [1, 1, 1.25, 1.5]);
      const side = texture.motifOn === 'vibes' ? 0.3 : 0.2;
      tune.forEach((note, n) => {
        const time = begin + note.at * pace;
        if (time < length - 0.5) add(texture.motifOn, note.midi, time, texture.motif * (n ? 0.9 : 1), side); // prettier-ignore
      });
      // Rarely an echo from another corner of the room: the last two notes, an octave away.
      const ends = begin + (tune.at(-1)?.at ?? 0) * pace;
      if (random() < 0.22 && ends + 3.5 < length) {
        const other = texture.motifOn === 'vibes' ? 'piano' : 'vibes';
        tune.slice(-2).forEach((note, n) => {
          const midi = note.midi > 74 ? note.midi - 12 : note.midi;
          add(
            other,
            midi,
            ends + 1.5 + n * pick(random, [0.75, 1, 1.25]),
            texture.motif * 0.55,
            -0.3,
          );
        });
      }
    } else if (length - at > 6) {
      // A single note, so that nobody waits for the next chord.
      add(
        texture.chordOn,
        pick(random, hand),
        between(random, 0.45, 0.65) * length,
        texture.chord * 0.7,
        0.12,
      );
    }
    return { length, notes };
  });
}
