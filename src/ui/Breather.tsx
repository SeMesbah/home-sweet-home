/** Guided breathing and what follows it: a quick log, then back to work. */
import { useEffect, useState } from 'react';
import type { Nook, NookState } from '../app/nook';
import type { Breather as Flow } from '../app/wellbeing';
import { breathAt, BREATHING_MINUTES, type Breath } from '../checkins/breathing';
import { NOTE_LIMIT } from '../checkins/draft';
import { Scale } from './Scale';
import { clock } from './clock';
import { text } from './strings';

const PICTURE_MS = 100;
type Breathing = Extract<Flow, { step: 'breathing' }>;

/** Follows the clock of the window it is shown in, so it keeps pace in the floating window. */
function useBreath(flow: Breathing, host: Window): Breath {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = host.setInterval(() => setNow(Date.now()), PICTURE_MS);
    return () => host.clearInterval(timer);
  }, [host]);
  return breathAt(Math.max(0, now - flow.startedAt), flow.minutes);
}

function Guide(props: { nook: Nook; flow: Breathing; host: Window; calm: boolean }) {
  const { nook, flow, calm } = props;
  const t = text.breathe;
  const breath = useBreath(flow, props.host);
  const size = 0.3 + 0.7 * (calm ? breath.target : breath.level);
  return (
    <>
      <div className="guide">
        <div className="bellows" aria-hidden="true">
          <span style={{ transform: `scale(${size.toFixed(3)})` }} />
        </div>
        <div>
          <p className="cue" role="status">
            {t.cues[breath.stage]}
          </p>
          <p className="note">{t.left(clock(breath.secondsLeft))}</p>
        </div>
      </div>
      <div className="minutes" role="group" aria-label={t.length}>
        {BREATHING_MINUTES.map((minutes) => (
          <button
            key={minutes}
            aria-pressed={flow.minutes === minutes}
            onClick={() => nook.wellbeing.breathingMinutes(minutes)}
          >
            {t.minutes(minutes)}
          </button>
        ))}
      </div>
      <p className="note">{t.dizzy}</p>
    </>
  );
}

function Step({ nook, flow }: { nook: Nook; flow: Exclude<Flow, Breathing> }) {
  const t = text.log;
  const w = nook.wellbeing;
  const ends = text.checkIn.anxietyEnds;
  if (flow.step === 'log') {
    return (
      <>
        <h3>{t.title}</h3>
        <Scale
          label={t.title}
          from={0}
          to={10}
          ends={ends}
          value={flow.anxiety}
          onPick={w.pickAnxiety}
        />
        <textarea
          rows={2}
          maxLength={NOTE_LIMIT}
          aria-label={t.note}
          placeholder={t.note}
          value={flow.note}
          onChange={(e) => w.typeNote(e.target.value)}
        />
      </>
    );
  }
  if (flow.step === 'rerate') {
    return (
      <>
        <h3>{t.rerateTitle}</h3>
        <Scale label={t.rerateTitle} from={0} to={10} ends={ends} onPick={w.rerate} />
      </>
    );
  }
  return (
    <>
      <h3>{flow.logId ? t.saved : t.noted}</h3>
      {flow.note && <p className="quote">{flow.note}</p>}
    </>
  );
}

export function Breather(props: {
  nook: Nook;
  state: NookState;
  flow: Flow;
  host: Window;
  calm: boolean;
  onSupport: () => void;
}) {
  const { nook, state, flow } = props;
  const w = nook.wellbeing;
  const { timer } = state.view;
  const paused = timer.phase !== 'idle' && timer.pausedRemainingMs !== null;
  return (
    <section className="card breather" aria-label={text.breathe.title}>
      {flow.step === 'breathing' ? (
        // Keyed by its start, so that a new length begins from the first breath.
        <Guide key={flow.startedAt} {...props} flow={flow} />
      ) : (
        <Step nook={nook} flow={flow} />
      )}
      <div className="card-actions">
        {flow.step === 'breathing' && flow.from === 'anxious' && (
          <button onClick={w.finishBreathing}>{text.breathe.finish}</button>
        )}
        {flow.step === 'log' && (
          <>
            <button className="primary" disabled={flow.anxiety === null} onClick={w.saveLog}>
              {text.log.save}
            </button>
            <button onClick={w.skipLog}>{text.log.skip}</button>
          </>
        )}
        {flow.step === 'offer' && (
          <>
            {paused && (
              <button
                className="primary"
                onClick={() => {
                  w.leaveBreather();
                  nook.resume();
                }}
              >
                {text.log.resume}
              </button>
            )}
            <button onClick={w.breatheAgain}>{text.log.again}</button>
            {flow.logId && <button onClick={w.rateAgain}>{text.log.rerate}</button>}
          </>
        )}
        {/* MENU is away meanwhile, and whoever breathes because of fear should not have to look for it. */}
        <button onClick={props.onSupport}>{text.supportShort}</button>
        <button onClick={w.leaveBreather}>{text.breathe.close}</button>
      </div>
    </section>
  );
}
