import { useState } from 'react';
import { FOCUS_PRESET_IDS, type FocusPreset } from '../../audio/mix';
import type { NookDatabase, SoundTestRecord } from '../../data/db';
import {
  newSoundTest,
  soundTestResult,
  stopSoundTest,
  TOTAL_ROUNDS,
} from '../../insights/soundTest';
import { text } from '../strings';
import { patternsText } from '../strings.patterns';
import { Bars } from './charts';

const t = patternsText.soundTest;
const LETTERS = ['A', 'B'] as const;

/** Every rating as a column, lettered so that the two sounds never differ by colour alone. */
function Ratings({ test }: { test: SoundTestRecord }) {
  const names = test.options.map((id) => text.presets[id]);
  return (
    <>
      <h4>{t.ratingsTitle}</h4>
      <p className="patterns-legend">
        {names.map((name, i) => (
          <span key={i}>
            <b data-option={i}>{LETTERS[i]}</b> {name}
          </span>
        ))}
      </p>
      {test.ratings.length === 0 && <p className="note">{t.noRatings}</p>}
      <ol className="patterns-ratings">
        {Array.from({ length: TOTAL_ROUNDS }, (_, i) => {
          const r = test.ratings[i];
          const label = r && t.rating(i + 1, names[r.option] ?? '', r.rating);
          return (
            <li key={i} title={label} aria-label={label} aria-hidden={r ? undefined : true}>
              <span className="patterns-stack" aria-hidden="true">
                {r && (
                  <span data-option={r.option} style={{ height: `${r.rating * 20}%` }}>
                    {r.rating}
                  </span>
                )}
              </span>
              <span aria-hidden="true">{r ? LETTERS[r.option] : '·'}</span>
              <small aria-hidden="true">{i + 1}</small>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Result({ test }: { test: SoundTestRecord }) {
  const { means, gap, interval, verdict } = soundTestResult(test);
  const [a, b] = test.options.map((id) => text.presets[id]) as [string, string];
  const stoppedEarly = test.ratings.length < TOTAL_ROUNDS;
  return (
    <>
      <p className="patterns-verdict">
        {stoppedEarly
          ? t.stopped(test.ratings.length)
          : verdict === 'first' || verdict === 'second'
            ? t.verdict.winner(verdict === 'first' ? a : b)
            : t.verdict[verdict === 'tooEarly' ? 'tooEarly' : 'noClearDifference']}
      </p>
      {means[0] !== null && means[1] !== null && (
        <>
          <h4>{t.averages}</h4>
          <Bars
            max={5}
            rows={[
              { label: `A · ${a}`, value: means[0], tone: 'a' },
              { label: `B · ${b}`, value: means[1], tone: 'b' },
            ]}
          />
        </>
      )}
      {!stoppedEarly && gap !== null && interval && (
        <p className="note">
          {t.gap(gap)} {t.interval(interval[0], interval[1], a, b)}
        </p>
      )}
      <Ratings test={test} />
    </>
  );
}

function Setup(props: { onStart: (options: [FocusPreset, FocusPreset]) => void }) {
  const [first, setFirst] = useState<FocusPreset>('rainyLibrary');
  const [second, setSecond] = useState<FocusPreset>('silence');
  const pick = (label: string, value: FocusPreset, set: (id: FocusPreset) => void) => (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value as FocusPreset)}>
        {FOCUS_PRESET_IDS.map((id) => (
          <option key={id} value={id}>
            {text.presets[id]}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="patterns-setup">
      {pick(t.first, first, setFirst)}
      {pick(t.second, second, setSecond)}
      {first === second && <p className="note">{t.same}</p>}
      <button disabled={first === second} onClick={() => props.onStart([first, second])}>
        {t.start}
      </button>
    </div>
  );
}

export function SoundTest(props: {
  db: NookDatabase;
  /** Oldest first. */
  tests: SoundTestRecord[];
  onChange: () => Promise<void>;
  onFail: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const latest = props.tests.at(-1);
  const save = (test: SoundTestRecord) => {
    setAsking(false);
    setSettingUp(false);
    props.db.saveSoundTest(test).then(props.onChange).catch(props.onFail);
  };
  const running = latest && latest.finishedAt === null ? latest : undefined;
  return (
    <section className="patterns-card">
      <p>{t.intro}</p>
      <p className="note">{t.expect}</p>
      {running ? (
        <>
          <p className="patterns-verdict">{t.running(running.ratings.length, TOTAL_ROUNDS)}</p>
          <progress max={TOTAL_ROUNDS} value={running.ratings.length} />
          <p className="note">{t.waiting}</p>
          <Ratings test={running} />
          {asking ? (
            <div className="patterns-actions">
              <p>{t.stopAsk}</p>
              <button onClick={() => save(stopSoundTest(running, Date.now()))}>{t.stopYes}</button>
              <button onClick={() => setAsking(false)}>{t.stopNo}</button>
            </div>
          ) : (
            <button onClick={() => setAsking(true)}>{t.stop}</button>
          )}
        </>
      ) : (
        <>
          {latest && !settingUp && (
            <>
              <Result test={latest} />
              <button onClick={() => setSettingUp(true)}>{t.again}</button>
            </>
          )}
          {(!latest || settingUp) && (
            <Setup onStart={(options) => save(newSoundTest(options, Date.now(), Math.random))} />
          )}
        </>
      )}
    </section>
  );
}
