/** What the recorded notes go through, shared by the test piece and by the files for the app. */

const HALF = 16;
const PHASES = 512;
/** One bell of a windowed sine, cut into fine steps, so that any moment between samples is known. */
export function bell(cutoff) {
  const table = new Float64Array((2 * HALF * PHASES) + 2); // prettier-ignore
  for (let i = 0; i < table.length; i++) {
    const x = i / PHASES - HALF;
    const y = Math.min(1, Math.abs(x) / HALF);
    const window = 0.42 + 0.5 * Math.cos(Math.PI * y) + 0.08 * Math.cos(2 * Math.PI * y);
    const angle = Math.PI * x * cutoff;
    table[i] = window * cutoff * (Math.abs(angle) < 1e-9 ? 1 : Math.sin(angle) / angle);
  }
  return table;
}

/** Reads a sound at another speed. The cutoff is a share of the old half rate. */
export function resampled(input, step, length, start = 0, table = WHOLE) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const at = start + i * step;
    const left = Math.floor(at);
    if (left - HALF > input.length) break;
    let sum = 0;
    for (let k = left - HALF + 1; k <= left + HALF; k++) {
      if (k < 0 || k >= input.length) continue;
      const spot = (k - at + HALF) * PHASES;
      const low = Math.floor(spot);
      sum += input[k] * (table[low] + (spot - low) * (table[low + 1] - table[low]));
    }
    out[i] = sum;
  }
  return out;
}
const WHOLE = bell(1);

/** Three bass notes whose overtones say something else than notes.json. */
export const TUNED = {
  'BKCtbss_Pizz_F#1_v1_rr1.wav': 42.0,
  'BKCtbss_Pizz_G#1_v1_rr1.wav': 44.03,
  'BKCtbss_Pizz_A1_v1_rr1.wav': 45.19,
};
export const NOTE_RATE = 32_000;

/** Below this the soft piano notes are full of rumble, and the firm ones play alone. */
export const SOFT_PIANO_FROM = 57;

export const powerOf = (c, from = 0, to = c.length) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += (c[i] ?? 0) ** 2;
  return sum / Math.max(1, to - from);
};

/**
 * The noise below a tone, as power in each band. A tone is a few narrow lines, noise lies between
 * them, so the middle value of all lines of a band is noise.
 */
const NOISE_EDGES = [30, 60, 120, 250, 500, 1000, 2000, 4000, 5500];
export function noiseIn(samples, rate, from, size) {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let window = 0;
  for (let i = 0; i < size; i++) {
    const t = (2 * Math.PI * i) / size;
    const w = 0.35875 - 0.48829 * Math.cos(t) + 0.14128 * Math.cos(2 * t) - 0.01168 * Math.cos(3 * t); // prettier-ignore
    re[i] = w * (samples[from + i] ?? 0);
    window += w * w;
  }
  transform(re, im);
  return NOISE_EDGES.slice(1).map((high, b) => {
    const lines = [];
    for (let k = Math.ceil((NOISE_EDGES[b] * size) / rate); k < (high * size) / rate; k++)
      lines.push((2 * (re[k] ** 2 + im[k] ** 2)) / (size * window));
    lines.sort((x, y) => x - y);
    return ((lines[lines.length >> 1] ?? 0) / Math.LN2) * lines.length;
  });
}
export const total = (values) => values.reduce((sum, v) => sum + v, 0);

/**
 * One microphone, not the sum of both: they stood apart, and added up they cancel the base tone of
 * some notes by up to 31 dB. Of the two, the one that holds the most of the base tone is taken.
 */
export function fuller(channels, rate, midi) {
  const turn = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / rate;
  const [from, length] = [Math.round(0.05 * rate), Math.round(0.6 * rate)];
  const base = (c) => {
    let [re, im] = [0, 0];
    for (let i = 0; i < length; i++) {
      const v = (c[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / length));
      re += v * Math.cos(turn * i);
      im += v * Math.sin(turn * i);
    }
    return (re * re + im * im) / powerOf(c, from, from + length);
  };
  return channels.reduce((best, c) => (base(c) > base(best) ? c : best));
}

