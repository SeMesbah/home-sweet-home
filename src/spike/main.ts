import { startMetronome } from '../app/metronome';
import { connectOutput, ringBell } from '../audio/engine';
import { applyBiquad, highpass } from '../audio/filters';
import { loudness } from '../audio/loudness';
import {
  FOCUS_PRESETS,
  layerGains,
  REST_PRESETS,
  type FocusPreset,
  type Mix,
  type Mood,
  type RestPreset,
} from '../audio/mix';
import { createMixer } from '../audio/mixer';
import { createPulse } from '../audio/music/pulse';
import { openFloatingWindow } from '../pip/floatingWindow';
import { clicks } from './clicks';

/** Phase 0 proof page: measures how a hidden tab treats timers, sound and the floating window. */

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const out = byId<HTMLPreElement>('out');

interface Report {
  running: boolean;
  visibility: string;
  hiddenMs: number;
  endLateMs: number | null;
  worstWorkerGapMs: number;
  worstPageTimerGapMs: number;
  frames: number;
  floatingSize?: string;
  worstFrameGapMs: number | null;
  soundLagMs: number | null;
  worstSilenceMs: number | null;
  /** What was played through the real mixer. */
  preset?: string;
}

declare global {
  interface Window {
    runProof: (o: {
      minutes: number;
      sound: boolean;
      float: boolean;
      /** Loudness from 0 to 1, as on the volume slider. */
      level?: number;
      mood?: Mood;
      preset?: FocusPreset | RestPreset;
    }) => Promise<void>;
    proof?: Report;
    measureSound: typeof measureSound;
    minuteByMinute: typeof minuteByMinute;
    renderSound: typeof renderSound;
    presets: Record<Mood, Record<string, Mix>>;
    renderPulse: typeof renderPulse;
    countClicks: typeof clicks;
  }
}

window.runProof = async (options) => {
  const { minutes, sound, float, level = 0.2, mood = 'focus', preset = 'lateNight' } = options;
  const startedAt = Date.now();
  const endsAt = startedAt + minutes * 60_000;
  const r: Report = {
    running: true,
    visibility: document.visibilityState,
    hiddenMs: 0,
    endLateMs: null,
    worstWorkerGapMs: 0,
    worstPageTimerGapMs: 0,
    frames: 0,
    worstFrameGapMs: null,
    soundLagMs: null,
    worstSilenceMs: null,
  };
  window.proof = r;

  let context: AudioContext | undefined;
  let analyser: AnalyserNode | undefined;
  let mixer: ReturnType<typeof createMixer> | undefined;
  if (sound) {
    context = new AudioContext();
    // The preset exactly as the app plays it. The analyser listens at the mixer's output.
    const mix = { ...FOCUS_PRESETS, ...(mood === 'rest' ? REST_PRESETS : {}) }[preset as FocusPreset]; // prettier-ignore
    if (!mix) throw new Error(`There is no preset ${preset} for ${mood}`);
    analyser = context.createAnalyser();
    const heard = new GainNode(context);
    heard.connect(connectOutput(context, level));
    heard.connect(analyser);
    mixer = createMixer(context, heard, { seed: 5 });
    await mixer.set(layerGains(mix, mood), mix.pulse, 0.5);
    r.preset = `${mood} ${preset}`;
    r.worstSilenceMs = 0;
  }

  let lastFrame: (() => number) | undefined;
  const floating = float ? await openFloatingWindow({ width: 320, height: 200 }) : null;
  if (floating) {
    const canvas = floating.document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    floating.document.body.append(canvas);
    const g = canvas.getContext('2d');
    let last = floating.performance.now();
    r.worstFrameGapMs = 0;
    lastFrame = () => floating.performance.now() - last;
    const frame = (t: number) => {
      r.frames++;
      r.worstFrameGapMs = Math.max(r.worstFrameGapMs ?? 0, t - last);
      last = t;
      if (g) {
        g.fillStyle = '#2b2118';
        g.fillRect(0, 0, 320, 180);
        g.fillStyle = '#ffb454';
        g.fillRect((t / 20) % 320, 80, 16, 16);
      }
      if (r.running) floating.requestAnimationFrame(frame);
    };
    floating.requestAnimationFrame(frame);
  }

  let pageTimerAt = performance.now();
  const pageTimer = setInterval(() => {
    const now = performance.now();
    r.worstPageTimerGapMs = Math.max(r.worstPageTimerGapMs, now - pageTimerAt);
    pageTimerAt = now;
  }, 250);

  let beatAt = performance.now();
  let heardAt = beatAt;
  const audioStart = context ? { audio: context.currentTime, wall: beatAt } : null;
  const wave = new Float32Array(2048);
  const stop = startMetronome(() => {
    const now = performance.now();
    const gap = now - beatAt;
    r.worstWorkerGapMs = Math.max(r.worstWorkerGapMs, gap);
    beatAt = now;
    mixer?.tick();
    r.visibility = document.visibilityState;
    // Counts a picture that stopped and never came back, too.
    if (lastFrame) r.worstFrameGapMs = Math.max(r.worstFrameGapMs ?? 0, lastFrame());
    if (floating)
      r.floatingSize = `${floating.innerWidth}x${floating.innerHeight} ${floating.document.visibilityState}`;
    if (document.hidden) r.hiddenMs += gap;
    if (context && analyser && audioStart) {
      analyser.getFloatTimeDomainData(wave);
      if (wave.some((v) => v !== 0)) heardAt = now;
      r.worstSilenceMs = Math.max(r.worstSilenceMs ?? 0, now - heardAt);
      r.soundLagMs = now - audioStart.wall - (context.currentTime - audioStart.audio) * 1000;
    }
    if (Date.now() >= endsAt) {
      r.endLateMs = Date.now() - endsAt;
      r.running = false;
      stop();
      clearInterval(pageTimer);
      void context?.close();
    }
    out.textContent = JSON.stringify(r, null, 2);
  });
};

