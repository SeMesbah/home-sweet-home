/**
 * Music to rest to: warm and gently melodic. Phrases of four chords ask and answer: the first half
 * of a melody stays open, the second takes it up in another form and comes to rest. Then there is
 * room to breathe. Chords, accompaniment and instruments keep changing.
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

export const REST_BPM = 63;
export const REST_BEAT = 60 / REST_BPM;
export const REST_RANGE = { low: 36, high: 83 } as const;

type Singer = 'piano' | 'guitar' | 'vibes';
/** What lies under the melody: notes one by one, a chord spread slowly, two by two, or almost nothing. */
type Ground = 'broken' | 'spread' | 'pairs' | 'bare';

interface Scene {
  singer: Singer;
  player: 'piano' | 'guitar';
  register: number;
  motif: Motif;
  strings: boolean;
}

interface Phrase {
  ground: Ground;
  /** Beats of each chord. */
  beats: number[];
  question: Motif;
  answer: Motif;
  aim: number;
  /** Chords that pass without a melody after the answer. */
  rests: number;
}

const WAITS = [0.5, 1, 1, 1.5, 2] as const;
const LEVEL = { pad: 0.23, strings: 0.15, bass: 0.42, ground: 0.27, tune: 0.46 };
const SHAPES = [
  [8, 8, 8, 8],
  [8, 8, 8, 8],
  [6, 6, 8, 8],
  [8, 4, 4, 8],
  [8, 8, 6, 10],
  [6, 8, 6, 8],
] as const;

