export const mean = (values: readonly number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

/** A stable seed from a text, so the same data always gives the same answer. */
export function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

const PERMUTATIONS = 10_000;

/**
 * Two-sided permutation test for a gap between two averages. It stops as soon as the result can no
 * longer be below `alpha`, and then returns 1.
 */
export function permutationP(
  a: readonly number[],
  b: readonly number[],
  random: () => number,
  alpha = 0.05,
): number {
  const all = [...a, ...b];
  const total = all.reduce((sum, v) => sum + v, 0);
  const gap = (sumA: number) => Math.abs(sumA / a.length - (total - sumA) / b.length);
  const observed = gap(a.reduce((sum, v) => sum + v, 0)) - 1e-9;
  const limit = alpha * (PERMUTATIONS + 1);
  let extreme = 1;
  for (let i = 0; i < PERMUTATIONS; i++) {
    let sumA = 0;
    for (let j = 0; j < a.length; j++) {
      const k = j + Math.floor(random() * (all.length - j));
      const picked = all[k] as number;
      all[k] = all[j] as number;
      all[j] = picked;
      sumA += picked;
    }
    if (gap(sumA) >= observed && ++extreme > limit) return 1;
  }
  return extreme / (PERMUTATIONS + 1);
}

/** The same test for before-and-after pairs: under no effect each change could go either way. */
export function signFlipP(changes: readonly number[], random: () => number, alpha = 0.05): number {
  const observed = Math.abs(changes.reduce((sum, v) => sum + v, 0)) - 1e-9;
  const limit = alpha * (PERMUTATIONS + 1);
  let extreme = 1;
  for (let i = 0; i < PERMUTATIONS; i++) {
    let sum = 0;
    for (const change of changes) sum += random() < 0.5 ? change : -change;
    if (Math.abs(sum) >= observed && ++extreme > limit) return 1;
  }
  return extreme / (PERMUTATIONS + 1);
}

/** Holm's step-down correction: which of these results survive at a family-wise error of `alpha`. */
export function holm(ps: readonly number[], alpha = 0.05): boolean[] {
  const keep = ps.map(() => false);
  const order = ps.map((p, i) => [p, i] as const).sort((x, y) => x[0] - y[0]);
  for (const [rank, [p, i]] of order.entries()) {
    if (p > alpha / (ps.length - rank)) break;
    keep[i] = true;
  }
  return keep;
}
