/**
 * Drops of rain. A drop is a very short, uneven burst without any tone. For each piece and each
 * layer a few hundred drops are drawn once, already as both ears hear them, and then scattered in
 * time. A piece takes the drops that begin in its own 35 s and lets them ring into the next.
 */
import { applyBiquad } from '../filters';
import { headShelf } from '../loudness';
import {
  between,
  blend,
  FULL_POWER,
  PIECE,
  randomFor,
  type Curve,
  type Piece,
  type Random,
} from './dsp';

/** One drop as the listener hears it. Times in seconds, colours in Hz. */
export interface Drop {
  /** Loudness beside the other drops of its layer. */
  level: number;
  /** Below and above these the drop fades out, at 6 and 12 dB per octave. */
  low: number;
  high: number;
  /** How fast it starts and how fast it dies away. */
  attack: number;
  decay: number;
  /** Share of a plain push of the surface beside the noisy splash, 0 to 1. */
  push: number;
  /** Tiny droplets thrown up that land just after it. */
  splashes: number;
  /** 0 in front, 1 fully to the side. */
  aside: number;
  /** How much both ears hear the very same splash, 0 to 1. Near drops: nearly all of it. */
  same: number;
  /** What the surroundings give back: its power beside the drop, how long, and how bright. */
  tail?: { power: number; seconds: number; high: number };
}

export interface Layer {
  name: string;
  /**
   * The long arc shifts the rain between two sides, 1 and -1. Outdoors they are near and bright
   * against far and dull, indoors the window against the roof. 2 moves twice as far.
   */
  lean: number;
  /** Drops per second in calm middle weather, and their share of the whole power. */
  rate: number;
  share: number;
  /** How many different ones are drawn for each piece. */
  kinds: number;
  draw: (random: Random) => Drop;
  /** How strongly gusts change the number of drops. */
  gusty: number;
  /** Loudest a single drop may become. Reached softly. */
  limit: number;
  /** Plays each drop a little faster or slower. Only worth it for drops that stand out. */
  varied?: boolean;
  /** Chance that a drop falls on the right. Half when left out. */
  right?: number;
}

interface Bank {
  left: Float32Array;
  right: Float32Array;
  start: Int32Array;
  peak: Float32Array;
  /** Power times seconds of each drop as the ear weighs it. */
  energy: Float32Array;
}

const pole = (frequency: number, rate: number) => 1 - Math.exp((-2 * Math.PI * frequency) / rate);
/** A long row of white noise. Every burst reads it from a place of its own, which is much cheaper. */
const HISS = (() => {
  const random = randomFor('hiss');
  return Float32Array.from({ length: 1 << 17 }, () => random() * 2 - 1);
})();
const somewhere = (random: Random) => Math.floor(random() * HISS.length);

/** An uneven burst: noise under an envelope that jumps about while it dies away. */
function burst(
  out: Float32Array,
  at: number,
  count: number,
  rate: number,
  d: Drop,
  size: number,
  random: Random,
) {
  const rise = Math.max(1, d.attack * rate);
  const fall = Math.exp(-1 / Math.max(1, d.decay * rate));
  const hold = Math.max(2, Math.min(d.decay * 0.4, 0.0012) * rate);
  let rough = 1;
  let goal = random();
  let step = (goal - rough) / hold;
  let left = hold;
  let env = size;
  const from = somewhere(random);
  for (let i = 0; i < count && at + i < out.length; i++) {
    if (--left <= 0) {
      goal = 0.15 + 1.1 * random() ** 2;
      left = hold * (0.4 + 1.2 * random());
      step = (goal - rough) / left;
    }
    rough += step;
    const into = i < rise ? Math.sin((Math.PI / 2) * ((i + 1) / (rise + 1))) ** 2 : 1;
    out[at + i] =
      (out[at + i] as number) +
      env * into * rough * (HISS[(from + i) & (HISS.length - 1)] as number) * 1.7;
    env *= fall;
  }
}

/** Two gentle poles above and one below: broad colour that cannot ring. */
function tint(data: Float32Array, low: number, high: number, rate: number) {
  const [up, down] = [pole(high, rate), pole(low, rate)];
  let a = 0,
    b = 0,
    c = 0;
  for (let i = 0; i < data.length; i++) {
    a += ((data[i] as number) - a) * up;
    b += (a - b) * up;
    c += (b - c) * down;
    data[i] = b - c;
  }
}

function power(x: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += (x[i] as number) ** 2;
  return sum;
}

/** Where a drop has faded so far that the rest is not worth adding. */
function useful([l, r]: [Float32Array, Float32Array]): number {
  let left = 0.004 * (power(l) + power(r));
  let end = l.length;
  while (end > 1 && left > 0) {
    end--;
    left -= (l[end] as number) ** 2 + (r[end] as number) ** 2;
  }
  return end;
}

