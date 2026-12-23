import { z } from 'zod';
import {
  checkInRecord,
  sessionRecord,
  soundTestRecord,
  storedSettings,
  type CheckInRecord,
  type NookDatabase,
} from './db';

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const STORAGE_PREFIX = 'nook';
const REMIND_AFTER_MS = 30 * 86_400_000;

const schemas = {
  sessions: sessionRecord,
  checkins: checkInRecord,
  soundTests: soundTestRecord,
  settings: storedSettings,
};
const TABLES = Object.keys(schemas) as (keyof typeof schemas)[];

const backupFile = z.object({
  app: z.literal('nook'),
  format: z.literal(1),
  exportedAt: z.number().int().nonnegative(),
  sessions: z.array(sessionRecord),
  checkins: z.array(checkInRecord),
  soundTests: z.array(soundTestRecord),
  settings: z.array(storedSettings),
});
export type Backup = z.infer<typeof backupFile>;

export type ImportProblem = 'tooLarge' | 'notJson' | 'foreign' | 'damaged';

export class ImportError extends Error {
  constructor(readonly problem: ImportProblem) {
    super(problem);
  }
}

/** Only records the app can read go into the file, so that it can always be imported again. */
export async function exportBackup(db: NookDatabase, now: number): Promise<Backup> {
  const read = async <T>(name: keyof typeof schemas, schema: z.ZodType<T>) => {
    const rows: unknown[] = await db.table(name).toArray();
    return rows.flatMap((row) => schema.safeParse(row).data ?? []);
  };
  return db.transaction('r', TABLES, async () => ({
    app: 'nook' as const,
    format: 1 as const,
    exportedAt: now,
    sessions: await read('sessions', sessionRecord),
    checkins: await read('checkins', checkInRecord),
    soundTests: await read('soundTests', soundTestRecord),
    settings: await read('settings', storedSettings),
  }));
}

function parseBackup(json: string): Backup {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new ImportError('notJson');
  }
  if (!z.object({ app: z.literal('nook') }).safeParse(value).success)
    throw new ImportError('foreign');
  const { data } = backupFile.safeParse(value);
  if (!data) throw new ImportError('damaged');
  return data;
}

/**
 * Checks the whole file before writing anything, then merges it by id in one transaction. Fields the
 * app does not know are dropped by the schemas, and an unknown setting gets its default.
 */
export async function importBackup(db: NookDatabase, file: Blob): Promise<number> {
  if (file.size > MAX_IMPORT_BYTES) throw new ImportError('tooLarge');
  const backup = parseBackup(await file.text());
  await db.transaction('rw', TABLES, async () => {
    // A sound test grows over time. An older copy of it must not undo the ratings made since.
    const rated = new Map((await db.soundTests()).map((t) => [t.id, t.ratings.length]));
    const soundTests = backup.soundTests.filter((t) => t.ratings.length >= (rated.get(t.id) ?? 0));
    const incoming = { ...backup, soundTests };
    for (const name of TABLES) await db.table(name).bulkPut(incoming[name]);
  });
  return backup.sessions.length + backup.checkins.length + backup.soundTests.length;
}

export async function deleteEverything(db: NookDatabase, storages: Storage[]): Promise<void> {
  await db.transaction('rw', TABLES, async () => {
    for (const name of TABLES) await db.table(name).clear();
  });
  for (const storage of storages)
    for (const key of Object.keys(storage))
      if (key.startsWith(STORAGE_PREFIX)) storage.removeItem(key);
}

/** Spreadsheets run cells that start like a formula, so those get a leading apostrophe. */
function cell(value: string | number | null): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function localTime(time: number): string {
  const date = new Date(time);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ` +
    `${two(date.getHours())}:${two(date.getMinutes())}`
  );
}

export function checkInsCsv(checkIns: CheckInRecord[]): string {
  const header = [
    'time',
    'moment',
    'anxiety',
    'energy',
    'question',
    'answer',
    'note',
    'id',
    'pairId',
  ];
  const rows = checkIns.map((c) => [
    localTime(c.createdAt),
    c.moment,
    c.anxiety,
    c.energy,
    c.extra?.kind ?? null,
    c.extra?.value ?? null,
    c.note,
    c.id,
    c.pairId,
  ]);
  // The byte order mark makes Excel read the file as UTF-8.
  return '\uFEFF' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function backupIsDue(
  lastExportAt: number | null,
  oldestRecordAt: number | null,
  now: number,
): boolean {
  const since = lastExportAt ?? oldestRecordAt;
  return since !== null && now - since > REMIND_AFTER_MS;
}
