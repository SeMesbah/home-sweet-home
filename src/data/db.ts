import { Dexie, type EntityTable, type Transaction } from 'dexie';
import { z } from 'zod';
import { newId } from '../core/id';
import {
  FIRES,
  FOCUS_PRESET_IDS,
  FOCUS_PRESETS,
  mixOf,
  RAINS,
  REST_PRESET_IDS,
  REST_PRESETS,
  SONGS,
  SOUND_VERSION,
  type Mix,
  type MixChoice,
} from '../audio/mix';

// Stops Zod from generating code at runtime, which the security policy forbids.
z.config({ jitless: true });

const base = { createdAt: z.number().int().nonnegative(), schemaVersion: z.literal(1) };
const minutes = (max: number) => z.number().int().min(1).max(max);
const level = z.number().min(0).max(1);
const mix = <P extends string>(presets: readonly [P, ...P[]]) =>
  z.object({
    preset: z.enum([...presets, 'custom'] as const),
    noise: z.enum(['white', 'pink', 'brown']),
    // New with the three rains. Settings from before get the rain on the roof.
    rainKind: z.enum(RAINS).catch('rainRoof'),
    // New with the beats. Settings from before, or from a later build, get today's small hearth.
    fireKind: z.enum(FIRES).catch('fire'),
    songKind: z.enum(SONGS).catch('steadyCalm'),
    levels: z.object({
      noise: level,
      rain: level,
      // New sounds are off in settings from before.
      snow: level.catch(0),
      fire: level,
      stream: level,
      birds: level,
      music: level,
      beats: level.catch(0),
      jazz: level.catch(0),
      songs: level.catch(0),
    }),
    pulse: z.boolean(),
  });
const phase = z.enum(['focus', 'break', 'longBreak']);

/** What can be chosen for the sky around the house. The first of each leaves it to the app. */
export const TIME_SETTINGS = ['clock', 'day', 'sunset', 'night'] as const;
export const WEATHER_SETTINGS = ['changing', 'clear', 'rain', 'snow'] as const;

export const sessionRecord = z.object({
  ...base,
  id: z.uuid(),
  type: phase,
  round: z.number().int().positive(),
  startedAt: z.number().int(),
  endedAt: z.number().int(),
  plannedMs: z.number().nonnegative(),
  actualMs: z.number().nonnegative(),
  outcome: z.enum(['completed', 'skipped', 'postponed', 'stopped', 'interrupted']),
});
export type SessionRecord = z.infer<typeof sessionRecord>;

export const settingsRecord = z.object({
  ...base,
  schemaVersion: z.literal(3),
  id: z.literal('app'),
  rhythm: z.enum(['classic', 'deep', 'custom']),
  custom: z.object({ focus: minutes(180), rest: minutes(60), longRest: minutes(60) }),
  focusMix: mix(FOCUS_PRESET_IDS),
  breakMix: mix(REST_PRESET_IDS),
  volume: z.number().min(0).max(1),
  floatOnStart: z.boolean(),
  motion: z.enum(['system', 'on', 'still']),
  checkIns: z.boolean(),
  timeOfDay: z.enum(TIME_SETTINGS),
  weather: z.enum(WEATHER_SETTINGS),
  lastExportAt: z.number().int().nonnegative().nullable(),
});
export type SettingsRecord = z.infer<typeof settingsRecord>;
export type Settings = Omit<SettingsRecord, 'id' | 'createdAt' | 'schemaVersion'>;

export const DEFAULT_SETTINGS: Settings = {
  rhythm: 'classic',
  custom: { focus: 40, rest: 8, longRest: 20 },
  focusMix: { preset: 'rainyLibrary', ...FOCUS_PRESETS.rainyLibrary },
  breakMix: { preset: 'birdsStream', ...REST_PRESETS.birdsStream },
  volume: 0.5,
  floatOnStart: true,
  motion: 'system',
  checkIns: true,
  timeOfDay: 'clock',
  weather: 'changing',
  lastExportAt: null,
};

