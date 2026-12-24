/** Small tunes that come back changed, and a memory that keeps any of them from coming back as it was. */
import { between, nearest, pick, type Random } from './harmony';

export interface Motif {
  /** Moves up or down the scale from one note to the next. */
  steps: number[];
  /** Waits between the notes, in beats. One for each step. */
  waits: number[];
}

export function freshMotif(random: Random, notes: number, waits: readonly number[]): Motif {
  const steps: number[] = [];
  let height = 0;
  for (let i = 1; i < notes; i++) {
    // Small steps, one small leap at most, and back towards the middle when it has gone far.
    const step = pick(random, steps.some((s) => Math.abs(s) > 1) ? [-1, 1, 1, -1, 0] : [-1, -1, 1, 1, 2, -2]); // prettier-ignore
    const back = Math.abs(height + step) > 3 ? -step : step;
    steps.push(back);
    height += back;
  }
  return { steps, waits: steps.map(() => pick(random, waits)) };
}

const CHANGES: Record<string, (motif: Motif, random: Random) => Motif> = {
  turned: ({ steps, waits }) => ({ steps: steps.map((s) => -s), waits }),
  backwards: ({ steps, waits }) => ({ steps: steps.map((s) => -s).reverse(), waits: [...waits].reverse() }), // prettier-ignore
  shifted: ({ steps, waits }) => ({ steps, waits: [...waits.slice(1), waits[0] as number] }),
  thinned: ({ steps, waits }, random) => {
    if (steps.length < 3) return { steps, waits };
    const at = Math.floor(random() * (steps.length - 1));
    const join = (list: number[]) =>
      list.flatMap((v, i) => (i === at + 1 ? [] : i === at ? [v + (list[at + 1] as number)] : [v]));
    return { steps: join(steps), waits: join(waits) };
  },
  slower: ({ steps, waits }) => ({ steps, waits: waits.map((w) => w * 1.5) }),
  bent: ({ steps, waits }, random) => {
    const at = Math.floor(random() * steps.length);
    return { steps: steps.map((s, i) => (i === at ? s + pick(random, [-1, 1]) : s)), waits };
  },
  longer: ({ steps, waits }, random) => ({
    steps: [...steps, pick(random, [-1, 1])],
    waits: [...waits, waits[Math.floor(random() * waits.length)] ?? 1],
  }),
};

/** The same idea seen from another side. */
export function change(motif: Motif, random: Random, most = 5): Motif {
  let changed = motif;
  for (let n = random() < 0.4 ? 2 : 1; n > 0; n--) {
    const names = Object.keys(CHANGES).filter(
      (name) =>
        (name !== 'longer' || changed.steps.length + 1 < most) &&
        (name !== 'slower' || changed.waits.every((w) => w <= 2)),
    );
    changed = (CHANGES[pick(random, names)] as (typeof CHANGES)[string])(changed, random);
  }
  return changed;
}

export interface TuneNote {
  /** Beats after the first note. */
  at: number;
  midi: number;
}

/** Puts a motif on the notes of a scale: it starts near `aim` and lands on one of `landing`. */
export function sing(
  { steps, waits }: Motif,
  scale: readonly number[],
  aim: number,
  landing: readonly number[],
): TuneNote[] {
  let place = scale.indexOf(nearest(scale, aim));
  let at = 0;
  const notes: TuneNote[] = [{ at, midi: scale[place] as number }];
  steps.forEach((step, i) => {
    at += waits[i] as number;
    place = Math.min(scale.length - 1, Math.max(0, place + step));
    notes.push({ at, midi: scale[place] as number });
  });
  const last = notes.at(-1) as TuneNote;
  last.midi = nearest(landing.length ? landing : scale, last.midi);
  return notes;
}

/** Remembers every figure of four notes, and tells whether a tune holds one it has heard before. */
export function tuneMemory() {
  const heard = new Set<string>();
  const figures = (notes: readonly TuneNote[]) => {
    if (notes.length < 4) return [notes.map((n) => `${n.midi}@${n.at.toFixed(2)}`).join()];
    return notes.slice(3).map((_, i) => {
      const four = notes.slice(i, i + 4);
      return four.map((n) => `${n.midi}@${(n.at - (notes[i] as TuneNote).at).toFixed(2)}`).join();
    });
  };
  return {
    knows: (notes: readonly TuneNote[]) => figures(notes).some((f) => heard.has(f)),
    keep: (notes: readonly TuneNote[]) => figures(notes).forEach((f) => heard.add(f)),
  };
}

/** Sings a motif in a way not heard before, bending it a little further until it is new. */
export function newTune(
  memory: ReturnType<typeof tuneMemory>,
  random: Random,
  motif: Motif,
  scale: readonly number[],
  aim: number,
  landing: readonly number[],
): TuneNote[] {
  let tune: TuneNote[] = [];
  let shape = motif;
  for (let attempt = 0; attempt < 12; attempt++) {
    tune = sing(shape, scale, aim + (attempt ? between(random, -4, 4) : 0), landing);
    if (!memory.knows(tune)) break;
    shape = change(shape, random);
  }
  memory.keep(tune);
  return tune;
}