export function restComposer(seed: number): Composer {
  const plan = tonalPlan(seed);
  const walk = chordWalk();
  const memory = tuneMemory();
  let section: Section | undefined;
  let scene: Scene | undefined;
  let phrase: Phrase | undefined;
  let place = 0;
  let hand: number[] | null = null;
  let spare = 0;

  function newScene(random: Random, before?: Scene): Scene {
    const singers = (['piano', 'guitar', 'vibes'] as const).filter((s) => s !== before?.singer);
    const singer = pick(random, singers);
    return {
      singer,
      player: singer === 'piano' ? 'guitar' : singer === 'guitar' ? 'piano' : pick(random, ['piano', 'guitar']), // prettier-ignore
      register: pick(
        random,
        [60, 62, 64].filter((r) => r !== before?.register),
      ),
      motif: before && random() < 0.6 ? change(before.motif, random) : freshMotif(random, pick(random, [3, 4, 4, 5]), WAITS), // prettier-ignore
      strings: before ? !before.strings : false,
    };
  }

  function newPhrase(random: Random, { motif }: Scene, before?: Phrase): Phrase {
    // Every other phrase picks up the thread of the last one, the others go back to the motif.
    const question = change(before && random() < 0.5 ? before.answer : motif, random);
    return {
      ground: weighted(
        random,
        ([['broken', 4], ['spread', 3], ['pairs', 3], ['bare', 1.5]] as const).filter(([g]) => g !== before?.ground), // prettier-ignore
      ),
      beats: [...pick(random, SHAPES)],
      question,
      answer: change(question, random),
      aim: between(random, 69, 76),
      rests: weighted(random, [[0, 2], [1, 4], [2, 1.5]]), // prettier-ignore
    };
  }

  return tell((index, start) => {
    const random = seededRandom(seed * 4093 + index * 7919);
    const here = plan(start);
    if (!phrase || place >= phrase.beats.length + phrase.rests) {
      // A new section waits for the phrase to end.
      if (here !== section) {
        scene = newScene(random, scene);
        section = here;
      }
      phrase = newPhrase(random, scene as Scene, phrase);
      place = 0;
      spare = pick(random, [6, 8, 8]);
    }
    const { singer, player, register, strings } = scene as Scene;
    const { ground, beats, question, answer, aim } = phrase;
    const resting = place >= beats.length;
    const count = beats[place] ?? spare;
    const length = count * REST_BEAT;

    // The phrase leans towards home at its end.
    const chord = walk(random, section as Section, place === beats.length - 1 ? 5 : 1);
    hand = voiceLead(chord.tones, hand, register);
    const notes: Note[] = [];
    const add = (
      instrument: Instrument,
      midi: number,
      beat: number,
      velocity: number,
      pan: number,
      held?: { attack: number; duration: number; release: number },
    ) => {
      const late = 0.02 * random();
      if (beat * REST_BEAT + late >= length) return;
      notes.push({
        time: start + beat * REST_BEAT + late,
        midi,
        instrument,
        velocity: velocity * (0.85 + 0.3 * random()),
        touch: Math.min(0.99, 0.6 * random() + velocity * 0.6),
        attack: 0.05,
        duration: 9,
        release: 0.5,
        pan,
        ...held,
      });
    };

    const swell = () => ({
      attack: between(random, 1.5, 2.4),
      duration: length + 2.6,
      release: 2.6,
    });
    const full = ground === 'bare' || resting ? 1.2 : 1;
    [(hand[2] as number) - 12, hand[0], hand[1], hand[3]].forEach((midi, n) => {
      if (n !== 1 && random() < 0.12) return;
      add('pad', midi as number, 0.15 * n * random(), LEVEL.pad * full, -0.4 + n * 0.27, swell());
    });
    if (strings)
      add('strings', nearest(ladder([chord.tones[random() < 0.5 ? 0 : 1] as number], 48, 66), 56), 0, LEVEL.strings, 0.1, swell()); // prettier-ignore

    const root = nearest([24, 36, 48].map((o) => o + chord.root), 46); // prettier-ignore
    add(player, root, 0, LEVEL.bass, -0.05);
    if (count >= 6 && random() < 0.4) {
      const fifth = scaleFifth(root, chord.tones);
      add(player, fifth, count / 2 + pick(random, [0, 0, 1]), LEVEL.bass * 0.6, -0.05);
    }

    // The accompaniment thins out while there is no melody, but it does not stop.
    const soft = LEVEL.ground * (resting ? 0.9 : 1);
    if (ground === 'broken') {
      let finger = Math.floor(random() * 2);
      let up = random() < 0.7;
      for (let beat = 1; beat < count; beat += pick(random, [0.5, 1, 1, 1, 1.5, 2])) {
        if (random() < 0.14) continue;
        add(player, hand[finger] as number, beat, soft, -0.2);
        if (finger === (up ? 3 : 0)) up = !up;
        finger = Math.min(3, Math.max(0, finger + (up ? 1 : -1) * (random() < 0.2 ? 2 : 1)));
      }
    } else if (ground === 'spread') {
      for (let from = 0.5; from < count - 1; from += pick(random, [3.5, 4, 4.5, 5])) {
        const gap = pick(random, [0.25, 0.33, 0.5]);
        hand.forEach((midi, n) => {
          if (random() < 0.85) add(player, midi, from + n * gap, soft * 0.95, -0.25 + n * 0.1);
        });
      }
    } else if (ground === 'pairs') {
      for (let beat = pick(random, [1, 2]); beat < count; beat += pick(random, [2, 2, 3])) {
        const low = pick(random, [0, 0, 1]);
        add(player, hand[low] as number, beat, soft * 0.9, -0.25);
        add(player, hand[low + 2] as number, beat + 0.03, soft * 0.9, -0.1);
      }
    } else {
      add(player, pick(random, hand), pick(random, [2, 3]), soft, -0.2);
      if (count > 6) add(player, pick(random, hand), pick(random, [5, 5.5, 6]), soft, -0.2);
    }

    // The melody: a question over the first chords, an answer over the last ones.
    const half = beats.length === 4 ? 2 : 1;
    const asks = place === 0;
    const answers = place === half;
    const lingers = !resting && !asks && !answers;
    if (asks || answers) {
      const scale = ladder(calmScale(chord.tonic), 64, singer === 'vibes' ? 83 : 81);
      const [first, third] = [chord.root, chord.tones[0] as number];
      // A question ends in the air, an answer on firm ground.
      const landing = scale.filter((m) =>
        answers
          ? [first, third].includes(m % 12)
          : chord.tones.includes(m % 12) && m % 12 !== first,
      );
      const height = answers ? aim - between(random, 0, 4) : aim;
      const tune = newTune(memory, random, answers ? answer : question, scale, height, landing);
      const from = pick(random, [0.5, 1, 1, 1.5]);
      tune.forEach((note, n) => {
        const swellTo = 1 - 0.12 * Math.abs(n - tune.length / 2);
        add(singer, note.midi, from + note.at, LEVEL.tune * swellTo, 0.18);
      });
    } else if (lingers && random() < 0.5) {
      const tones = ladder(chord.tones, 66, 78);
      add(singer, nearest(tones, aim + between(random, -3, 3)), pick(random, [1, 2, 3]), LEVEL.tune * 0.75, 0.18); // prettier-ignore
    }
    place++;
    return { length, notes };
  });
}

/** The fifth above a low root if the chord has it, otherwise the octave. */
const scaleFifth = (root: number, tones: readonly number[]) =>
  tones.includes((root + 7) % 12) ? root + 7 : root + 12;
