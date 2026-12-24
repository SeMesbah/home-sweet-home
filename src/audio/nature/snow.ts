/**
 * Falling snow. Fresh snow swallows everything bright and everything far away, so what is left is
 * near, soft and low: still air, a breath of wind that comes and goes without ever whistling, the
 * faint touch of flakes, and now and then a branch that lets go of its snow.
 */
import type { StereoLoops } from '../noise';
import {
  addBed,
  addSketch,
  between,
  blend,
  clamp,
  curve,
  emptyPiece,
  finish,
  moments,
  randomFor,
  Sketch,
  slowCurve,
  swell,
} from './dsp';

export function snow(sampleRate: number, seed: number, number: number): StereoLoops {
  const piece = emptyPiece(sampleRate, number);
  const thick = slowCurve(seed, 'thick', 220);
  const windy = slowCurve(seed, 'windy', 260);
  const loud = swell(thick, 0.8);
  const breath = curve(seed, 'breath', 11);
  const sigh = curve(seed, 'sigh', 4.3);
  const height = curve(seed, 'height', 7);
  const drift = curve(seed, 'drift', 17);

  // Between two breaths of wind it is nearly still.
  const wind = (t: number) =>
    clamp(0.42 + 0.55 * breath(t) + 0.16 * sigh(t)) ** 1.6 *
    blend(0.85, 1.15, 0.5 + 0.5 * windy(t));
  const around = (t: number, side: -1 | 1) => loud(t) * (1 + 0.35 * side * drift(t));
  // Wind that rises becomes a little brighter: it moves from one band to the next, never as a tone.
  const up = (t: number) => clamp(0.35 + 0.3 * height(t) + 0.35 * wind(t));
  addBed(piece, seed, [
    { low: 70, high: 260, level: (t, side) => 0.3 * around(t, side) },
    { low: 160, high: 480, level: (t, side) => 0.95 * wind(t) * (1 - up(t)) * around(t, side) },
    { low: 300, high: 850, level: (t, side) => 0.85 * wind(t) * up(t) * around(t, side) },
    { low: 700, high: 1900, level: (t, side) => 0.07 * (0.35 + wind(t)) * around(t, side) },
  ]);

  // Flakes that settle close by: tiny, each a little different, and never sharp.
  const sketch = new Sketch(2.4, sampleRate);
  const flakes = randomFor(seed, 'flakes', number);
  const falling = (t: number) => blend(9, 17, 0.5 + 0.5 * thick(t));
  moments(piece, flakes, falling, 17, (time, now) => {
    const pitch = between(flakes, 1500, 3400);
    const seconds = between(flakes, 0.02, 0.06);
    sketch.clear().puff(0, seconds, pitch * 0.6, pitch * 1.3, 1, flakes, 0.005, 4);
    const energy = (0.035 * loud(time) * (0.2 + 4.8 * flakes() ** 5)) / now;
    addSketch(piece, sketch, time, between(flakes, -0.85, 0.85), energy, pitch, 0.02);
  });

  // Snow sliding off a branch: a long soft rustle, then it lands in snow. About twice in three minutes.
  const branches = randomFor(seed, 'branches', number);
  moments(
    piece,
    branches,
    () => 0.012,
    0.012,
    (time) => {
      const slide = between(branches, 0.5, 1);
      sketch
        .clear()
        .puff(0, slide, 350, 1500, 0.35, branches, slide * 0.42, 1)
        .puff(slide * 0.8, between(branches, 0.5, 0.9), 70, 300, 1, branches, 0.06, 5);
      const energy = between(branches, 0.12, 0.3);
      addSketch(piece, sketch, time, between(branches, -0.7, 0.7), energy, 300, 0.05);
    },
  );
  return finish(piece, 1.35);
}