const EAR_DELAY = 0.00066;

/** Draws a drop for both ears. The first one is turned towards it. */
export function hearDrop(d: Drop, rate: number, random: Random): [Float32Array, Float32Array] {
  const dry = Math.ceil((d.attack + d.decay * 5 + (d.splashes ? 0.022 : 0) + 0.0015) * rate);
  const total = Math.max(dry, Math.ceil((d.tail ? d.tail.seconds : 0) * rate));
  const own = [0, 1].map(() => {
    const e = new Float32Array(dry);
    burst(e, 0, dry, rate, d, 1, random);
    return e;
  }) as [Float32Array, Float32Array];
  const shared = new Float32Array(dry);
  burst(shared, 0, dry, rate, d, 1, random);
  // The push: a smooth bump as long as the drop needs to flatten, no longer than its colour allows.
  const wide = Math.max(3, Math.round((0.45 / d.high + 0.00012) * rate));
  const strength = d.push * Math.sqrt((d.decay * rate) / wide) * 1.2;
  for (let i = 0; i < wide && i < dry; i++)
    shared[i] = (shared[i] as number) + strength * Math.sin((Math.PI * (i + 0.5)) / wide) ** 2;
  for (let n = 0; n < d.splashes; n++) {
    const at = Math.floor(between(random, 0.002, 0.02) * rate);
    const small = { ...d, attack: 0.0001, decay: d.decay * between(random, 0.12, 0.35) };
    burst(
      shared,
      at,
      Math.ceil(small.decay * 5 * rate),
      rate,
      small,
      between(random, 0.12, 0.5),
      random,
    );
  }
  const apart = Math.sqrt(1 - d.same * d.same);
  const delay = Math.round(d.aside * EAR_DELAY * rate);
  const ears = [0, 1].map((ear) => {
    const e = own[ear] as Float32Array;
    const heard = new Float32Array(total + delay);
    // The head keeps the high part from the far ear.
    const shade = ear ? blend(1, 0.8, d.aside) : 1;
    const late = ear ? delay : 0;
    for (let i = 0; i < dry; i++)
      heard[late + i] = shade * (d.same * (shared[i] as number) + apart * (e[i] as number));
    tint(heard, d.low, ear ? d.high / (1 + 1.1 * d.aside) : d.high, rate);
    return heard;
  }) as [Float32Array, Float32Array];
  let sum = 0;
  for (const ear of ears) sum += power(ear);
  let scale = d.level / Math.sqrt(sum);
  for (const ear of ears) {
    for (let i = 0; i < ear.length; i++) ear[i] = (ear[i] as number) * scale;
    if (d.tail) {
      const t = new Float32Array(ear.length);
      const wait = between(random, 0.002, 0.007) * rate;
      const grow = 0.006 * rate;
      const fall = Math.exp(-5.5 / (d.tail.seconds * rate));
      const from = somewhere(random);
      let env = 1;
      for (let i = Math.floor(wait); i < t.length; i++) {
        t[i] =
          env * Math.min(1, (i - wait) / grow) * (HISS[(from + i) & (HISS.length - 1)] as number);
        env *= fall;
      }
      tint(t, d.low, d.tail.high, rate);
      scale = d.level * Math.sqrt(d.tail.power / 2 / power(t));
      for (let i = 0; i < ear.length; i++) ear[i] = (ear[i] as number) + scale * (t[i] as number);
      scale = d.level / Math.sqrt(sum);
    }
  }
  const end = useful(ears);
  const fade = Math.ceil(end * 0.3);
  return ears.map((ear) => {
    for (let i = 0; i < fade; i++)
      ear[end - 1 - i] = (ear[end - 1 - i] as number) * Math.sin(((Math.PI / 2) * i) / fade);
    return ear.subarray(0, end);
  }) as [Float32Array, Float32Array];
}

function drawBank(layer: Layer, rate: number, random: Random): Bank {
  const drops = Array.from({ length: layer.kinds }, () =>
    hearDrop(layer.draw(random), rate, random),
  );
  const size = drops.reduce((s, [l]) => s + l.length, 0);
  const [left, right] = [new Float32Array(size), new Float32Array(size)];
  const start = new Int32Array(layer.kinds + 1);
  const peak = new Float32Array(layer.kinds);
  let at = 0;
  drops.forEach(([l, r], k) => {
    left.set(l, at);
    right.set(r, at);
    let most = 0;
    for (let i = 0; i < l.length; i++)
      most = Math.max(most, Math.abs(l[i] as number), Math.abs(r[i] as number));
    peak[k] = most;
    at += l.length;
    start[k + 1] = at;
  });
  const energy = new Float32Array(layer.kinds);
  for (const ear of [left, right]) {
    const heard = applyBiquad(ear, headShelf(rate));
    for (let k = 0; k < layer.kinds; k++)
      energy[k] = (energy[k] as number) + power(heard.subarray(start[k], start[k + 1])) / rate;
  }
  return { left, right, start, peak, energy };
}