byId('run').onclick = () =>
  void window.runProof({
    minutes: Number(byId<HTMLInputElement>('minutes').value),
    sound: byId<HTMLInputElement>('sound').checked,
    float: byId<HTMLInputElement>('float').checked,
  });

byId('notify').onclick = async () => {
  out.textContent = `Notification permission: ${await Notification.requestPermission()}. Wait 5 seconds.`;
  setTimeout(
    () =>
      new Notification('Home Sweet Home', { body: 'Time for a rest.', requireInteraction: true }),
    5000,
  );
};

type Sound = 'bell' | { mix: Mix; mood: Mood };

/** Renders the real sound path faster than real time: what would reach the speakers. */
async function renderSound(sound: Sound, seconds: number, seed = 5, volume = 1) {
  const context = new OfflineAudioContext(2, 48_000 * seconds, 48_000);
  const output = connectOutput(context, volume);
  if (sound === 'bell') ringBell(context, output, 'rest', 0);
  else {
    const mixer = createMixer(context, output, { seed });
    await mixer.set(layerGains(sound.mix, sound.mood), sound.mix.pulse, 0.5);
    // Offline the clock stands still until rendering. Long pieces stop now and then to plan on, as
    // the app does; short ones are planned in one go.
    const stretch = 30;
    mixer.tick(Math.min(seconds, stretch + 10));
    for (let at = stretch; at < seconds; at += stretch)
      void context.suspend(at).then(() => {
        mixer.tick(Math.min(seconds - at, stretch + 10));
        return context.resume();
      });
  }
  const rendered = await context.startRendering();
  return [rendered.getChannelData(0), rendered.getChannelData(1)];
}
window.renderSound = renderSound;
window.presets = { focus: FOCUS_PRESETS, rest: REST_PRESETS };

/** A plain tone through the focus pulse, to see what the pulse does at that pitch. */
async function renderPulse(pitch: number, on: boolean) {
  const context = new OfflineAudioContext(1, 48_000 * 3, 48_000);
  const pulse = createPulse(context, context.destination);
  const tone = new OscillatorNode(context, { frequency: pitch });
  tone.connect(pulse.input);
  tone.start();
  pulse.set(on, 0.05);
  return (await context.startRendering()).getChannelData(0);
}
window.renderPulse = renderPulse;

async function measureSound(sound: Sound, seconds: number, seed?: number) {
  const channels = await renderSound(sound, seconds, seed);
  const peak = Math.max(...channels.map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  return {
    lufs: loudness(channels, 48_000),
    peakDb: 20 * Math.log10(peak),
    clicks: channels.reduce((n, c) => n + clicks(c), 0),
  };
}
window.measureSound = measureSound;

/** How loudness and brightness, the share of the power above 6 kHz, move from minute to minute. */
function minuteByMinute(channels: Float32Array[]) {
  const minute = 48_000 * 60;
  const power = (samples: Float32Array) => samples.reduce((sum, v) => sum + v * v, 0);
  return Array.from({ length: Math.floor((channels[0]?.length ?? 0) / minute) }, (_, m) => {
    const part = channels.map((c) => c.subarray(m * minute, (m + 1) * minute));
    const sharp = highpass(6000, 48_000);
    const high = part.map((c) => applyBiquad(applyBiquad(c, sharp), sharp));
    const share = (of: Float32Array[]) => of.reduce((sum, c) => sum + power(c), 0);
    return { lufs: loudness(part, 48_000), bright: share(high) / share(part) };
  });
}
window.minuteByMinute = minuteByMinute;
window.countClicks = clicks;
