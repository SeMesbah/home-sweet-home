import { useMemo } from 'react';
import type { CheckInRecord } from '../../data/db';
import { findPatterns, type FamilyResult } from '../../insights/patterns';
import { patternsText } from '../strings.patterns';
import { Bars } from './charts';

const t = patternsText.patterns;

function Found({ result }: { result: FamilyResult }) {
  // A higher evening makes the morning look lower, so one finding about time says it all.
  const oneIsEnough = result.family === 'dayPart' || result.family === 'weekday';
  const patterns = oneIsEnough ? result.patterns.slice(0, 1) : result.patterns;
  return (
    <section className="patterns-card">
      <h3>{t.families[result.family]}</h3>
      {patterns.map((pattern) => {
        const [inside, outside] = t.bars(pattern);
        return (
          <div className="patterns-finding" key={pattern.key}>
            <p>{t.sentence(pattern)}</p>
            <Bars
              max={10}
              rows={[
                { label: inside, value: pattern.inside, tone: 'main' },
                { label: outside, value: pattern.outside, tone: 'rest' },
              ]}
            />
            <p className="note">{t.rests(pattern)}</p>
          </div>
        );
      })}
    </section>
  );
}

export function PatternList({ checkIns }: { checkIns: CheckInRecord[] }) {
  const results = useMemo(() => findPatterns(checkIns), [checkIns]);
  const found = results.filter((r) => r.status === 'found');
  const rest = results.filter((r) => r.status !== 'found');
  return (
    <>
      <p className="note">
        {t.intro} {found.length > 0 && t.scale}
      </p>
      {found.map((result) => (
        <Found key={result.family} result={result} />
      ))}
      {rest.length > 0 && (
        <dl className="patterns-card patterns-waiting">
          {rest.map((result) => (
            <div key={result.family}>
              <dt>{t.families[result.family]}</dt>
              <dd>
                {result.status === 'needsMore'
                  ? t.needs(result.family, result.missing)
                  : t.nothing(result.family, result.count)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