/** A preset is stored by name: its sound comes from today's table, only the pulse is the user's. */
function presetNow<P extends string>(choice: MixChoice<P>, presets: Record<P, Mix>): MixChoice<P> {
  const { preset, pulse } = choice;
  return preset === 'custom' ? choice : { preset, ...presets[preset], pulse };
}

/**
 * Each field is read on its own, so that one value from an older or newer build costs only that
 * setting and not all of them.
 */
export function readSettings(record: unknown): Settings {
  const stored = z.looseObject({}).safeParse(record).data ?? {};
  const read = <K extends keyof Settings>(key: K): Settings[K] => {
    const result = settingsRecord.shape[key].safeParse(stored[key]);
    return result.success ? (result.data as Settings[K]) : DEFAULT_SETTINGS[key];
  };
  const keys = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];
  const settings = Object.fromEntries(keys.map((key) => [key, read(key)])) as unknown as Settings;
  return {
    ...settings,
    focusMix: presetNow(settings.focusMix, FOCUS_PRESETS),
    breakMix: presetNow(settings.breakMix, REST_PRESETS),
  };
}

/**
 * A settings record as found in the database or a backup. Its frame has to be whole, its values do
 * not. A higher version is accepted for the step back from a newer build.
 */
export const storedSettings = z
  .looseObject({
    id: z.literal('app'),
    createdAt: base.createdAt,
    schemaVersion: z.number().int().min(3),
  })
  .transform((record): SettingsRecord => ({
    ...readSettings(record),
    id: record.id,
    createdAt: record.createdAt,
    schemaVersion: 3,
  }));

const scale = (min: number, max: number) => z.number().int().min(min).max(max);
const rating = scale(1, 5);

export const checkInRecord = z.object({
  ...base,
  id: z.uuid(),
  moment: z.enum(['breakStart', 'breakEnd', 'anxious', 'afterBreathing']),
  /** The earlier check-in that this one follows up. */
  pairId: z.uuid().nullable(),
  anxiety: scale(0, 10),
  energy: rating.nullable(),
  extra: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.enum(['focus', 'tension', 'sleep', 'caffeine']), value: rating }),
      z.object({
        kind: z.literal('topic'),
        value: z.enum(['work', 'people', 'health', 'money', 'nothing']),
      }),
    ])
    .nullable(),
  note: z.string().max(2000),
});
export type CheckInRecord = z.infer<typeof checkInRecord>;
export type NewCheckIn = Omit<CheckInRecord, 'id' | 'createdAt' | 'schemaVersion'>;

const option = z.union([z.literal(0), z.literal(1)]);
const focusPreset = z.enum(FOCUS_PRESET_IDS);

export const soundTestRecord = z.object({
  ...base,
  id: z.uuid(),
  options: z.tuple([focusPreset, focusPreset]),
  order: z.array(option).length(16),
  ratings: z.array(z.object({ at: z.number().int().nonnegative(), option, rating })).max(16),
  finishedAt: z.number().int().nonnegative().nullable(),
  /** Which version of the sounds is rated. Missing in tests that began with the first one. */
  soundVersion: z.number().int().positive().optional(),
});
export type SoundTestRecord = z.infer<typeof soundTestRecord>;

/** The first version offered only one noise, or silence, for each mode. */
const oldSettings = z.looseObject({
  schemaVersion: z.literal(1),
  focusSound: z.enum(['silence', 'white', 'pink', 'brown']),
  breakSound: z.enum(['silence', 'white', 'pink', 'brown']),
});

type OldSound = z.infer<typeof oldSettings>['focusSound'];

function oldFocusMix(sound: OldSound): MixChoice {
  if (sound === 'silence') return { preset: 'silence', ...FOCUS_PRESETS.silence };
  if (sound === 'brown') return { preset: 'quietHum', ...FOCUS_PRESETS.quietHum };
  return { preset: 'custom', ...mixOf({ noise: 1 }, { noise: sound }) };
}

function oldBreakMix(sound: OldSound): MixChoice {
  if (sound === 'silence') return { preset: 'silence', ...REST_PRESETS.silence };
  return { preset: 'custom', ...mixOf({ noise: 1 }, { noise: sound }) };
}

