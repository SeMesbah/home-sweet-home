import { startMetronome } from '../app/metronome';
import { connectOutput, ringBell } from '../audio/engine';
import { loudness } from '../audio/loudness';
import { layerGains, type Mix, type Mood } from '../audio/mix';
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
}

declare global {
  interface Window {
    runProof: (o: {
      minutes: number;
      sound: boolean;
      float: boolean;
      level?: number;
    }) => Promise<void>;
    proof?: Report;
    measureSound: typeof measureSound;
    renderSound: typeof renderSound;
    renderPulse: typeof renderPulse;
    countClicks: typeof clicks;
  }
}

window.runProof = async ({ minutes, sound, float, level = 0.05 }) => {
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
  if (sound) {
    context = new AudioContext();
    const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * level;
    analyser = context.createAnalyser();
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    source.connect(analyser).connect(context.destination);
    source.start();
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
    () => new Notification('Nook', { body: 'Time for a rest.', requireInteraction: true }),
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
    // Offline the clock stands still until rendering, so everything is planned in one go.
    mixer.tick(seconds);
  }
  const rendered = await context.startRendering();
  return [rendered.getChannelData(0), rendered.getChannelData(1)];
}
window.renderSound = renderSound;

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
window.countClicks = clicks;