const soften = (gain: number, peak: number, limit: number) =>
  (limit * Math.tanh((gain * peak) / limit)) / peak;

/** The gain that gives a layer its share of the power, with what the softened drops lose given back. */
function unitGain(layer: Layer, bank: Bank): number {
  const wanted = layer.share * FULL_POWER;
  let unit = 1;
  for (let round = 0; round < 8; round++) {
    let sum = 0;
    for (let k = 0; k < layer.kinds; k++)
      sum += (bank.energy[k] as number) * soften(unit, bank.peak[k] as number, layer.limit) ** 2;
    unit *= Math.sqrt((wanted * layer.kinds) / (layer.rate * sum));
  }
  return unit;
}

const BLOCK_SECONDS = 0.04;

export interface Weather {
  /** How much rain falls, 1 on average. */
  density: Curve;
  gust: Curve;
  /** -1 left to 1 right: where it rains a little harder right now. */
  side: Curve;
  /** The long arc: how many more drops fall than usual, as a factor. */
  thick: Curve;
  /** The long arc: what it does to the power of one drop of a layer that leans this way. */
  power: (lean: number, time: number) => number;
}

/** Puts the drops of one layer into a piece. */
export function scatter(piece: Piece, seed: number, name: string, w: Weather, layer: Layer) {
  const random = randomFor(seed, name, layer.name, piece.number);
  const bank = drawBank(layer, piece.rate, random);
  const { rate, begin, left: outL, right: outR } = piece;
  const unit = unitGain(layer, bank);
  // The long arc adds and takes away drops with chances of its own, so that the drops of calm
  // weather stay where they are.
  const extra = randomFor(seed, name, layer.name, 'arc', piece.number);
  const blocks = Math.round(PIECE.hop / BLOCK_SECONDS);
  for (let b = 0; b < blocks; b++) {
    const from = b * BLOCK_SECONDS;
    const time = begin + from;
    const gust = w.gust(time);
    const now = layer.rate * w.density(time) * (1 + layer.gusty * (gust - 0.18));
    const toRight = layer.right ?? 0.5 + 0.16 * w.side(time) * (0.5 + gust);
    const thick = w.thick(time);
    const strength = Math.sqrt(w.power(layer.lean, time));
    const drop = (random: Random, at: number, heard: boolean) => {
      const k = Math.floor(random() * layer.kinds);
      const [first, end] = [bank.start[k] as number, bank.start[k + 1] as number];
      const peak = bank.peak[k] as number;
      const wanted = unit * (0.7 + 0.6 * random());
      const sign = random() < 0.5 ? -1 : 1;
      const gain = sign * soften(wanted * strength, peak, layer.limit);
      const turned = random() < toRight;
      const [near, far] = turned ? [outR, outL] : [outL, outR];
      const start = Math.round(at * rate);
      const speed = layer.varied ? 0.86 + 0.3 * random() : 1;
      if (!heard) return;
      if (layer.varied) {
        const count = Math.min(Math.floor((end - first - 2) / speed), outL.length - start);
        for (let i = 0; i < count; i++) {
          const x = first + i * speed;
          const j = Math.floor(x);
          const u = x - j;
          near[start + i] =
            (near[start + i] as number) +
            gain * ((bank.left[j] as number) * (1 - u) + (bank.left[j + 1] as number) * u);
          far[start + i] =
            (far[start + i] as number) +
            gain * ((bank.right[j] as number) * (1 - u) + (bank.right[j + 1] as number) * u);
        }
        return;
      }
      addDrop(near, bank.left, first, end, start, gain);
      addDrop(far, bank.right, first, end, start, gain);
    };
    for (let at = from; ;) {
      at -= Math.log(1 - random()) / now;
      if (at >= from + BLOCK_SECONDS) break;
      drop(random, at, thick >= 1 || extra() < thick);
    }
    for (let at = from; thick > 1;) {
      at -= Math.log(1 - extra()) / (now * (thick - 1));
      if (at >= from + BLOCK_SECONDS) break;
      drop(extra, at, true);
    }
  }
}

function addDrop(
  out: Float32Array,
  from: Float32Array,
  first: number,
  end: number,
  start: number,
  gain: number,
) {
  const count = Math.min(end - first, out.length - start);
  for (let i = 0; i < count; i++)
    out[start + i] = (out[start + i] as number) + gain * (from[first + i] as number);
}
