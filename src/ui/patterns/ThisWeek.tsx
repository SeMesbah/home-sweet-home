import { useState } from 'react';
import type { CheckInRecord, SessionRecord } from '../../data/db';
import { weekFacts, weekNumber } from '../../insights/weekly';
import { patternsText } from '../strings.patterns';
import { Columns } from './charts';

const ASKED_KEY = 'nook-weekly-asked';
const t = patternsText.week;

function AboutCheckIns(props: { on: boolean; setOn: (on: boolean) => void; week: number }) {
  const [answered, setAnswered] = useState(
    () => localStorage.getItem(ASKED_KEY) === String(props.week),
  );
  const [thanked, setThanked] = useState(false);
  const answer = () => {
    localStorage.setItem(ASKED_KEY, String(props.week));
    setAnswered(true);
  };
  if (props.on && answered && !thanked) return null;
  return (
    <section className="patterns-card">
      <h3>{t.checkTitle}</h3>
      {!props.on ? (
        <>
          <p>{t.off}</p>
          <button onClick={() => props.setOn(true)}>{t.turnOn}</button>
        </>
      ) : answered ? (
        <p role="status">{t.thanks}</p>
      ) : (
        <>
          <p>{t.check}</p>
          <div className="patterns-actions">
            <button
              onClick={() => {
                setThanked(true);
                answer();
              }}
            >
              {t.helps}
            </button>
            <button
              onClick={() => {
                answer();
                props.setOn(false);
              }}
            >
              {t.tooMuch}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function ThisWeek(props: {
  sessions: SessionRecord[];
  checkIns: CheckInRecord[];
  now: number;
  checkInsOn: boolean;
  setCheckIns: (on: boolean) => void;
}) {
  const facts = weekFacts(props.sessions, props.checkIns, props.now);
  const week = weekNumber(props.now);
  return (
    <>
      <section className="patterns-card">
        <ul className="patterns-facts">
          <li>{t.focus(facts.focusMinutes, facts.focusDays)}</li>
          <li>{t.breaks(facts.breaksTaken, facts.breaksOffered)}</li>
          <li>{t.checkIns(facts.checkIns, facts.anxiety)}</li>
        </ul>
        {facts.focusMinutes > 0 && (
          <>
            <h3>{t.chart}</h3>
            <Columns
              label={t.chart}
              columns={facts.days.map((day) => ({
                key: day.date,
                label: t.day(day.date),
                value: day.minutes,
                title: t.dayValue(day.date, day.minutes),
              }))}
            />
          </>
        )}
      </section>
      <section className="patterns-card">
        <h3>{t.questionTitle}</h3>
        <p className="patterns-question">{t.questions[week % t.questions.length]}</p>
        <p className="note">{t.questionNote}</p>
      </section>
      <AboutCheckIns on={props.checkInsOn} setOn={props.setCheckIns} week={week} />
    </>
  );
}
