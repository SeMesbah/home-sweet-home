/** Soft drums for the beats, and the dust on the record: all calculated, but for the café's kit. */
import { seededRandom } from '../../core/random';
import { highpass, lowpass } from '../filters';
import type { StereoLoops } from '../noise';
import { envelope, filtered, whiteNoise, type Samples } from './grain';
import { between, type Random } from './harmony';
import { ring } from './instruments';
import type { RecordedBank } from './recorded';

export const DRUMS = ['kick', 'brush', 'swish', 'hat', 'tick'] as const;
export type Drum = (typeof DRUMS)[number];
/** What the light jazz plays instead: a kit of its own, so that nobody else has to load it. */
export const BRUSHES = ['stir', 'tap', 'ride'] as const;
export type Brush = (typeof BRUSHES)[number];
/**
 * The kit of the café, played from recordings: a soft kick, a soft snare, a stick across the rim,
 * and the two cymbals on a stand, closed and a little open. Its bars may hold 'tick' as well.
 */
export const CAFE = ['thump', 'snap', 'rim', 'closed', 'open'] as const;
export type Cafe = (typeof CAFE)[number];
/** The calculated stroke, about as loud, that is played when the recordings are missing. */
export const CAFE_STAND_IN: Record<Cafe, Drum> = {
  thump: 'kick',
  snap: 'brush',
  rim: 'brush',
  closed: 'hat',
  open: 'hat',
};
/** So many slightly different strokes are prepared of each drum. */
export const TAKES = 8;
export type DrumKit = Partial<Record<Drum | Brush | Cafe, Samples[]>>;
/** Everything there is to choose from. */
export type KitName = 'sticks' | 'brushes' | 'cafe';
/** A kit and the rate its strokes were made at. */
export interface Drums {
  rate: number;
  kit: DrumKit;
}

export interface Hit {
  drum: Drum | Brush | Cafe;
  /** Any whole number from 0. A stroke with fewer takes begins again with its first. */
  take: number;
  /** Seconds after the start of the bar. */
  offset: number;
  velocity: number;
  pan: number;
}

export interface DrumBar {
  time: number;
  hits: Hit[];
}

/** Noise between two pitches that rises and falls, with its highest point at 1. */
function puff(
  sampleRate: number,
  random: Random,
  o: { seconds: number; low: number; high: number; attack: number; fall: number },
): Samples {
  const length = Math.round(o.seconds * sampleRate);
  const out = filtered(
    whiteNoise(length, random),
    highpass(o.low, sampleRate),
    lowpass(o.high, sampleRate),
    lowpass(o.high, sampleRate),
  );
  let most = 0;
  for (let i = 0; i < length; i++) {
    const v = (out[i] ?? 0) * envelope(i, length, o.attack * sampleRate, o.fall * sampleRate);
    out[i] = v;
    most = Math.max(most, Math.abs(v));
  }
  return out.map((v) => v / most);
}

const STROKES: Record<Drum, (sampleRate: number, random: Random) => Samples> = {
  kick(sampleRate, random) {
    const out = new Float32Array(Math.round(0.4 * sampleRate));
    const low = between(random, 47, 52);
    const drop = between(random, 45, 65);
    const fall = between(random, 0.09, 0.12) * sampleRate;
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      phase += (2 * Math.PI * (low + drop * Math.exp(-i / sampleRate / 0.035))) / sampleRate;
      out[i] =
        envelope(i, out.length, 0.007 * sampleRate, fall) *
        (Math.sin(phase) + 0.14 * Math.sin(2 * phase));
    }
    return out;
  },
  /** Brushes on a snare, with a little of the drum itself under them. */
  brush(sampleRate, random) {
    const out = puff(sampleRate, random, {
      seconds: 0.3,
      low: between(random, 500, 750),
      high: between(random, 2400, 3200),
      attack: 0.011,
      fall: between(random, 0.05, 0.075),
    });
    const step = (2 * Math.PI * between(random, 172, 190)) / sampleRate;
    return out.map(
      (v, i) =>
        v + 0.12 * Math.sin(step * i) * envelope(i, out.length, 0.008 * sampleRate, 0.045 * sampleRate), // prettier-ignore
    );
  },
  /** A stroke across the skin rather than onto it. */
  swish: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: between(random, 0.35, 0.5),
      low: 900,
      high: between(random, 2200, 2900),
      attack: 0.14,
      fall: 0.09,
    }),
  hat: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: 0.16,
      low: between(random, 2400, 2900),
      high: between(random, 4200, 5000),
      attack: 0.005,
      fall: between(random, 0.018, 0.034),
    }),
  tick: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: between(random, 0.014, 0.024),
      low: between(random, 500, 1200),
      high: between(random, 1800, 3500),
      attack: 0.004,
      fall: 0.003,
    }),
};

