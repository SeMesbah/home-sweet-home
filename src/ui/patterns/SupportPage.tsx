import { patternsText } from '../strings.patterns';
import { CRISIS_LINES, EMERGENCY, OTHER_COUNTRIES_URL, type CrisisLine } from './support';

const t = patternsText.support;

const Outside = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer noopener">
    {children}
  </a>
);

const Call = ({ number }: { number: string }) => (
  <a className="patterns-number" href={`tel:${number.replaceAll(' ', '')}`}>
    {number}
  </a>
);

function Line({ line }: { line: CrisisLine }) {
  return (
    <li>
      <span>{line.name}</span>
      <Call number={line.number} />
      <small>
        {line.hours}.{line.languages && ` ${t.languages}: ${line.languages}.`}{' '}
        <Outside href={line.source}>{t.source}</Outside>
      </small>
    </li>
  );
}

export function Support() {
  const countries = [...new Set(CRISIS_LINES.map((line) => line.country))];
  return (
    <>
      <section className="patterns-card">
        <h3>{t.title}</h3>
        <p>{t.intro}</p>
        <p>
          <strong>{t.danger}</strong>
        </p>
        <p>
          {t.emergency} <Call number={EMERGENCY.number} />{' '}
          <small>
            <Outside href={EMERGENCY.source}>{t.source}</Outside>
          </small>
        </p>
        <p>
          {t.other} <Outside href={OTHER_COUNTRIES_URL}>{t.otherName}</Outside>
        </p>
        <p className="note">{t.notHelp}</p>
      </section>
      <section className="patterns-card">
        <h3>{t.lines}</h3>
        <p className="note">{t.checked(EMERGENCY.checked)}</p>
        {countries.map((country) => (
          <section key={country}>
            <h4>{country}</h4>
            <ul className="patterns-lines">
              {CRISIS_LINES.filter((line) => line.country === country).map((line) => (
                <Line key={line.number} line={line} />
              ))}
            </ul>
          </section>
        ))}
      </section>
    </>
  );
}
