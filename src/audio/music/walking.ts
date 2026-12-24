/** The double bass of the light jazz: walking in quarter notes, or resting in half notes. */
import { EIGHTHS, pitches, slotAt, type Chord, type Slot } from './changes';
import { ladder, nearest, pick, weighted, type Random } from './harmony';

const LOW = 28;
const HIGH = 50;

export interface BassNote {
  /** Eighth notes from the start of the bar. */
  at: number;
  until: number;
  midi: number;
  force: number;
}

interface Step {
  midi: number;
  beats: number;
}

/**
 * Thinks of a few ways through each bar, and takes the smoothest one that has been played least so
 * far. The slots are those of one bar, counted from its start.
 */
export function bassLine() {
  const counts = new Map<string, number>();
  let past: Step[] = [];
  let lastRoot = -1;

  /** Every row of four notes that this bar would finish. */
  const rowsOf = (bar: readonly Step[]) => {
    const all = [...past, ...bar];
    return all.slice(3).map((_, i) =>
      all
        .slice(i, i + 4)
        .map(({ midi, beats }, n) => (n < 3 ? `${midi}/${beats}` : midi))
        .join(),
    );
  };

  return (random: Random, slots: readonly Slot[], next: Chord, walks: boolean): BassNote[] => {
    const before = past.at(-1)?.midi ?? 38;
    const beats = walks ? [0, 1, 2, 3] : random() < 0.35 ? [0, 2, 3] : [0, 2];

    const imagine = (): Step[] => {
      let last = before;
      return beats.map((beat, n) => {
        const { chord, start, length } = slotAt(slots, beat * 2);
        const end = start + length;
        const firm = ladder(pitches(chord, chord.colour.bass), LOW, HIGH);
        const roots = (of: Chord) => ladder([of.root], LOW, HIGH - 2);
        let midi: number;
        if (beat * 2 === start) {
          // Over a chord that stays, the bar may begin on another of its notes.
          const moves = beat === 0 && chord.root === lastRoot && random() < 0.7;
          const from = moves ? firm.filter((m) => m !== last && m % 12 !== chord.root) : roots(chord); // prettier-ignore
          midi = nearest(from, last + 4 * (random() - 0.5));
        } else if (beat === 3 || (walks && beat * 2 + 2 === end)) {
          // The last note leads to the next root: from beside it, or from its fifth.
          const goal = nearest(roots(slots.find((s) => s.start === end)?.chord ?? next), last);
          midi = goal + weighted(random, [[-1, 3], [1, 3], [-2, 1.5], [2, 1.5], [7, 0.5], [-5, 0.5]]); // prettier-ignore
        } else {
          const passing = walks && random() < 0.35;
          const notes = passing ? ladder(pitches(chord, chord.colour.scale), LOW, HIGH) : firm;
          const near = notes.filter((m) => m !== last && Math.abs(m - last) <= (walks ? 5 : 8));
          midi = pick(random, near);
        }
        last = Math.min(HIGH, Math.max(LOW, midi));
        return { midi: last, beats: (beats[n + 1] ?? 4) - beat };
      });
    };

    const cost = (bar: readonly Step[]) => {
      let sum = random();
      let [last, went] = [before, 0];
      for (const { midi } of bar) {
        const move = midi - last;
        sum += move === 0 || Math.abs(move) > 7 ? 4 : Math.abs(move) > 4 ? 1 : 0;
        // Going on in one direction is what makes it walk.
        if (move * went < 0) sum += 0.5;
        [last, went] = [midi, move];
      }
      for (const row of rowsOf(bar)) sum += 1.5 * (counts.get(row) ?? 0);
      return sum;
    };

    let best = imagine();
    let least = cost(best);
    for (let more = 0; more < 11; more++) {
      const other = imagine();
      const price = cost(other);
      if (price < least) [best, least] = [other, price];
    }
    for (const row of rowsOf(best)) counts.set(row, (counts.get(row) ?? 0) + 1);
    past = [...past, ...best].slice(-3);
    lastRoot = (slots.at(-1) as Slot).chord.root;

    return best.flatMap(({ midi, beats: held }, n) => {
      const at = (beats[n] as number) * 2;
      const until = at + held * 2;
      // Now and then a light skip before the next beat.
      if (until === EIGHTHS || random() > 0.08)
        return [{ at, until: until - 0.12, midi, force: 1 }];
      return [
        { at, until: until - 1.1, midi, force: 1 },
        { at: until - 1, until: until - 0.3, midi, force: 0.45 },
      ];
    });
  };
}
