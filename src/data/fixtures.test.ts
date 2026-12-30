import 'fake-indexeddb/auto';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FOCUS_PRESETS } from '../audio/mix';
import { exportBackup, importBackup, type Backup } from './backup';
import { DEFAULT_SETTINGS, NookDatabase, type Settings } from './db';

const folder = new URL('./fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => name.endsWith('.json'));
const fixture = (name: string) => JSON.parse(readFileSync(new URL(name, folder), 'utf8')) as Backup;

const latest = fixture('phase-7e.json');
const record = latest.settings[0];
if (!record) throw new Error('no settings in the fixture');
const keys = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];
const changed = Object.fromEntries(keys.map((key) => [key, record[key]])) as unknown as Settings;

let db: NookDatabase;
beforeEach(() => {
  db = new NookDatabase(`test-${crypto.randomUUID()}`);
});
afterEach(() => db.delete());

/** Puts a record in the table as another build might have left it. */
const store = (values: object) => db.table('settings').put({ ...record, ...values });
const backupWith = (values: object) =>
  new Blob([JSON.stringify({ ...latest, settings: [{ ...record, ...values }] })]);

describe('stored backups', () => {
  it.each(names)('%s imports and exports the same records', async (name) => {
    const stored = fixture(name);
    await importBackup(db, new Blob([JSON.stringify(stored)]));
    const again = await exportBackup(db, stored.exportedAt);
    // Settings added by a later phase may appear beside the old ones.
    expect(again).toMatchObject(stored);
    for (const table of ['sessions', 'checkins', 'soundTests'] as const)
      expect(again[table]).toEqual(stored[table]);
  });

  it('change every setting, so that a lost one shows', () => {
    for (const key of keys) expect(changed[key], key).not.toEqual(DEFAULT_SETTINGS[key]);
  });
});

describe('settings from another build', () => {
  it.each(keys)('an unknown %s costs only that setting', async (key) => {
    const expected = { ...changed, [key]: DEFAULT_SETTINGS[key] };
    await store({ [key]: 'from another build' });
    expect(await db.loadSettings()).toEqual(expected);
    await db.table('settings').clear();
    await importBackup(db, backupWith({ [key]: 'from another build' }));
    expect(await db.loadSettings()).toEqual(expected);
  });

  it('drops only the mix that holds an unknown sound', async () => {
    await store({ focusMix: { ...changed.focusMix, preset: 'thunder' } });
    expect(await db.loadSettings()).toEqual({ ...changed, focusMix: DEFAULT_SETTINGS.focusMix });
  });

  it('plays a preset as it is today, and keeps the pulse', async () => {
    const old = { preset: 'fireside', noise: 'pink', pulse: true };
    const levels = { noise: 0, rain: 0, fire: 0.4, stream: 0, birds: 0, music: 0.1 };
    await store({ focusMix: { ...old, levels } });
    const { focusMix } = await db.loadSettings();
    expect(focusMix).toEqual({ ...FOCUS_PRESETS.fireside, preset: 'fireside', pulse: true });
  });

  it('leaves a mix from before the beats as it was: none of them, and the small hearth', async () => {
    const levels = { noise: 0.1, rain: 0.2, fire: 0.4, stream: 0.5, birds: 0.6, music: 0.7 };
    const mine = { preset: 'custom', noise: 'pink', pulse: true, levels };
    await store({ focusMix: mine });
    const { focusMix } = await db.loadSettings();
    const kinds = { rainKind: 'rainRoof', fireKind: 'fire', songKind: 'steadyCalm' };
    expect(focusMix).toEqual({
      ...mine,
      ...kinds,
      levels: { ...levels, beats: 0, snow: 0, jazz: 0, songs: 0 },
    });
    await store({ focusMix: { ...mine, fireKind: 'bonfire', levels: { ...levels, beats: 0.5 } } });
    expect((await db.loadSettings()).focusMix).toMatchObject({ fireKind: 'fire', levels: { beats: 0.5 } }); // prettier-ignore
  });

  it('gives a mix without a kind of rain, or with an unknown one, the rain on the roof', async () => {
    const mine = { ...changed.focusMix, preset: 'custom' as const };
    for (const rainKind of [undefined, 'monsoon']) {
      await store({ focusMix: { ...mine, rainKind } });
      expect((await db.loadSettings()).focusMix).toEqual({ ...mine, rainKind: 'rainRoof' });
      await db.table('settings').clear();
      await importBackup(db, backupWith({ focusMix: { ...mine, rainKind } }));
      expect((await db.loadSettings()).focusMix).toEqual({ ...mine, rainKind: 'rainRoof' });
    }
    await store({ focusMix: { ...mine, rainKind: 'rainSteady' } });
    expect((await db.loadSettings()).focusMix.rainKind).toBe('rainSteady');
  });

  it('gives a mix with an unknown kind of song the first one', async () => {
    const mine = { ...changed.focusMix, preset: 'custom' as const };
    await store({ focusMix: { ...mine, songKind: 'opera' } });
    expect((await db.loadSettings()).focusMix).toEqual({ ...mine, songKind: 'steadyCalm' });
    await store({ focusMix: mine });
    expect((await db.loadSettings()).focusMix.songKind).toBe('lofiCafe');
  });

  it('gives a missing field its default', async () => {
    await store({ volume: undefined });
    expect(await db.loadSettings()).toEqual({ ...changed, volume: DEFAULT_SETTINGS.volume });
  });

  it('gives the defaults when nothing is stored', async () => {
    expect(await db.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('reads a newer record and keeps its extra field when saving', async () => {
    await store({ schemaVersion: 4, lamps: 'warm', rhythm: 'marathon' });
    const loaded = await db.loadSettings();
    expect(loaded).toEqual({ ...changed, rhythm: DEFAULT_SETTINGS.rhythm });
    await db.saveSettings({ ...loaded, volume: 0.9 }, 5);
    expect(await db.settings.get('app')).toMatchObject({ lamps: 'warm', schemaVersion: 3 });
    expect(await db.loadSettings()).toEqual({ ...loaded, volume: 0.9 });
  });

  it('exports a newer record in the shape of this build', async () => {
    await store({ schemaVersion: 4, lamps: 'warm' });
    expect((await exportBackup(db, 0)).settings).toEqual([record]);
  });

  it.each<[string, object]>([
    ['another id', { id: 'other' }],
    ['no creation time', { createdAt: undefined }],
    ['an old version', { schemaVersion: 2 }],
  ])('still refuses a backup whose settings have %s', async (_, values) => {
    await expect(importBackup(db, backupWith(values))).rejects.toMatchObject({
      problem: 'damaged',
    });
    expect(await db.sessions.count()).toBe(0);
  });
});