/** Where a second recording must start, so that its waves add to the first and do not cancel it. */
export function meeting(first, second, midi, rate) {
  const period = rate / (440 * 2 ** ((midi - 69) / 12));
  const from = Math.round(0.08 * rate);
  const length = Math.round(0.35 * rate);
  let best = { shift: 0, sum: -Infinity };
  for (let shift = -Math.ceil(period / 2); shift <= period / 2; shift++) {
    let sum = 0;
    for (let i = 0; i < length; i += 3) sum += first[from + i] * second[from + i - shift];
    if (sum > best.sum) best = { shift, sum };
  }
  return best.shift;
}

/** Fast Fourier transform in place, for a length that is a power of two. */
export function transform(re, im, back = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    const angle = ((back ? 2 : -2) * Math.PI) / size;
    const cos = Float64Array.from({ length: half }, (_, k) => Math.cos(angle * k));
    const sin = Float64Array.from({ length: half }, (_, k) => Math.sin(angle * k));
    for (let start = 0; start < n; start += size)
      for (let k = 0; k < half; k++) {
        const a = start + k;
        const b = a + half;
        const x = re[b] * cos[k] - im[b] * sin[k];
        const y = re[b] * sin[k] + im[b] * cos[k];
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
  }
  if (back)
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
}

/** Plays a sound in a room, piece by piece. One ear is the real part, the other the imaginary. */
export function inRoom(input, room) {
  const size = 2 ** 18;
  const hop = size - room.left.length;
  const roomRe = new Float64Array(size);
  const roomIm = new Float64Array(size);
  roomRe.set(room.left);
  roomIm.set(room.right);
  transform(roomRe, roomIm);
  const ears = [new Float32Array(input.length), new Float32Array(input.length)];
  for (let start = 0; start < input.length; start += hop) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    re.set(input.subarray(start, start + hop));
    transform(re, im);
    for (let k = 0; k < size; k++) {
      const x = re[k] * roomRe[k] - im[k] * roomIm[k];
      im[k] = re[k] * roomIm[k] + im[k] * roomRe[k];
      re[k] = x;
    }
    transform(re, im, true);
    for (let i = 0; i < size && start + i < input.length; i++) {
      ears[0][start + i] += re[i];
      ears[1][start + i] += im[i];
    }
  }
  return ears;
}

/** 16 bits, with a breath of noise that hides the steps of the smallest sounds. */
export function wavOf(channels, rate, random) {
  const frames = channels[0].length;
  const bytes = Buffer.alloc(44 + frames * 4);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + frames * 4, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 4, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++)
    channels.forEach((c, side) => {
      const value = Math.round(c[i] * 32767 + random() - random());
      bytes.writeInt16LE(Math.min(32767, Math.max(-32768, value)), 44 + i * 4 + side * 2);
    });
  return bytes;
}

/**
 * One struck or plucked note as the app will have it: one microphone, no rumble, no silence before
 * it, cut, faded and as loud as every other note. The fade takes the given share of its length.
 */
