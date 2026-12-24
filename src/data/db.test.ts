import { SOUND_VERSION } from '../audio/mix';
import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  NookDatabase,
  readSettings,
  openCheckIn,
  summarize,
  type SessionRecord,
  type SoundTestRecord,
} from './db';

const log = {
  type: 'focus',
  round: 1,
  startedAt: 1000,
  endedAt: 61_000,
  plannedMs: 60_000,
  actualMs: 60_000,
  outcome: 'completed',
} as const;
let db: NookDatabase;

beforeEach(() => {
  db = new NookDatabase(`test-${crypto.randomUUID()}`);
});
afterEach(() => db.delete());

describe('database', () => {
  it('stores sessions with id, createdAt and schemaVersion', async () => {
    await db.addSession(log, 70_000);
    const [row] = await db.sessionsSince(0);
    expect(row).toMatchObject({ ...log, createdAt: 70_000, schemaVersion: 1 });
    expect(await db.sessionsSince(70_001)).toEqual([]);
  });

  it('ignores damaged rows and damaged settings', async () => {
    await db.addSession(log, 5);
    await db.sessions.add({
      id: 'broken',
      createdAt: 6,
      type: '<script>',
    } as unknown as SessionRecord);
    expect(await db.sessionsSince(0)).toHaveLength(1);
    await db.saveSettings({ ...DEFAULT_SETTINGS, volume: 0.2 }, 1);
    expect((await db.loadSettings()).volume).toBe(0.2);
    await db.settings.update('app', { volume: 99 });
    expect(await db.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('gives an unknown time of day or weather its default and keeps the rest', () => {
    const chosen = { ...DEFAULT_SETTINGS, volume: 0.2, timeOfDay: 'night', weather: 'snow' };
    expect(readSettings(chosen)).toEqual(chosen);
    expect(readSettings({ ...chosen, timeOfDay: 'noon' })).toEqual({
      ...chosen,
      timeOfDay: 'clock',
    });
    expect(readSettings({ ...chosen, weather: 'hail' })).toEqual({
      ...chosen,
      weather: 'changing',
    });
  });

  it('refuses to save settings outside their limits', async () => {
    await expect(db.saveSettings({ ...DEFAULT_SETTINGS, volume: 2 }, 1)).rejects.toThrow();
  });

  it.each([
    ['brown', 'silence', 'quietHum', 'silence'],
    ['silence', 'pink', 'silence', 'custom'],
    ['white', 'brown', 'custom', 'custom'],
  ])('upgrades the old choice %s / %s', async (focus, rest, focusPreset, restPreset) => {
    const name = `old-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(1).stores({ sessions: 'id, createdAt, type', settings: 'id' });
    await old.table('settings').put({
      id: 'app',
      createdAt: 1,
      schemaVersion: 1,
      rhythm: 'deep',
      custom: { focus: 30, rest: 6, longRest: 18 },
      focusSound: focus,
      breakSound: rest,
      volume: 0.3,
      floatOnStart: false,
    });
    old.close();
    const upgraded = new NookDatabase(name);
    const settings = await upgraded.loadSettings();
    expect(settings).toMatchObject({
      rhythm: 'deep',
      custom: { focus: 30, rest: 6, longRest: 18 },
      volume: 0.3,
      floatOnStart: false,
      focusMix: { preset: focusPreset },
      breakMix: { preset: restPreset },
      motion: 'system',
      checkIns: true,
      timeOfDay: 'clock',
      weather: 'changing',
      lastExportAt: null,
    });
    if (focusPreset === 'custom') expect(settings.focusMix.noise).toBe(focus);
    if (restPreset === 'custom') expect(settings.breakMix.noise).toBe(rest);
    expect(await upgraded.settings.get('app')).not.toHaveProperty('focusSound');
    await upgraded.delete();
  });

  it('upgrades version 2 and keeps everything that was there', async () => {
    const name = `old-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(1).stores({ sessions: 'id, createdAt, type', settings: 'id' });
    old.version(2).stores({});
    const { motion, checkIns, lastExportAt, ...v2 } = DEFAULT_SETTINGS;
    const session = { ...log, id: crypto.randomUUID(), createdAt: 9, schemaVersion: 1 };
    await old.table('sessions').put(session);
    await old
      .table('settings')
      .put({ ...v2, volume: 0.7, id: 'app', createdAt: 1, schemaVersion: 2 });
    old.close();
    const upgraded = new NookDatabase(name);
    expect(await upgraded.loadSettings()).toEqual({
      ...v2,
      volume: 0.7,
      motion,
      checkIns,
      lastExportAt,
    });
    expect(await upgraded.sessionsSince(0)).toEqual([session]);
    expect(await upgraded.checkInsSince(0)).toEqual([]);
    await upgraded.delete();
  });

  it('stores check-ins and leaves damaged ones out', async () => {
    const entry = {
      moment: 'anxious',
      pairId: null,
      anxiety: 7,
      energy: null,
      extra: { kind: 'topic', value: 'work' },
      note: '<script>',
    } as const;
    const saved = await db.addCheckIn(entry, 50);
    await db.checkins.add({ ...saved, id: crypto.randomUUID(), anxiety: 99 });
    expect(await db.checkInsSince(0)).toEqual([saved]);
    expect(await db.checkInsSince(51)).toEqual([]);
    await expect(db.addCheckIn({ ...entry, anxiety: 11 }, 1)).rejects.toThrow();
    await expect(db.addCheckIn({ ...entry, note: 'x'.repeat(2001) }, 1)).rejects.toThrow();
  });

  it('finds the newest sound test that is still running', async () => {
    const soundTest = (createdAt: number, finishedAt: number | null): SoundTestRecord => ({
      id: crypto.randomUUID(),
      createdAt,
      schemaVersion: 1,
      options: ['fireside', 'silence'],
      order: Array.from({ length: 16 }, (_, i) => (i % 2 ? 1 : 0)),
      ratings: [],
      finishedAt,
      soundVersion: SOUND_VERSION,
    });
    await db.saveSoundTest(soundTest(1, null));
    const running = soundTest(2, null);
    await db.saveSoundTest(running);
    await db.saveSoundTest(soundTest(3, 4));
    expect(await db.currentSoundTest()).toEqual(running);
    expect(await db.soundTests()).toHaveLength(3);
  });

  it('ends a running test that began with older sounds, and keeps its ratings', async () => {
    const old: SoundTestRecord = {
      id: crypto.randomUUID(),
      createdAt: 1,
      schemaVersion: 1,
      options: ['fireside', 'silence'],
      order: Array.from({ length: 16 }, (_, i) => (i % 2 ? 1 : 0)),
      ratings: [{ at: 2, option: 0, rating: 4 }],
      finishedAt: null,
    };
    await db.saveSoundTest(old);
    expect(await db.currentSoundTest()).toBeUndefined();
    expect(await db.endOutdatedSoundTests(9)).toBe(true);
    expect(await db.soundTests()).toEqual([{ ...old, finishedAt: 9 }]);
    expect(await db.endOutdatedSoundTests(10)).toBe(false);
  });

  it('counts skipped breaks as missed, but not postponed ones', () => {
    const row = (type: string, outcome: string) => ({ ...log, type, outcome }) as SessionRecord;
    const rows = [
      row('focus', 'completed'),
      row('break', 'postponed'),
      row('focus', 'completed'),
      row('break', 'completed'),
      row('longBreak', 'skipped'),
      row('break', 'stopped'),
    ];
    expect(summarize(rows)).toEqual({
      focusRounds: 2,
      focusMinutes: 2,
      breaksTaken: 1,
      breaksOffered: 2,
    });
  });
});

describe('the open check-in kept for a reload', () => {
  const kept = {
    round: 2,
    breakStartedAt: 5000,
    draft: {
      step: 'energy',
      question: 'topic',
      anxiety: 4,
      energy: null,
      extra: null,
      note: '',
      pairId: null,
    },
  } as const;
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('comes back as it was saved, and is gone once removed', () => {
    openCheckIn.save(kept);
    expect(openCheckIn.load()).toEqual(kept);
    openCheckIn.save(null);
    expect(openCheckIn.load()).toBeUndefined();
    expect(store.size).toBe(0);
  });

  it.each([
    'not json',
    'null',
    JSON.stringify({ ...kept, round: 0 }),
    JSON.stringify({ ...kept, draft: { ...kept.draft, step: 'done' } }),
    JSON.stringify({ ...kept, draft: { ...kept.draft, anxiety: 11 } }),
  ])('ignores a broken one: %s', (value) => {
    store.set('nook-checkin', value);
    expect(openCheckIn.load()).toBeUndefined();
  });
});