/** Returns undefined for a record it does not recognise, which is then left as it is. */
function upgradeToV2(record: unknown) {
  const { data } = oldSettings.safeParse(record);
  if (!data) return undefined;
  const { focusSound, breakSound, ...kept } = data;
  return {
    ...kept,
    schemaVersion: 2,
    focusMix: oldFocusMix(focusSound),
    breakMix: oldBreakMix(breakSound),
  };
}

const settingsV2 = z.looseObject({ schemaVersion: z.literal(2) });

function upgradeToV3(record: unknown) {
  const { data } = settingsV2.safeParse(record);
  if (!data) return undefined;
  const { motion, checkIns, lastExportAt } = DEFAULT_SETTINGS;
  return { ...data, schemaVersion: 3, motion, checkIns, lastExportAt };
}

function upgradeSettingsTable(upgrade: (record: unknown) => object | undefined) {
  return (tx: Transaction) =>
    tx
      .table('settings')
      .toCollection()
      .modify((record: unknown, ref) => {
        const upgraded = upgrade(record);
        if (upgraded) ref.value = upgraded;
      });
}

/** Records that no longer match the expected shape are left out, not repaired. */
function valid<T>(schema: z.ZodType<T>, rows: unknown[]): T[] {
  return rows.flatMap((row) => schema.safeParse(row).data ?? []);
}

const savedTimer = z.object({
  timer: z.object({
    phase,
    round: z.number().int().positive(),
    phaseEndsAt: z.number(),
    pausedRemainingMs: z.number().nullable(),
    extensionsUsed: z.number().int().nonnegative(),
  }),
  open: z.object({
    startedAt: z.number(),
    plannedMs: z.number(),
    pausedAt: z.number().nullable(),
    pausedMs: z.number(),
  }),
});

export type SavedTimer = z.infer<typeof savedTimer>;

export class NookDatabase extends Dexie {
  sessions!: EntityTable<SessionRecord, 'id'>;
  settings!: EntityTable<SettingsRecord, 'id'>;
  checkins!: EntityTable<CheckInRecord, 'id'>;

  // The names inside the browser and in backups stay `nook`, the app's first name: new ones would lose entries.
  constructor(name = 'nook') {
    super(name);
    this.version(1).stores({ sessions: 'id, createdAt, type', settings: 'id' });
    this.version(2).upgrade(upgradeSettingsTable(upgradeToV2));
    this.version(3)
      .stores({ checkins: 'id, createdAt, moment', soundTests: 'id, createdAt' })
      .upgrade(upgradeSettingsTable(upgradeToV3));
  }

  async addSession(
    record: Omit<SessionRecord, 'id' | 'createdAt' | 'schemaVersion'>,
    now: number,
  ): Promise<void> {
    await this.sessions.add({
      ...record,
      id: newId(),
      createdAt: now,
      schemaVersion: 1,
    });
  }

  async sessionsSince(time: number): Promise<SessionRecord[]> {
    const rows = await this.sessions.where('createdAt').aboveOrEqual(time).sortBy('createdAt');
    return valid(sessionRecord, rows);
  }

  async addCheckIn(entry: NewCheckIn, now: number): Promise<CheckInRecord> {
    const record = checkInRecord.parse({
      ...entry,
      id: newId(),
      createdAt: now,
      schemaVersion: 1,
    });
    await this.checkins.add(record);
    return record;
  }

  async checkInsSince(time: number): Promise<CheckInRecord[]> {
    const rows = await this.checkins.where('createdAt').aboveOrEqual(time).sortBy('createdAt');
    return valid(checkInRecord, rows);
  }

  /** The table is reached by name because `soundTests` is the method that reads it. */
  async saveSoundTest(test: SoundTestRecord): Promise<void> {
    await this.table('soundTests').put(soundTestRecord.parse(test));
  }

  async soundTests(): Promise<SoundTestRecord[]> {
    const rows: unknown[] = await this.table('soundTests').orderBy('createdAt').toArray();
    return valid(soundTestRecord, rows);
  }

