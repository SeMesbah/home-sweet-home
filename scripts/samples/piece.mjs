/**
 * One written piece of two minutes to decide by: played once with recorded single notes and once
 * with today's calculated instruments. Both play exactly the same notes in the same room.
 * Usage: node scripts/samples/piece.mjs [recorded] [calculated] [score] [to=folder]
 * Without a word it renders both. "score" writes out the tune over its chords and looks for
 * clashes. The files land in the folder listening/ or in the one given. Nothing is played aloud.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from './app.mjs';
import {
  inRoom,
  meeting,
  noiseIn,
  resampled,
  SOFT_PIANO_FROM,
  struckNote,
  total,
  TUNED,
  wavOf,
} from './tones.mjs';
import { readWav } from './wav.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const samplesFolder = join(root, 'tools', 'samples');
const asked = process.argv.slice(2).filter((word) => !word.startsWith('to='));
const elsewhere = process.argv.find((word) => word.startsWith('to='));
const target = elsewhere ? resolve(elsewhere.slice(3)) : join(root, 'listening');
const RATE = 48_000;
const SEED = 72;

/* ---------------------------------------------------------------------------------- the piece */

const BEAT = 60 / 72;
const BEATS = 3;
const PHRASE = 4 * BEATS;
/** Silence before the first note, and the time in which the last ones ring out. */
const LEAD = 0.15;
const TAIL = 4.8;

/**
 * Four bars are one phrase of ten seconds. In every bar:
 * - chord: what sounds. "2:C7" is a change on the third beat, "=" holds the chord of the bar before.
 * - tune: pitch/beats, one after the other. "-" is a rest, "!" a note that leans into the next one.
 * - by: the instrument of the tune if it is not the piano.
 * - under: the tune an octave lower, for the left hand.
 * - left, harp, bass: beat:pitches, counted from 0. They ring until the chord changes.
 * The level is in decibels: how loud the phrase is beside the others. harpAlone lifts the harp where
 * nothing else carries the music.
 */
