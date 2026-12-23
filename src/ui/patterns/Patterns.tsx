import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Nook } from '../../app/nook';
import type { CheckInRecord, SessionRecord, SoundTestRecord } from '../../data/db';
import { patternsText } from '../strings.patterns';
import { PatternList } from './PatternList';
import { SoundTest } from './SoundTest';
import { Support } from './SupportPage';
import { ThisWeek } from './ThisWeek';
import { YourData } from './YourData';
import './patterns.css';

const SECTIONS = ['week', 'patterns', 'soundTest', 'data', 'support'] as const;
type Section = (typeof SECTIONS)[number];

interface Data {
  sessions: SessionRecord[];
  checkIns: CheckInRecord[];
  tests: SoundTestRecord[];
  now: number;
}

export function Patterns(props: { nook: Nook; onClose: () => void; section?: 'support' }) {
  const { nook } = props;
  const { settings } = useSyncExternalStore(nook.subscribe, nook.getState);
  const [section, setSection] = useState<Section>(props.section ?? 'week');
  const [data, setData] = useState<Data>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([nook.db.sessionsSince(0), nook.db.checkInsSince(0), nook.db.soundTests()])
        .then(([sessions, checkIns, tests]) =>
          setData({ sessions, checkIns, tests, now: Date.now() }),
        )
        .catch(() => setFailed(true)),
    [nook],
  );
  useEffect(() => void load(), [load]);

  const oldest = Math.min(
    ...[data?.sessions, data?.checkIns, data?.tests].flatMap((rows) => rows?.[0]?.createdAt ?? []),
  );

  return (
    <section className="lookback">
      <header>
        <h2>{patternsText.title}</h2>
        <button onClick={props.onClose}>{patternsText.close}</button>
      </header>
      <nav aria-label={patternsText.nav}>
        {SECTIONS.map((id) => (
          <button
            key={id}
            aria-current={section === id ? 'page' : undefined}
            onClick={() => setSection(id)}
          >
            {patternsText.sections[id]}
          </button>
        ))}
      </nav>
      {failed && <p className="notice">{patternsText.failed}</p>}
      {/* The crisis lines never wait for the database. */}
      {section === 'support' ? (
        <Support />
      ) : !data ? (
        !failed && <p>{patternsText.loading}</p>
      ) : section === 'week' ? (
        <ThisWeek
          sessions={data.sessions}
          checkIns={data.checkIns}
          now={data.now}
          checkInsOn={settings.checkIns}
          setCheckIns={(checkIns) => nook.change({ checkIns })}
        />
      ) : section === 'patterns' ? (
        <PatternList checkIns={data.checkIns} />
      ) : section === 'soundTest' ? (
        <SoundTest
          db={nook.db}
          tests={data.tests}
          onChange={() => nook.dataReplaced().then(load)}
          onFail={() => setFailed(true)}
        />
      ) : (
        <YourData
          nook={nook}
          lastExportAt={settings.lastExportAt}
          oldestRecordAt={Number.isFinite(oldest) ? oldest : null}
          now={data.now}
          onChange={load}
        />
      )}
    </section>
  );
}

export default Patterns;