  /** The newest test that is still running. */
  async currentSoundTest(): Promise<SoundTestRecord | undefined> {
    return (await this.soundTests()).findLast(
      (test) => test.finishedAt === null && test.soundVersion === SOUND_VERSION,
    );
  }

  /**
   * Ends every running test that began with other sounds, because one test must not mix ratings of
   * two different sounds. All ratings are kept. Returns whether there was one.
   */
  async endOutdatedSoundTests(now: number): Promise<boolean> {
    const outdated = (await this.soundTests()).filter(
      (test) => test.finishedAt === null && test.soundVersion !== SOUND_VERSION,
    );
    for (const test of outdated) await this.saveSoundTest({ ...test, finishedAt: now });
    return outdated.length > 0;
  }

  async loadSettings(): Promise<Settings> {
    return readSettings(await this.settings.get('app'));
  }

  /** Written over the stored record, so that fields added by a newer build are not deleted. */
  async saveSettings(settings: Settings, now: number): Promise<void> {
    const record = settingsRecord.parse({
      ...settings,
      id: 'app',
      createdAt: now,
      schemaVersion: 3,
    });
    await this.transaction('rw', this.settings, async () => {
      await this.settings.put({ ...(await this.settings.get('app')), ...record });
    });
  }
}

const RUNNING_KEY = 'nook-running';

/** The running session lives in this tab only: it survives a reload and ends when the tab closes. */
export const runningSession = {
  load(): SavedTimer | undefined {
    try {
      return savedTimer.safeParse(JSON.parse(sessionStorage.getItem(RUNNING_KEY) ?? 'null')).data;
    } catch {
      return undefined;
    }
  },
  save(value: { timer: { phase: string } }): void {
    if (value.timer.phase === 'idle') sessionStorage.removeItem(RUNNING_KEY);
    else sessionStorage.setItem(RUNNING_KEY, JSON.stringify(value));
  },
};

const OPEN_CHECK_IN_KEY = 'nook-checkin';

const openCheckInState = z.object({
  /** The break it was asked in. It is restored into that break only. */
  round: z.number().int().positive(),
  breakStartedAt: z.number(),
  draft: z.object({
    step: z.enum(['anxiety', 'energy', 'extra', 'note', 'followUp']),
    question: z.enum(['focus', 'tension', 'sleep', 'caffeine', 'topic']),
    anxiety: checkInRecord.shape.anxiety.nullable(),
    energy: checkInRecord.shape.energy,
    extra: checkInRecord.shape.extra,
    note: checkInRecord.shape.note,
    pairId: checkInRecord.shape.pairId,
  }),
});
export type OpenCheckIn = z.infer<typeof openCheckInState>;

/** A check-in that is still being answered. Like the running session, it stays in this tab only. */
export const openCheckIn = {
  load(): OpenCheckIn | undefined {
    try {
      const kept: unknown = JSON.parse(sessionStorage.getItem(OPEN_CHECK_IN_KEY) ?? 'null');
      return openCheckInState.safeParse(kept).data;
    } catch {
      return undefined;
    }
  },
  save(value: OpenCheckIn | null): void {
    if (value) sessionStorage.setItem(OPEN_CHECK_IN_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(OPEN_CHECK_IN_KEY);
  },
};

export interface DaySummary {
  focusRounds: number;
  focusMinutes: number;
  breaksTaken: number;
  breaksOffered: number;
}

/** A postponed break is not counted as missed, because it comes back a few minutes later. */
export function summarize(records: SessionRecord[]): DaySummary {
  const focus = records.filter((r) => r.type === 'focus');
  const breaks = records.filter(
    (r) => r.type !== 'focus' && (r.outcome === 'completed' || r.outcome === 'skipped'),
  );
  return {
    focusRounds: focus.filter((r) => r.outcome === 'completed').length,
    focusMinutes: Math.round(focus.reduce((sum, r) => sum + r.actualMs, 0) / 60_000),
    breaksTaken: breaks.filter((r) => r.outcome === 'completed').length,
    breaksOffered: breaks.length,
  };
}