export function struckNote(
  { midi, onset, seconds: whole },
  { rate, channels },
  most,
  app,
  fading = 0.4,
) {
  const { loudness, TARGET_LUFS, applyBiquad, highpass } = app;
  let mono = fuller(channels, rate, midi);
  // What lies well below the tone is only the rumble of the room.
  const rumble = highpass(Math.max(30, 0.62 * 440 * 2 ** ((midi - 69) / 12)), rate);
  mono = applyBiquad(applyBiquad(mono, rumble), rumble);
  const tone = powerOf(mono, 0, Math.round(1.5 * rate));
  let noise = [];
  const size = 2 ** 15;
  for (let at = Math.round(0.2 * rate); !noise.length || at + size + 0.3 * rate < mono.length; at += size / 2) {
    const here = noiseIn(mono, rate, at, size);
    if (!noise.length || total(here) < total(noise)) noise = here;
  } // prettier-ignore
  // The note ends before its tone comes within 8 dB of its noise.
  let seconds = Math.min(most, whole - onset);
  for (let t = 0.4; t + 0.1 < seconds; t += 0.1) {
    const now = powerOf(mono, Math.round(t * rate), Math.round((t + 0.1) * rate));
    if (now < 6.3 * total(noise)) seconds = t;
  }
  // Some strings take a while to speak. All of them begin where the rise is half done.
  const peak = mono.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  const speaks = mono.findIndex((v) => Math.abs(v) > peak / 4) / rate;
  const begin = Math.max(onset, speaks - 0.006);
  const step = rate / NOTE_RATE;
  const samples = resampled(mono, step, Math.floor(seconds * NOTE_RATE), begin * rate, bell(0.95 / step)); // prettier-ignore
  // Some files begin in the middle of a wave.
  const rise = 0.003 * NOTE_RATE;
  const fade = fading * samples.length;
  for (let i = 0; i < rise; i++) samples[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade); // prettier-ignore
  // Some keys and strings were struck harder than their neighbours. Where the start stands out by
  // more than 14 dB, its first tenth of a second is eased, so that no note jumps at the listener.
  const crest = 20 * Math.log10(peak) - 10 * Math.log10(tone);
  const ease = Math.min(7, Math.max(0, crest - 14));
  const eased = 0.1 * NOTE_RATE;
  for (let i = 0; i < eased; i++) samples[i] *= 10 ** ((-ease * (0.5 + 0.5 * Math.cos((Math.PI * i) / eased))) / 20); // prettier-ignore
  // As level() in instruments.ts does.
  const lifted = TARGET_LUFS + 3 - loudness([samples.subarray(0, 1.5 * NOTE_RATE)], NOTE_RATE);
  for (let i = 0; i < samples.length; i++) samples[i] *= 10 ** (lifted / 20);
  return {
    samples,
    lifted,
    rate: NOTE_RATE,
    kept: seconds,
    noise: 10 * Math.log10(total(noise) / tone),
    hiss: 10 * Math.log10(total(noise.slice(5)) / tone),
  };
}

/** Seconds of a held note that are measured at once when its loudness is evened out. */
const BREATH = 0.35;

/**
 * One blown or bowed note that the player holds. Its own soft beginning stays. Players swell and
 * fade by up to 12 dB within one long note, which would work against the phrases of the music, so
 * these slow waves are evened out. The bow and the vibrato are much quicker and stay as they are.
 */
export function heldNote({ midi, seconds: whole }, { rate, channels }, wanted, app) {
  const { loudness, TARGET_LUFS, applyBiquad, highpass } = app;
  const rumble = highpass(Math.max(30, 0.62 * 440 * 2 ** ((midi - 69) / 12)), rate);
  const mono = applyBiquad(applyBiquad(fuller(channels, rate, midi), rumble), rumble);
  const level = (from, length) => 10 * Math.log10(powerOf(mono, Math.round(from * rate), Math.round((from + length) * rate)) + 1e-14); // prettier-ignore
  const steps = [];
  for (let t = 0; t + BREATH <= whole; t += 0.05) steps.push(level(t, BREATH));
  const usual = [...steps].sort((a, b) => a - b)[Math.floor(steps.length * 0.6)];
  // It begins where the sound comes out of the noise of the room.
  let begin = 0;
  while (level(begin, 0.02) < usual - 26) begin += 0.005;
  // The player stops where the sound falls and does not come back.
  let stops = whole;
  while (level(stops - 0.1, 0.1) < usual - 9) stops -= 0.05;
  const seconds = Math.min(wanted, stops - begin);
  const step = rate / NOTE_RATE;
  const samples = resampled(mono, step, Math.floor(seconds * NOTE_RATE), begin * rate, bell(0.95 / step)); // prettier-ignore
  const lift = (t) => {
    const at = Math.min(steps.length - 1.001, Math.max(0.3, t + begin - BREATH / 2) / 0.05);
    const n = Math.floor(at);
    const here = steps[n] + (steps[n + 1] - steps[n]) * (at - n);
    return Math.max(-10, Math.min(10, 0.85 * (usual - here)));
  };
  for (let i = 0; i < samples.length; i++) samples[i] *= 10 ** (lift(i / NOTE_RATE) / 20);
  const rise = 0.02 * NOTE_RATE;
  const fade = 0.4 * NOTE_RATE;
  for (let i = 0; i < rise; i++) samples[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade); // prettier-ignore
  const lifted = TARGET_LUFS + 3 - loudness([samples.subarray(0, 1.5 * NOTE_RATE)], NOTE_RATE);
  for (let i = 0; i < samples.length; i++) samples[i] *= 10 ** (lifted / 20);
  return { samples, lifted, rate: NOTE_RATE, kept: seconds };
}