const BRUSH_STROKES: Record<Brush, (sampleRate: number, random: Random) => Samples> = {
  /** Half a circle on the skin. Each runs into the next, so the swish never quite stops. */
  stir: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: between(random, 1.35, 1.6),
      low: between(random, 450, 700),
      high: between(random, 2000, 2700),
      attack: between(random, 0.42, 0.6),
      fall: between(random, 0.24, 0.34),
    }),
  /** The wires of a brush do not land all at once. */
  tap(sampleRate, random) {
    const out = new Float32Array(Math.round(0.26 * sampleRate));
    for (let wires = 0; wires < 3; wires++) {
      const part = puff(sampleRate, random, {
        seconds: 0.2,
        low: between(random, 600, 1000),
        high: between(random, 2600, 3600),
        attack: 0.008,
        fall: between(random, 0.022, 0.045),
      });
      const start = Math.round(wires * between(random, 0.004, 0.011) * sampleRate);
      part.forEach((v, i) => (out[start + i] = (out[start + i] as number) + v * 0.5 ** wires));
    }
    const skin = new Float32Array(out.length);
    ring(skin, between(random, 165, 195), 0.1, 0.05, sampleRate);
    return out.map((v, i) => v + (skin[i] as number) * Math.min(1, i / (0.008 * sampleRate)));
  },
  /** A cymbal touched by a brush: a crowd of high tones that belong to no key. */
  ride(sampleRate, random) {
    const out = new Float32Array(Math.round(1.5 * sampleRate));
    for (let tone = 0; tone < 40; tone++)
      ring(out, 900 * 5.5 ** random(), 0.3 + random(), between(random, 0.08, 0.36), sampleRate);
    const wires = puff(sampleRate, random, { seconds: 0.12, low: 2500, high: 4500, attack: 0.006, fall: 0.02 }); // prettier-ignore
    wires.forEach((v, i) => (out[i] = (out[i] as number) + 5 * v));
    const rise = 0.007 * sampleRate;
    let most = 0;
    for (let i = 0; i < out.length; i++) {
      out[i] = (out[i] as number) * envelope(i, out.length, rise, sampleRate);
      most = Math.max(most, Math.abs(out[i] as number));
    }
    return out.map((v) => v / most);
  },
};

export function brushKit(sampleRate: number): DrumKit {
  return Object.fromEntries(
    BRUSHES.map((brush, b) => [
      brush,
      Array.from({ length: TAKES }, (_, take) =>
        BRUSH_STROKES[brush](sampleRate, seededRandom(1000 + b * 100 + take + 1)),
      ),
    ]),
  );
}

const takesOf = (drum: Drum, sampleRate: number) =>
  Array.from({ length: TAKES }, (_, take) =>
    STROKES[drum](sampleRate, seededRandom(DRUMS.indexOf(drum) * 100 + take + 1)),
  );

export function drumKit(sampleRate: number): DrumKit {
  return Object.fromEntries(DRUMS.map((drum) => [drum, takesOf(drum, sampleRate)]));
}

/**
 * The recorded kit. In its file the touch is the number of the stroke in CAFE, and the pitch only
 * counts the takes. The dust of the record is calculated at the same rate.
 */
export function cafeKit({ rate, sounds }: Pick<RecordedBank, 'rate' | 'sounds'>): Drums {
  if (sounds.length !== CAFE.length) throw new Error('The file does not hold the strokes of the café.'); // prettier-ignore
  const strokes = Object.fromEntries(CAFE.map((stroke, s) => [stroke, sounds[s]]));
  return { rate, kit: { ...strokes, tick: takesOf('tick', rate) } };
}

/** The calculated sticks under the names of the café's strokes. */
export function cafeStandIn({ rate, kit }: Drums): Drums {
  const strokes = CAFE.map((stroke) => [stroke, kit[CAFE_STAND_IN[stroke]]]);
  return { rate, kit: { ...kit, ...Object.fromEntries(strokes) } };
}

/** One bar of drums as a single sound, so that a whole bar costs no more than one note. */
export function drumBar(kit: DrumKit, { hits }: DrumBar, sampleRate: number): StereoLoops {
  const strokes = hits.flatMap((hit) => {
    const takes = kit[hit.drum] ?? [];
    const sound = takes[hit.take % takes.length];
    return sound ? [{ ...hit, sound, start: Math.round(hit.offset * sampleRate) }] : [];
  });
  const length = 1 + strokes.reduce((most, s) => Math.max(most, s.start + s.sound.length), 0);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (const { sound, start, velocity, pan } of strokes) {
    const angle = ((pan + 1) * Math.PI) / 4;
    const [l, r] = [Math.cos(angle) * velocity, Math.sin(angle) * velocity];
    for (let i = 0; i < sound.length; i++) {
      const v = sound[i] as number;
      left[start + i] = (left[start + i] as number) + v * l;
      right[start + i] = (right[start + i] as number) + v * r;
    }
  }
  return { left, right };
}