const PIECE = [
  {
    name: 'Intro',
    level: -0.8,
    harpAlone: 4,
    bars: [
      { chord: 'Fadd9', harp: '0:F2 .5:C3 1:G3 1.5:A3 2:C4 2.5:G4' },
      { chord: 'Dm7', tune: 'D5/2! C5/1', harp: '0:D3 .5:A3 1:C4 1.5:F4 2.5:A4' },
      { chord: 'Bbmaj9', harp: '0:Bb2 .5:F3 1:A3 1.5:C4 2:D4 2.5:F4' },
      { chord: 'C9sus', tune: 'A4/1! G4/2', harp: '.5:G3 1:Bb3 1.5:D4 2:F4', bass: '0:C2' },
    ],
  },
  {
    name: 'A, question',
    level: -0.5,
    bars: [
      { chord: 'Fadd9', tune: 'A4/1.5 G4/.5 F4/1', left: '0:C3 1:A3+C4', bass: '0:F2' },
      { chord: 'C7/E', tune: 'C5/2 Bb4/1!', left: '0:G3 1:C4', harp: '1.5:E4 2:G4', bass: '0:E2' },
      { chord: 'Dm9', tune: 'A4/1.5 G4/.5 A4/1', left: '0:F3 1:A3+E4', bass: '0:D2' },
      { chord: 'C9sus', tune: 'C5/2 G4/1', left: '0:Bb3', harp: '1:D4 1.5:F4 2.5:D5', bass: '0:C2' },
    ],
  },
  {
    name: 'A, answer',
    level: 0,
    bars: [
      { chord: 'F/A', tune: 'A4/1.5 G4/.5 F4/1', left: '0:F3 1:C4', bass: '0:A1' },
      { chord: 'Bbmaj9 2:Bbm6', tune: 'D5/2! C5/1', left: '0:F3 1:A3+D4 2:G3+Db4', harp: '1:F4 1.5:A4 2.5:F4', bass: '0:Bb1' },
      { chord: 'C7sus 2:C7', tune: 'Bb4/1.5 A4/.5 G4/1', left: '0:F3+Bb3 2:E3+Bb3', bass: '0:C2' },
      { chord: 'Fadd9', tune: 'G4/1! F4/2', left: '0:C3 1:A3', harp: '1.5:A4 2:C5 2.5:F5', bass: '0:F2' },
    ],
  },
  {
    name: 'A again, question',
    level: 0.3,
    bars: [
      { chord: 'Fadd9', tune: 'A4/1 Bb4/.25 A4/.25 G4/.5 F4/1', left: '0:C3 .5:F3 1:C4 2:A3', bass: '0:F2' },
      { chord: 'C7/E', tune: 'C5/2 Bb4/1!', left: '0:G3 .5:C4 1:E4 2:C4', harp: '1:G4 1.5:E5', bass: '0:E2' },
      { chord: 'Dm9', tune: 'A4/1.5 G4/.5 A4/.5 Bb4/.5', left: '0:F3 .5:C4 1.5:E4 2:C4', bass: '0:D2' },
      { chord: 'Gm7 2:C9sus', tune: 'C5/2! G4/1', left: '0:F3+Bb3 1:D4 2:F3+Bb3', harp: '2:Bb4 2.5:D5', bass: '0:G2 2:C2' },
    ],
  },
  {
    name: 'A again, answer',
    level: 0.6,
    bars: [
      { chord: 'F/A 2:F7/A', tune: 'A4/1.5 G4/.5 F4/.5 A4/.5', left: '0:F3 .5:C4 2:C4+Eb4', bass: '0:A1' },
      { chord: 'Bbmaj9 2:Bbm6', tune: 'D5/2! C5/1', left: '0:F3 .5:A3 1:D4 2:G3+Db4', harp: '1:F4 1.5:A4 2.5:F4', bass: '0:Bb1' },
      { chord: 'C7sus 2:C7', tune: 'Bb4/1 C5/.5 A4/.5 G4/1', left: '0:F3+Bb3 1:D4 2:E3+Bb3', bass: '0:C2 2:G2' },
      { chord: 'Fadd9 2:F7/A', tune: 'G4/1! F4/2', left: '0:C3 .5:A3 1:C4 2:C4+Eb4', harp: '1:A4 1.5:C5', bass: '0:F2 2:A1' },
    ],
  },
  {
    name: 'B, question',
    level: 0.2,
    bars: [
      { chord: 'Bbmaj9', tune: 'D5/1.5 C5/.5 D5/1', left: '0:F3+A3', harp: '.5:D4 1:F4 1.5:A4 2.5:F4', bass: '0:Bb2' },
      { chord: 'Am7', tune: 'E5/2 C5/1', left: '0:E3+G3', harp: '.5:C4 1:E4 1.5:G4 2.5:E4', bass: '0:A2' },
      { chord: 'Gm7', tune: 'Bb4/1.5 C5/.5 D5/1', left: '0:F3+Bb3', harp: '.5:D4 1:F4 1.5:G4 2.5:F4', bass: '0:G2' },
      { chord: 'A7sus 2:A7', tune: 'D5/2! C#5/1', left: '0:E3+G3 2:E3+G3', harp: '.5:A3 1:E4 1.5:A4 2.5:E4', bass: '0:A2 2:E2' },
    ],
  },
  {
    name: 'B, answer',
    level: 0.1,
    bars: [
      { chord: 'Dm7', tune: 'F5/1.5 E5/.5 D5/1', left: '0:F3+A3', harp: '.5:C4 1:F4 1.5:A4 2.5:F4', bass: '0:D2' },
      { chord: 'Dbmaj7', tune: 'G5/2! F5/1', left: '0:F3+Ab3', harp: '.5:C4 1:F4 1.5:C5 2.5:Ab4', bass: '0:Db2' },
      { chord: 'Fmaj7/C', tune: 'E5/1.5 D5/.5 C5/1', left: '0:F3+A3', harp: '.5:C4 1:E4 1.5:A4', bass: '0:C2' },
      { chord: 'C9sus', tune: 'A4/1! G4/2', left: '0:F3+Bb3 1:D4', harp: '2:D5 2.5:F5', bass: '0:C2' },
    ],
  },
  {
    name: 'Breath, harp alone',
    level: -0.8,
    harpAlone: 2,
    bars: [
      { chord: 'Bbmaj9', by: 'harp', tune: 'D5/2 F5/1', harp: '0:Bb2 .5:F3 1:A3 1.5:D4 2.5:A4' },
      { chord: 'Bbm6', by: 'harp', tune: 'Db5/2 F5/1', harp: '0:Bb2 .5:F3 1:G3 1.5:Db4 2.5:G4' },
      { chord: 'F/A', by: 'harp', tune: 'C5/2 A4/1', harp: '0:A2 .5:F3 1:A3 1.5:C4 2.5:F4' },
      { chord: 'C9sus', by: 'harp', tune: 'Bb4/3', harp: '0:C3 .5:G3 1:Bb3 1.5:D4 2:F4', bass: '2:C2' },
    ],
  },
  {
    name: 'A returns in the harp',
    level: 0,
    bars: [
      { chord: 'Fadd9', by: 'harp', tune: 'A4/1.5 G4/.5 F4/1', left: '0:C3+A3 1:C4', bass: '0:F2' },
      { chord: 'C7/E', by: 'harp', tune: 'C5/2 Bb4/1!', left: '0:G3+C4 1:E4 1.5:G4', bass: '0:E2' },
      { chord: 'Dm9', by: 'harp', tune: 'A4/1.5 G4/.5 A4/1', left: '0:F3+A3 1:C4+E4', bass: '0:D2' },
      { chord: 'Gm7 2:C9sus', by: 'harp', tune: 'C5/2! G4/1', left: '0:F3+Bb3 1:D4 2:F3+Bb3 2.5:D4', bass: '0:G2 2:C2' },
    ],
  },
  {
    name: 'A returns in octaves',
    level: 0.8,
    bars: [
      { chord: 'F/A 2:F7/A', tune: 'A4/1.5 G4/.5 F4/1', under: 'A3/1.5 G3/.5 F3/1', harp: '.5:C4 1:C5 2:Eb4 2.5:C5', bass: '0:A1' },
      { chord: 'Bbmaj9 2:Bbm6', tune: 'D5/2! C5/1', under: 'D4/2', left: '0:F3 2:G3+Db4', harp: '.5:F4 1:A4 1.5:F5 2.5:F4', bass: '0:Bb1' },
      { chord: 'C7sus 2:C7', tune: 'Bb4/1.5 A4/.5 G4/1', under: 'Bb3/1.5 A3/.5 G3/1', left: '0:F3 2:E3', harp: '1:D4 1.5:F4 2.5:E4', bass: '0:C2' },
      { chord: 'Dm7', tune: 'G4/1! F4/2', under: 'G3/1 F3/2', harp: '1:C4 1.5:A4 2:C5 2.5:F5', bass: '0:D2' },
    ],
  },
  {
    name: 'Outro',
    level: -0.4,
    bars: [
      { chord: 'Bbmaj9', tune: 'A4/1.5 G4/.5 F4/1', left: '0:F3 1:D4', bass: '0:Bb1' },
      { chord: 'Bbm6', tune: 'C5/2! Bb4/1', left: '0:F3 1:Db4', harp: '1.5:F4 2:G4', bass: '0:Bb2' },
      { chord: 'F/A', tune: 'A4/1.5 G4/.5 A4/1', left: '0:F3 1:C4', bass: '0:A1' },
      { chord: 'D7', tune: 'C5/2 A4/1', left: '0:F#3 1:C4', harp: '1:F#4 2.5:D5', bass: '0:D2' },
    ],
  },
  {
    name: 'Coming to rest',
    level: -2,
    bars: [
      { chord: 'Gm7', tune: 'Bb4/1.5 A4/.5 G4/1', left: '0:F3+Bb3 1:D4', bass: '0:G2' },
      { chord: 'C9sus 2:C7', tune: 'A4/1! G4/2', left: '0:F3+Bb3 1:D4 2:E3+Bb3', bass: '0:C2' },
      { chord: 'Fadd9', tune: 'G4/1! F4/2', left: '0:C3+A3', harp: '1:C4 1.5:G4 2:A4 2.5:C5', bass: '0:F2' },
      { chord: '=', left: '1:F2+C3+A3+C4', harp: '0:F5' },
    ],
  },
]; // prettier-ignore

