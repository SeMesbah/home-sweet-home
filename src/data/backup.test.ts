import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seededRandom } from '../core/random';
import { addRating, newSoundTest } from '../insights/soundTest';
import {
  backupIsDue,
  checkInsCsv,
  deleteEverything,
  exportBackup,
  importBackup,
  MAX_IMPORT_BYTES,
} from './backup';
import { DEFAULT_SETTINGS, NookDatabase, type NewCheckIn, type SoundTestRecord } from './db';

const script = '<img src=x onerror=alert(1)><script>alert(2)</script>';
const entry: NewCheckIn = {
  moment: 'breakStart',
  pairId: null,
  anxiety: 6,
  energy: 2,
  extra: { kind: 'topic', value: 'work' },
  note: script,
};
let db: NookDatabase;

beforeEach(async () => {
  db = new NookDatabase(`test-${crypto.randomUUID()}`);
  const session = { type: 'focus', round: 1, startedAt: 1, endedAt: 2 } as const;
  await db.addSession({ ...session, plannedMs: 1, actualMs: 1, outcome: 'completed' }, 10);
  await db.addCheckIn(entry, 20);
  const test = newSoundTest(['fireside', 'silence'], 30, seededRandom(1));
  await db.saveSoundTest(addRating(test, 4, 31));
  await db.saveSettings({ ...DEFAULT_SETTINGS, volume: 0.25 }, 40);
});
afterEach(() => db.delete());

const everything = async () => {
  const backup = await exportBackup(db, 0);
  return { ...backup, exportedAt: 0 };
};
type Raw = Record<string, unknown> & { checkins: object[] };
const file = async (change: (backup: Raw) => unknown = (b) => b) =>
  new Blob([JSON.stringify(change((await exportBackup(db, 50)) as unknown as Raw))]);

/** Enough of the browser's storage: its keys can be listed and removed. */
function storage(...keys: string[]): Storage {
  const values: Record<string, unknown> = Object.fromEntries(keys.map((key) => [key, '1']));
  Object.defineProperty(values, 'removeItem', {
    value: (key: string) => Reflect.deleteProperty(values, key),
  });
  return values as unknown as Storage;
}

describe('backup', () => {
  it('brings everything back identical after deleting it', async () => {
    const before = await everything();
    const saved = await file();
    const local = storage('nook-weekly-asked', 'other');
    await deleteEverything(db, [local]);
    expect(await everything()).toMatchObject({
      sessions: [],
      checkins: [],
      soundTests: [],
      settings: [],
    });
    expect(Object.keys(local)).toEqual(['other']);
    expect(await importBackup(db, saved)).toBe(3);
    expect(await everything()).toEqual(before);
    // A second import merges by id and adds nothing.
    await importBackup(db, saved);
    expect(await everything()).toEqual(before);
    expect((await db.checkInsSince(0))[0]?.note).toBe(script);
  });

  it.each<[string, string, (backup: Raw) => unknown]>([
    ['another program’s file', 'foreign', () => ({ hello: 'world' })],
    ['a list', 'foreign', () => [1, 2]],
    ['a missing table', 'damaged', (b) => ({ ...b, checkins: undefined })],
    ['a wrong type', 'damaged', (b) => ({ ...b, sessions: [{ id: 5 }] })],
    [
      'one bad record among good ones',
      'damaged',
      (b) => ({ ...b, checkins: [...b.checkins, { ...b.checkins[0], anxiety: '7' }] }),
    ],
    [
      'a note that is too long',
      'damaged',
      (b) => ({ ...b, checkins: [{ ...b.checkins[0], note: 'x'.repeat(2001) }] }),
    ],
  ])('refuses %s and changes nothing', async (_, problem, change) => {
    const bad = await file(change);
    await db.addCheckIn(entry, 60);
    const before = await everything();
    await expect(importBackup(db, bad)).rejects.toMatchObject({ problem });
    expect(await everything()).toEqual(before);
  });

  it('keeps sound test ratings made after the backup', async () => {
    const older = await file();
    const test = (await db.currentSoundTest()) as SoundTestRecord;
    await db.saveSoundTest(addRating(test, 5, 60));
    await importBackup(db, older);
    expect((await db.currentSoundTest())?.ratings).toHaveLength(2);
  });

  it('refuses cut-off files and files over 10 MB', async () => {
    const whole = await (await file()).text();
    await expect(importBackup(db, new Blob([whole.slice(0, -20)]))).rejects.toMatchObject({
      problem: 'notJson',
    });
    const large = new Blob([whole, ' '.repeat(MAX_IMPORT_BYTES)]);
    await expect(importBackup(db, large)).rejects.toMatchObject({ problem: 'tooLarge' });
  });

  it('drops prototype pollution keys', async () => {
    const text = await (await file()).text();
    const evil = text.replaceAll(
      '"schemaVersion":',
      '"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"schemaVersion":',
    );
    await db.checkins.clear();
    await importBackup(db, new Blob([evil]));
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    const [row] = await db.checkins.toArray();
    expect(Object.keys(row ?? {})).not.toContain('__proto__');
    expect(Object.keys(row ?? {})).not.toContain('constructor');
    expect((row as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it('keeps spreadsheet formulas in the CSV from running', async () => {
    const [row] = await db.checkInsSince(0);
    if (!row) throw new Error('no row');
    const notes = ['=1+1', '+1', '-1', '@x', '\tx', '\rx', 'say "hi", twice'];
    const csv = checkInsCsv(notes.map((note) => ({ ...row, note })));
    for (const note of notes.slice(0, -1)) expect(csv).toContain(`"'${note}"`);
    expect(csv).toContain('"say ""hi"", twice"');
    expect(csv.startsWith('\uFEFF"time","moment"')).toBe(true);
  });

  it('reminds after 30 days without a backup', () => {
    const day = 86_400_000;
    expect(backupIsDue(null, null, 100 * day)).toBe(false);
    expect(backupIsDue(null, 0, 31 * day)).toBe(true);
    expect(backupIsDue(20 * day, 0, 31 * day)).toBe(false);
    expect(backupIsDue(0, 0, 31 * day)).toBe(true);
  });
});
