/** A small stream: bubbles that rise in pitch as they surface, over a flow that wanders and murmurs. */
import type { StereoLoops } from '../noise';
import {
  addBed,
  addSketch,
  between,
  blend,
  curve,
  emptyPiece,
  finish,
  moments,
  randomFor,
  Sketch,
  slowCurve,
  swell,
} from './dsp';

export function stream(sampleRate: number, seed: number, number: number): StereoLoops {
  const piece = emptyPiece(sampleRate, number);
  const busy = slowCurve(seed, 'busy', 190);
  const deep = slowCurve(seed, 'deep', 240);
  const bright = slowCurve(seed, 'bright', 210);
  const loud = swell(busy, 0.9);
  const rush = curve(seed, 'rush', 2.7);
  const wander = curve(seed, 'wander', 26);
  const ripples = [-1, 1].map((side) => curve(seed, `ripple${side}`, 0.23));
  const flow = (t: number, side: -1 | 1) =>
    loud(t) *
    0.36 *
    (1 + 0.3 * rush(t) + 0.3 * (ripples[side < 0 ? 0 : 1] as (t: number) => number)(t)) *
    (1 + 0.25 * side * wander(t));
  addBed(piece, seed, [
    { low: 200, high: 650, level: (t, side) => flow(t, side) * (0.4 + 0.22 * deep(t)) },
    { low: 500, high: 1500, level: (t, side) => flow(t, side) * 0.42 },
    { low: 1400, high: 3600, level: (t, side) => flow(t, side) * (0.18 + 0.12 * bright(t)) },
  ]);

  const sketch = new Sketch(1.6, sampleRate);
  // Bubbles come in crowds: the water leaps, then slips by.
  const crowd = curve(seed, 'crowd', 1.1);
  const bubbles = randomFor(seed, 'bubbles', number);
  const rate = (t: number) => blend(55, 125, 0.5 + 0.5 * busy(t)) * (1 + 0.55 * crowd(t));
  moments(piece, bubbles, rate, 200, (time, now) => {
    const size = bubbles();
    const pitch = blend(300, 270, deep(time)) + blend(1500, 1850, bright(time)) * size ** 2;
    const seconds = between(bubbles, 0.025, 0.09) * (1.2 - size * 0.5);
    sketch.clear().ring(0, seconds, pitch, 1, 0.005, between(bubbles, 0.2, 0.8));
    // A random number to the power of five is a sixth on average.
    const energy =
      (loud(time) * (1 + 0.4 * crowd(time)) * 0.5 * (0.2 + 4.8 * bubbles() ** 5)) / now;
    addSketch(piece, sketch, time, between(bubbles, -0.8, 0.8), energy, pitch, 0.13);
  });

  // Water that turns under a stone: a few low, round gulps in a row, each time different.
  const gulps = randomFor(seed, 'gulps', number);
  moments(
    piece,
    gulps,
    (t) => 0.3 + 0.17 * deep(t),
    0.5,
    (time, now) => {
      const count = 2 + Math.floor(gulps() * 6);
      let pitch = between(gulps, 210, 520);
      let at = 0;
      sketch.clear();
      for (let n = 0; n < count && at < 1.4; n++) {
        sketch.ring(at, between(gulps, 0.05, 0.12), pitch, between(gulps, 0.4, 1), 0.01, 0.5);
        at += between(gulps, 0.06, 0.24);
        pitch *= between(gulps, 0.82, 1.24);
      }
      const energy = (loud(time) * 0.13 * between(gulps, 0.4, 1.6)) / now;
      addSketch(piece, sketch, time, between(gulps, -0.6, 0.6), energy, 420, 0.13);
    },
  );
  return finish(piece, 1.8);
}