/** The last two bars slow down, by this share at the very end. */
const SLOWING = 0.3;
const TOTAL_BEATS = PIECE.length * PHRASE;
const secondsAt = (beat) => {
  const late = Math.max(0, beat - (TOTAL_BEATS - 2 * BEATS));
  return LEAD + BEAT * (beat + (SLOWING * late * late) / (4 * BEATS));
};

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
function midiOf(name) {
  const [, letter, sign, octave] = /^([A-G])([b#]?)(\d)$/.exec(name) ?? [];
  if (!letter) throw new Error(`Not a pitch: ${name}`);
  return 12 * (Number(octave) + 1) + LETTERS[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
}

/** Turns the written bars into notes with their beats, and the chords into stretches. */
function read() {
  const chords = [];
  const notes = [];
  PIECE.forEach(({ bars }, phrase) =>
    bars.forEach((bar, b) => {
      const start = phrase * PHRASE + b * BEATS;
      if (bar.chord !== '=')
        for (const part of bar.chord.split(' ')) {
          const [at, name] = part.includes(':') ? part.split(':') : ['0', part];
          chords.push({ beat: start + Number(at), name });
        }
      const line = (text, role, instrument) => {
        let beat = start;
        for (const word of (text ?? '').split(' ').filter(Boolean)) {
          const [pitch, rest] = word.split('/');
          const beats = Number(rest.replace('!', ''));
          if (pitch !== '-')
            notes.push({ role, instrument, phrase, beat, beats, midi: midiOf(pitch), leans: rest.endsWith('!') }); // prettier-ignore
          beat += beats;
        }
        if (beat > start + BEATS) throw new Error(`Too many beats: ${text}`);
      };
      const hand = (text, role, instrument) => {
        for (const word of (text ?? '').split(' ').filter(Boolean)) {
          const [at, pitches] = word.split(':');
          pitches.split('+').forEach((pitch, nth) => notes.push({ role, instrument, phrase, beat: start + Number(at), midi: midiOf(pitch), nth })); // prettier-ignore
        }
      };
      line(bar.tune, 'tune', bar.by ?? 'piano');
      line(bar.under, 'under', 'piano');
      hand(bar.left, 'left', 'piano');
      hand(bar.harp, 'harp', 'harp');
      hand(bar.bass, 'bass', 'contrabass');
    }),
  );
  chords.forEach((c, i) => (c.end = chords[i + 1]?.beat ?? TOTAL_BEATS + 9));
  const chordAt = (beat) => chords.findLast((c) => c.beat <= beat + 1e-6);
  const tune = notes.filter((n) => n.role === 'tune');
  for (const n of notes) {
    const after = tune[tune.indexOf(n) + 1];
    // A tune note sings until the next one. Everything else rings until the pedal changes.
    if (n.role === 'tune')
      n.end = Math.min(after?.beat ?? Infinity, Math.max(n.beat + n.beats, chordAt(n.beat + n.beats - 0.01).end)); // prettier-ignore
    else if (n.role === 'under') n.end = n.beat + n.beats;
    else n.end = chordAt(n.beat).end;
  }
  // The same string cannot sound twice.
  for (const n of notes)
    for (const m of notes)
      if (m !== n && m.instrument === n.instrument && m.midi === n.midi && m.beat > n.beat)
        n.end = Math.min(n.end, m.beat);
  // One bass string at a time.
  const bass = notes.filter((n) => n.role === 'bass');
  bass.forEach((n, i) => (n.end = Math.min(n.end, bass[i + 1]?.beat ?? Infinity)));
  return { chords, chordAt, notes: notes.sort((a, b) => a.beat - b.beat || a.midi - b.midi) };
}

/* ------------------------------------------------------------------------- looking for clashes */

const QUALITIES = {
  '': [0, 4, 7],
  add9: [0, 4, 7, 2],
  maj7: [0, 4, 7, 11],
  maj9: [0, 4, 7, 11, 2],
  7: [0, 4, 7, 10],
  '7sus': [0, 5, 7, 10],
  '9sus': [0, 5, 7, 10, 2],
  m6: [0, 3, 7, 9],
  m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 2],
};
function tonesOf(name) {
  const [, letter, sign, quality] = /^([A-G])([b#]?)([^/]*)/.exec(name);
  const base = LETTERS[letter] + (sign === '#' ? 1 : sign === 'b' ? 11 : 0);
  return QUALITIES[quality].map((step) => (base + step) % 12);
}

/** Writes the tune over its chords and lists what might rub, stay too low or wander off. */
function inspect({ notes, chordAt }) {
  const place = (beat) => `phrase ${Math.floor(beat / PHRASE) + 1} bar ${Math.floor((beat % PHRASE) / BEATS) + 1} beat ${(beat % BEATS) + 1}`; // prettier-ignore
  PIECE.forEach(({ name }, phrase) => {
    const bars = [0, 1, 2, 3].map((b) => {
      const start = phrase * PHRASE + b * BEATS;
      const own = notes.filter((n) => n.role === 'tune' && n.beat >= start && n.beat < start + BEATS); // prettier-ignore
      return own
        .map((n) => {
          const { name: chord } = chordAt(n.beat);
          const inside = tonesOf(chord).includes(n.midi % 12);
          return `${nameOf(n.midi)}${inside ? '' : '*'}${n.beat % 1 ? '' : `(${chord})`}`;
        })
        .join(' ');
    });
    console.log(`${String(phrase + 1).padStart(2)} ${name}: ${bars.join(' | ')}`);
  });
  console.log('* is not a note of the chord');
  const found = new Set();
  for (const a of notes)
    for (const b of notes) {
      const from = Math.max(a.beat, b.beat);
      const both = Math.min(a.end, b.end) - from;
      if (a === b || both <= 0.01) continue;
      const apart = b.midi - a.midi;
      const label = `${place(from)}: ${nameOf(a.midi)} (${a.role}) under ${nameOf(b.midi)} (${b.role}) for ${both.toFixed(2)} beats`;
      if (apart === 1 || apart === 13 || apart === 25) found.add(`half step or minor ninth, ${label}`); // prettier-ignore
      if (apart > 0 && apart < 7 && a.midi < 48) found.add(`low and close, ${label}`);
      if (apart === 0 && a.role === 'tune' && b.role !== 'under') found.add(`the same pitch as the tune, ${label}`); // prettier-ignore
      if (apart === 2 && b.role === 'tune' && both >= 1) found.add(`whole step under the tune, ${label}`); // prettier-ignore
    }
  console.log([...found].join('\n') || 'nothing rubs');
  const tune = notes.filter((n) => n.role === 'tune');
  const moves = tune.slice(1).map((n, i) => Math.abs(n.midi - tune[i].midi));
  const top = Math.max(...tune.map((n) => n.midi));
  console.log(
    `steps ${((100 * moves.filter((m) => m <= 2).length) / moves.length).toFixed(0)}%, widest leap ${Math.max(...moves)}, highest note ${nameOf(top)}, heard ${tune.filter((n) => n.midi === top).length} time(s)`,
  );
  for (const role of ['tune', 'under', 'left', 'harp', 'bass']) {
    const own = notes.filter((n) => n.role === role).map((n) => n.midi);
    console.log(`  ${role}: ${own.length} notes, ${nameOf(Math.min(...own))} to ${nameOf(Math.max(...own))}`); // prettier-ignore
  }
}

/* ----------------------------------------------------------------------------------- the player */

/** Seconds in which a string is damped. The bass player's finger is quicker than the pedal. */
const RELEASE = { tune: 0.28, under: 0.3, left: 0.35, harp: 0.6, bass: 0.18 };
/** Seconds between the notes of a rolled chord. */
const ROLL = { left: 0.026, harp: 0.03, bass: 0 };
const TOUCH = { tune: 0.52, under: 0.25, left: 0.2, harp: 0.4, bass: 0.45 };

/** Gives every written note its moment, loudness and touch, as a person would. */
function perform({ notes }, random) {
  const about = (most) => (random() + random() - 1) * most;
  const tune = notes.filter((n) => n.role === 'tune');
  return notes.map((n) => {
    const along = (n.beat % PHRASE) / PHRASE;
    // The phrase swells towards its middle, eases, and hurries and lingers by a hair with it.
    const swell = 2.6 * Math.sin(Math.PI * Math.min(1, along * 0.92 + 0.06)) ** 1.2 - 1.7;
    let decibels = PIECE[n.phrase].level + swell + about(0.5);
    let time = secondsAt(n.beat) - 0.018 * Math.sin(2 * Math.PI * along) + about(0.007);
    if (n.role === 'tune') {
      const before = tune[tune.indexOf(n) - 1];
      const resolves = before?.leans && n.beat - before.beat <= 3;
      decibels += 0.1 * (n.midi - 71) + (n.beat % BEATS === 0 ? 0.3 : -0.3);
      // A long note is played fuller, because it has to last. A short one passes by.
      decibels += 1.5 * Math.log2(n.beats);
      if (n.leans) decibels += 0.9;
      if (resolves) decibels -= 1.6;
      // Late on a note that leans, a hair early on the short one that leads on.
      time += n.leans ? 0.03 : n.beats < 1 ? -0.006 : 0.014;
    } else {
      time += (n.nth ?? 0) * (ROLL[n.role] ?? 0);
      if (n.beat % BEATS !== 0) decibels -= n.role === 'bass' ? 2.5 : 0.8;
      if (n.role === 'harp') {
        time += 0.006;
        decibels += PIECE[n.phrase].harpAlone ?? 0;
      }
    }
    const last = n.phrase === PIECE.length - 1 && n.beat >= TOTAL_BEATS - BEATS;
    if (last) {
      decibels -= 2;
      time += (n.nth ?? 0) * 0.045;
    }
    const held = n.end > TOTAL_BEATS ? 20 : secondsAt(n.end) - time + (n.role === 'tune' ? 0.05 : 0); // prettier-ignore
    return {
      ...n,
      time: Math.max(0, time),
      gain: 10 ** (decibels / 20),
      touch: Math.min(0.9, Math.max(0.05, TOUCH[n.role] + 0.055 * decibels)),
      held,
      release: RELEASE[n.role],
    };
  });
}

/* --------------------------------------------------------------------------------- the two banks */

const SECONDS = { piano: 5, harp: 5, contrabass: 2.5 };
const MOST_MOVED = 3.5;
/** Recorded notes as the app will have them: mono, 32 kHz, cut, faded, equally loud. */
async function recordedBank(app) {
  const { applyBiquad, lowpass } = app;
  const list = JSON.parse(await readFile(join(samplesFolder, 'notes.json'), 'utf8'));
  const sounds = list.map((note) => ({ ...note, midi: TUNED[note.file] ?? note.midi }));
  const ready = (sound) => {
    if (sound.samples) return sound;
    const wav = readWav(join(samplesFolder, sound.instrument, sound.file));
    return Object.assign(sound, struckNote(sound, wav, SECONDS[sound.instrument], app));
  };
  /** The nearest recording, unless a neighbour has much less noise. */
  const nearest = (instrument, kind, midi) => {
    const own = sounds.filter((s) => s.instrument === instrument && s.touch === kind && Math.abs(s.midi - midi) <= MOST_MOVED).map(ready); // prettier-ignore
    if (!own.length) throw new Error(`No ${instrument} near ${nameOf(midi)}`);
    const cost = (s) => Math.abs(s.midi - midi) + Math.max(0, s.noise + 38) / 6;
    const best = own.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    best.used = true;
    return best;
  };
  return {
    sounds,
    find({ instrument, midi, touch }) {
      if (instrument === 'contrabass') return [{ sound: nearest(instrument, 'soft', midi), share: 1 }]; // prettier-ignore
      // The soft piano notes were recorded quietly and hiss. The firm ones are clean, so they always
      // carry a part, made duller the softer the touch is.
      const step = Math.round(touch * 10) / 10;
      const dull = lowpass(1100 + 3200 * step, RATE);
      // The harp was recorded with one touch only and is made duller in the same way.
      const shape = { key: step, of: (samples) => applyBiquad(samples, dull) };
      if (instrument === 'harp') return [{ sound: nearest(instrument, 'soft', midi), share: 1, shape }]; // prettier-ignore
      const firm = midi < SOFT_PIANO_FROM ? 1 : Math.min(1, touch / 0.7);
      return [
        { sound: nearest(instrument, 'mf', midi), share: Math.sin((firm * Math.PI) / 2), shape },
        ...(firm < 0.98 ? [{ sound: nearest(instrument, 'pp', midi), share: Math.cos((firm * Math.PI) / 2) }] : []), // prettier-ignore
      ];
    },
  };
}

const TODAY = { piano: 'piano', contrabass: 'upright', harp: 'guitar' };

/** Today's calculated instruments, picked for each note just as the app does. */
function calculatedBank({ instrumentBank, soundFor, INSTRUMENTS, INSTRUMENT_RATE }) {
  const banks = Object.fromEntries(Object.entries(TODAY).map(([name, own]) => [name, instrumentBank(own, INSTRUMENT_RATE)])); // prettier-ignore
  return {
    find({ instrument, midi, touch }) {
      const own = TODAY[instrument];
      const { touch: t, index } = soundFor({ instrument: own, midi, touch });
      const { low, every } = INSTRUMENTS[own];
      const sound = { file: `${own}-${t}-${index}`, midi: low + index * every, samples: banks[instrument][t][index], rate: INSTRUMENT_RATE }; // prettier-ignore
      return [{ sound, share: 1 }];
    },
  };
}

/* ------------------------------------------------------------------------------------ rendering */

/** Where the instruments sit, from -1 on the left to 1 on the right. */
const PAN = { piano: -0.12, harp: 0.34, contrabass: 0.08 };
/**
 * How loud each part is beside the tune, in LU. The notes of a bank are equally loud one by one,
 * but a recorded string dies away faster or slower than a calculated one, so the same numbers do
 * not balance both. Every part is measured alone and brought to its place, in each bank by itself.
 */
const PLACE = { tunePiano: 0, tuneHarp: -1, under: -9, left: -9, harp: -10, bass: -9 };
const ROOM = 0.32;
const SOFTEN = 5200;

const partOf = (n) => (n.role === 'tune' ? (n.instrument === 'harp' ? 'tuneHarp' : 'tunePiano') : n.role); // prettier-ignore

function render(events, bank, app) {
  const length = Math.ceil((secondsAt(TOTAL_BEATS) + TAIL) * RATE);
  const parts = {};
  const played = new Map();
  let widest = { move: 0 };
  for (const n of events) {
    const picks = bank.find(n);
    for (const { sound } of picks) {
      const move = Math.abs(sound.midi - n.midi);
      if (move > widest.move) widest = { move, what: `${n.instrument} ${nameOf(n.midi)}` };
    }
    // Every pitch of every recording is moved only once.
    const moved = picks.map(({ sound, shape }) => {
      const key = `${n.instrument} ${sound.file} ${n.midi} ${shape?.key}`;
      if (!played.has(key)) {
        const step = (sound.rate / RATE) * 2 ** ((n.midi - sound.midi) / 12);
        {
          const whole = resampled(sound.samples, step, Math.floor((sound.samples.length - 1) / step)); // prettier-ignore
          played.set(key, shape ? shape.of(whole) : whole);
        }
      }
      return played.get(key);
    });
    let shift = 0;
    if (moved.length === 2) {
      const key = `meeting ${n.midi}`;
      if (!played.has(key)) played.set(key, meeting(moved[0], moved[1], n.midi, RATE));
      shift = played.get(key);
    }
    const stem = (parts[partOf(n)] ??= { instrument: n.instrument, samples: new Float32Array(length) }); // prettier-ignore
    const from = Math.round(n.time * RATE);
    const held = Math.round(n.held * RATE);
    const release = Math.round(n.release * RATE);
    const longest = Math.max(...moved.map((m) => m.length));
    const end = Math.min(longest, held + release, length - from);
    // A soft key raises no hard edge: the first milliseconds open a little slower.
    const open = Math.round((n.role === 'tune' ? 0.003 : 0.006) * RATE);
    for (let i = 0; i < end; i++) {
      const a = picks[0].share * (moved[0][i] ?? 0);
      const b = moved[1] ? picks[1].share * (moved[1][i - shift] ?? 0) : 0;
      const letGo = i > held ? 0.5 + 0.5 * Math.cos((Math.PI * (i - held)) / release) : 1;
      const opens = i < open ? 0.5 - 0.5 * Math.cos((Math.PI * i) / open) : 1;
      stem.samples[from + i] += n.gain * letGo * opens * (a + b);
    }
  }
  const { loudness, TARGET_LUFS } = app;
  const corrections = {};
  for (const [part, stem] of Object.entries(parts)) {
    const correction = TARGET_LUFS + PLACE[part] - loudness([stem.samples], RATE);
    corrections[part] = correction;
    stem.samples.forEach((v, i) => (stem.samples[i] = v * 10 ** (correction / 20)));
  }
  return { parts, length, widest, corrections };
}

/** Room, places, a soft ceiling and the wanted loudness: the same for both banks. */
function finish({ parts, length }, app) {
  const { applyBiquad, lowpass, highpass, reverbImpulse, loudness, TARGET_LUFS } = app;
  const ears = [new Float32Array(length), new Float32Array(length)];
  const send = new Float32Array(length);
  for (const [part, { instrument, samples }] of Object.entries(parts)) {
    const angle = ((PAN[instrument] + 1) * Math.PI) / 4;
    const [left, right] = [Math.SQRT2 * Math.cos(angle), Math.SQRT2 * Math.sin(angle)];
    // The bass stays dry, or the room turns to mud.
    const wet = part === 'bass' ? 0.25 : 1;
    for (let i = 0; i < length; i++) {
      ears[0][i] += left * samples[i];
      ears[1][i] += right * samples[i];
      send[i] += wet * samples[i];
    }
  }
  const echo = inRoom(send, reverbImpulse(RATE, 4));
  const fade = 1.2 * RATE;
  const sides = ears.map((ear, side) => {
    for (let i = 0; i < length; i++) ear[i] += ROOM * echo[side][i];
    const soft = applyBiquad(applyBiquad(ear, lowpass(SOFTEN, RATE)), highpass(32, RATE));
    for (let i = 0; i < fade; i++) soft[length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade); // prettier-ignore
    return soft;
  });
  const gain = 10 ** ((TARGET_LUFS - loudness(sides, RATE)) / 20);
  return sides.map((side) => side.map((v) => v * gain));
}

/* ---------------------------------------------------------------------------- writing, measuring */

/** The largest jump between two samples beside the level of the 20 milliseconds around it. */
function largestJump(channels, apartFrom = []) {
  const reach = 0.01 * RATE;
  let worst = { ratio: 0, at: 0 };
  for (const c of channels) {
    let sum = 0;
    let next = 0;
    for (let i = 0; i < 2 * reach; i++) sum += c[i] ** 2;
    for (let i = reach; i + reach < c.length; i++) {
      const level = Math.sqrt(Math.max(0, sum) / (2 * reach));
      const ratio = Math.abs(c[i] - c[i - 1]) / level;
      while (apartFrom[next] + 0.04 < i / RATE) next++;
      const starting = i / RATE > apartFrom[next] - 0.012;
      if (!starting && level > 0.001 && ratio > worst.ratio) worst = { ratio, at: i / RATE };
      sum += c[i + reach] ** 2 - c[i - reach] ** 2;
    }
  }
  return worst;
}

const decibels = (value) => 20 * Math.log10(value || 1e-9);
const joined = (values, places = 1) => values.map((v) => v.toFixed(places)).join(' ');

function report(name, channels, mix, app, events) {
  const { loudness, applyBiquad, lowpass, highpass } = app;
  const piece = (cs, from, to) => cs.map((c) => c.subarray(Math.round(from * RATE), Math.round(to * RATE))); // prettier-ignore
  const lufs = loudness(channels, RATE);
  const peak = channels.reduce((most, c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0);
  const starts = PIECE.map((_, p) => secondsAt(p * PHRASE));
  const jump = largestJump(channels);
  // A plucked string always starts with a jump. Anywhere else a jump would be a click.
  const click = largestJump(channels, events.map((n) => n.time).sort((a, b) => a - b)); // prettier-ignore
  console.log(`\n${name}: ${(channels[0].length / RATE).toFixed(1)} s, ${lufs.toFixed(2)} LUFS, peak ${decibels(peak).toFixed(1)} dBFS`); // prettier-ignore
  console.log(`  loudness of each phrase ${joined(starts.map((s) => loudness(piece(channels, s, s + PHRASE * BEAT), RATE)))}`); // prettier-ignore
  // Bar by bar, so that the swell inside a phrase can be seen.
  const bars = PIECE.map((_, p) => [0, 1, 2, 3].map((b) => loudness(piece(channels, secondsAt(p * PHRASE + b * BEATS), secondsAt(p * PHRASE + (b + 1) * BEATS)), RATE))); // prettier-ignore
  console.log(`  loudness of each bar ${bars.map((b) => joined(b)).join(' | ')}`);
  console.log(`  largest jump ${(jump.ratio).toFixed(3)} of the level around it, at ${jump.at.toFixed(2)} s`); // prettier-ignore
  console.log(
    `  apart from the starts of notes ${click.ratio.toFixed(3)}, at ${click.at.toFixed(2)} s`,
  );
  console.log(`  widest pitch move ${mix.widest.move.toFixed(2)} half tones (${mix.widest.what})`);
  console.log(`  corrected by ${Object.entries(mix.corrections).map(([p, c]) => `${p} ${c.toFixed(1)}`).join(', ')} dB`); // prettier-ignore
  // The tune against everything else, phrase by phrase.
  console.log(`  highest peak of each part ${Object.entries(mix.parts).map(([p, { samples }]) => `${p} ${decibels(samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toFixed(1)}`).join(', ')} dBFS`); // prettier-ignore
  const together = (wanted) => {
    const sum = new Float32Array(mix.length);
    for (const [part, { samples }] of Object.entries(mix.parts))
      if (part.startsWith('tune') === wanted) samples.forEach((v, i) => (sum[i] += v));
    return sum;
  };
  const [tune, rest] = [together(true), together(false)];
  const above = starts.map((s) => loudness(piece([tune], s, s + PHRASE * BEAT), RATE) - loudness(piece([rest], s, s + PHRASE * BEAT), RATE)); // prettier-ignore
  console.log(`  tune above the rest ${joined(above)} dB`);
  const mono = channels[0].map((v, i) => (v + channels[1][i]) / 2);
  // Noise between the notes: the quietest moments of each phrase, and what lies between the tones.
  const size = 2 ** 14;
  const between = starts.map((s) => {
    const moments = [];
    for (let t = s; t < s + PHRASE * BEAT - 0.35; t += 0.1) moments.push(noiseIn(mono, RATE, Math.round(t * RATE), size)); // prettier-ignore
    const hiss = moments.map((m) => 10 * Math.log10(total(m.slice(6)) + 1e-12)).sort((a, b) => a - b); // prettier-ignore
    return { low: hiss[Math.floor(hiss.length * 0.1)], high: hiss[Math.floor(hiss.length * 0.9)] };
  });
  console.log(`  hiss from 2 to 5.5 kHz between the tones, quiet moments ${joined(between.map((b) => b.low), 0)} dBFS`); // prettier-ignore
  console.log(
    `  the same in busy moments ${joined(
      between.map((b) => b.high),
      0,
    )} dBFS`,
  );
  const edges = [30, 100, 200, 400, 800, 1600, 3200, 8000];
  const bands = edges.slice(1).map((high, i) => applyBiquad(applyBiquad(applyBiquad(applyBiquad(mono, highpass(edges[i], RATE)), highpass(edges[i], RATE)), lowpass(high, RATE)), lowpass(high, RATE))); // prettier-ignore
  const power = (c) => Math.sqrt(c.reduce((sum, v) => sum + v * v, 0) / c.length);
  console.log(`  level of the bands ${edges.slice(0, -1).map((e, i) => `${e}-${edges[i + 1]}`).join(', ')} Hz`); // prettier-ignore
  starts.forEach((s, p) => {
    const cut = piece(bands, s, s + PHRASE * BEAT);
    console.log(`    ${String(p + 1).padStart(2)}: ${cut.map((c) => decibels(power(c)).toFixed(1).padStart(6)).join(' ')}`); // prettier-ignore
  });
}

/* ------------------------------------------------------------------------------------- all of it */

const music = read();
if (asked.includes('score')) inspect(music);

const versions = [
  { word: 'calculated', file: 'first-piece-calculated.wav', bank: calculatedBank },
  { word: 'recorded', file: 'first-piece-real-instruments.wav', bank: recordedBank },
].filter(({ word }) => asked.includes(word) || !asked.length);

if (versions.length) {
  const app = await loadApp('audio/music/instruments', 'audio/loudness', 'audio/filters', 'audio/noise', 'core/random'); // prettier-ignore
  const events = perform(music, app.seededRandom(SEED));
  await mkdir(target, { recursive: true });
  for (const { word, file, bank: make } of versions) {
    if (word === 'recorded' && !existsSync(join(samplesFolder, 'notes.json'))) {
      console.log('\ntools/samples/notes.json is missing: run fetch.mjs and measure.mjs first.');
      continue;
    }
    const started = Date.now();
    const bank = await make(app);
    const mix = render(events, bank, app);
    const channels = finish(mix, app);
    await writeFile(join(target, file), wavOf(channels, RATE, app.seededRandom(SEED + 1)));
    report(file, channels, mix, app, events);
    for (const s of bank.sounds?.filter((sound) => sound.used) ?? [])
      console.log(`    ${s.file}: noise ${s.noise.toFixed(0)} dB, above 1 kHz ${s.hiss.toFixed(0)} dB beside the tone, kept ${s.kept.toFixed(1)} s, lifted ${s.lifted.toFixed(0)} dB`); // prettier-ignore
    console.log(`  made in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
}
