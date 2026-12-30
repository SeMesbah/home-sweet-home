/**
 * One written piece of two minutes to decide by: played once with recorded single notes and once
 * with today's calculated instruments. Both play exactly the same notes in the same room.
 * Usage: node scripts/samples/piece.mjs [recorded] [calculated] [score]
 * Without a word it renders both. "score" writes out the tune over its chords and looks for
 * clashes. The files land in the folder listening/. Nothing is played aloud.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const samplesFolder = join(root, 'tools', 'samples');
const asked = process.argv.slice(2);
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

/* ------------------------------------------------------------------------------- reading a sound */

const HALF = 16;
const PHASES = 512;
/** One bell of a windowed sine, cut into fine steps, so that any moment between samples is known. */
function bell(cutoff) {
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
function resampled(input, step, length, start = 0, table = WHOLE) {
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

/* --------------------------------------------------------------------------------- the two banks */

const NOTE_RATE = 32_000;
const SECONDS = { piano: 5, harp: 5, contrabass: 2.5 };
const MOST_MOVED = 3.5;
/** Three bass notes whose overtones say something else than notes.json. */
const TUNED = {
  'BKCtbss_Pizz_F#1_v1_rr1.wav': 42.0,
  'BKCtbss_Pizz_G#1_v1_rr1.wav': 44.03,
  'BKCtbss_Pizz_A1_v1_rr1.wav': 45.19,
};
/** Below this the soft piano notes are full of rumble, and the firm ones play alone. */
const SOFT_PIANO_FROM = 57;

const powerOf = (c, from = 0, to = c.length) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += (c[i] ?? 0) ** 2;
  return sum / Math.max(1, to - from);
};

/**
 * The noise below a tone, as power in each band. A tone is a few narrow lines, noise lies between
 * them, so the middle value of all lines of a band is noise.
 */
const NOISE_EDGES = [30, 60, 120, 250, 500, 1000, 2000, 4000, 5500];
function noiseIn(samples, rate, from, size) {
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
const total = (values) => values.reduce((sum, v) => sum + v, 0);

/**
 * One microphone, not the sum of both: they stood apart, and added up they cancel the base tone of
 * some notes by up to 31 dB. Of the two, the one that holds the most of the base tone is taken.
 */
function fuller(channels, rate, midi) {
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

/** Recorded notes as the app will have them: mono, 32 kHz, cut, faded, equally loud. */
async function recordedBank({ loudness, TARGET_LUFS, applyBiquad, highpass, lowpass }) {
  const { readWav } = await import('./wav.mjs');
  const list = JSON.parse(await readFile(join(samplesFolder, 'notes.json'), 'utf8'));
  const sounds = list.map((note) => ({ ...note, midi: TUNED[note.file] ?? note.midi }));
  const ready = (sound) => {
    if (sound.samples) return sound;
    const { rate, channels } = readWav(join(samplesFolder, sound.instrument, sound.file));
    let mono = fuller(channels, rate, sound.midi);
    // What lies well below the tone is only the rumble of the room.
    const rumble = highpass(Math.max(30, 0.62 * 440 * 2 ** ((sound.midi - 69) / 12)), rate);
    mono = applyBiquad(applyBiquad(mono, rumble), rumble);
    const tone = powerOf(mono, 0, Math.round(1.5 * rate));
    let noise = [];
    const size = 2 ** 15;
    for (let at = Math.round(0.2 * rate); !noise.length || at + size + 0.3 * rate < mono.length; at += size / 2) {
      const here = noiseIn(mono, rate, at, size);
      if (!noise.length || total(here) < total(noise)) noise = here;
    } // prettier-ignore
    sound.noise = 10 * Math.log10(total(noise) / tone);
    sound.hiss = 10 * Math.log10(total(noise.slice(5)) / tone);
    // The note ends before its tone comes within 8 dB of its noise.
    let seconds = Math.min(SECONDS[sound.instrument], sound.seconds - sound.onset);
    for (let t = 0.4; t + 0.1 < seconds; t += 0.1) {
      const now = powerOf(mono, Math.round(t * rate), Math.round((t + 0.1) * rate));
      if (now < 6.3 * total(noise)) seconds = t;
    }
    // Some strings take a while to speak. All of them begin where the rise is half done.
    const peak = mono.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    const speaks = mono.findIndex((v) => Math.abs(v) > peak / 4) / rate;
    const begin = Math.max(sound.onset, speaks - 0.006);
    const step = rate / NOTE_RATE;
    const samples = resampled(mono, step, Math.floor(seconds * NOTE_RATE), begin * rate, bell(0.95 / step)); // prettier-ignore
    // Some files begin in the middle of a wave.
    const rise = 0.003 * NOTE_RATE;
    const fade = 0.4 * samples.length;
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
    return Object.assign(sound, { samples, lifted, rate: NOTE_RATE, kept: seconds });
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

/** Where a second recording must start, so that its waves add to the first and do not cancel it. */
function meeting(first, second, midi) {
  const period = RATE / (440 * 2 ** ((midi - 69) / 12));
  const from = Math.round(0.08 * RATE);
  const length = Math.round(0.35 * RATE);
  let best = { shift: 0, sum: -Infinity };
  for (let shift = -Math.ceil(period / 2); shift <= period / 2; shift++) {
    let sum = 0;
    for (let i = 0; i < length; i += 3) sum += first[from + i] * second[from + i - shift];
    if (sum > best.sum) best = { shift, sum };
  }
  return best.shift;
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
      if (!played.has(key)) played.set(key, meeting(moved[0], moved[1], n.midi));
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

/** Fast Fourier transform in place, for a length that is a power of two. */
function transform(re, im, back = false) {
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
function inRoom(input, room) {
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

/** 16 bits, with a breath of noise that hides the steps of the smallest sounds. */
function wavOf(channels, random) {
  const frames = channels[0].length;
  const bytes = Buffer.alloc(44 + frames * 4);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + frames * 4, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(RATE, 24);
  bytes.writeUInt32LE(RATE * 4, 28);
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
  const quiet = { root, appType: 'custom', configFile: false, logLevel: 'error' };
  const server = await createServer({ ...quiet, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } }); // prettier-ignore
  let app;
  try {
    const paths = ['audio/music/instruments', 'audio/loudness', 'audio/filters', 'audio/noise', 'core/random']; // prettier-ignore
    const loaded = await Promise.all(paths.map((p) => server.ssrLoadModule(`/src/${p}.ts`)));
    app = Object.assign({}, ...loaded);
  } finally {
    await server.close();
  }
  const events = perform(music, app.seededRandom(SEED));
  await mkdir(join(root, 'listening'), { recursive: true });
  for (const { word, file, bank: make } of versions) {
    if (word === 'recorded' && !existsSync(join(samplesFolder, 'notes.json'))) {
      console.log('\ntools/samples/notes.json is missing: run fetch.mjs and measure.mjs first.');
      continue;
    }
    const started = Date.now();
    const bank = await make(app);
    const mix = render(events, bank, app);
    const channels = finish(mix, app);
    await writeFile(join(root, 'listening', file), wavOf(channels, app.seededRandom(SEED + 1)));
    report(file, channels, mix, app, events);
    for (const s of bank.sounds?.filter((sound) => sound.used) ?? [])
      console.log(`    ${s.file}: noise ${s.noise.toFixed(0)} dB, above 1 kHz ${s.hiss.toFixed(0)} dB beside the tone, kept ${s.kept.toFixed(1)} s, lifted ${s.lifted.toFixed(0)} dB`); // prettier-ignore
    console.log(`  made in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
}
