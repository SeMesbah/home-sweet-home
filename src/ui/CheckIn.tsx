/** The questions of a break: a check-in, or the one tap after a sound test round. */
import type { Nook, NookState } from '../app/nook';
import { NOTE_LIMIT, TOPICS, type Draft } from '../checkins/draft';
import { Scale } from './Scale';
import { text } from './strings';

type Props = { nook: Nook; state: NookState; onSupport: () => void };

function Question({ nook, draft }: { nook: Nook; draft: Draft }) {
  const t = text.checkIn;
  const { answer } = nook.wellbeing;
  if (draft.step === 'note') {
    return (
      <>
        <h3>{t.note}</h3>
        <textarea
          rows={2}
          maxLength={NOTE_LIMIT}
          aria-label={t.note}
          value={draft.note}
          onChange={(e) => nook.wellbeing.typeNote(e.target.value)}
        />
      </>
    );
  }
  if (draft.step === 'extra' && draft.question === 'topic') {
    return (
      <>
        <h3>{t.topic}</h3>
        <div className="topics">
          {TOPICS.map((topic) => (
            <button key={topic} onClick={() => answer(topic)}>
              {t.topics[topic]}
            </button>
          ))}
        </div>
      </>
    );
  }
  const [ask, ends, from, to] =
    draft.step === 'energy'
      ? [t.energy, t.energyEnds, 1, 5]
      : draft.step === 'extra' && draft.question !== 'topic'
        ? [t.questions[draft.question].ask, t.questions[draft.question].ends, 1, 5]
        : [draft.step === 'followUp' ? t.andNow : t.anxiety, t.anxietyEnds, 0, 10];
  return (
    <>
      <h3>{ask}</h3>
      {/* A new key, so that a quick second tap cannot land on the next question's button. */}
      <Scale key={draft.step} label={ask} from={from} to={to} ends={ends} onPick={answer} />
    </>
  );
}

export function CheckIn({ nook, state, draft, onSupport }: Props & { draft: Draft }) {
  const t = text.checkIn;
  return (
    <section className="card" aria-label={t.label} aria-live="polite">
      <Question nook={nook} draft={draft} />
      <div className="card-actions">
        {draft.step === 'note' && (
          <button className="primary" onClick={nook.wellbeing.finishCheckIn}>
            {t.done}
          </button>
        )}
        <button onClick={nook.wellbeing.finishCheckIn}>{t.skip}</button>
        <button className="link" onClick={nook.pauseCheckIns}>
          {t.pause}
        </button>
        {!state.offerSupport && (
          <button className="link" onClick={onSupport}>
            {text.supportShort}
          </button>
        )}
      </div>
    </section>
  );
}

export function FocusRating({ nook }: { nook: Nook }) {
  const t = text.soundTest;
  return (
    <section className="card" aria-label={t.ask}>
      <h3>{t.ask}</h3>
      <Scale
        label={t.ask}
        from={1}
        to={5}
        ends={t.ends}
        onPick={(rating) => void nook.rateFocus(rating)}
      />
      <div className="card-actions">
        <button onClick={() => void nook.rateFocus(null)}>{t.skip}</button>
      </div>
    </section>
  );
}

export function SupportLine({ onSupport }: { onSupport: () => void }) {
  return (
    <p className="support-line">
      {text.support}{' '}
      <button className="link" onClick={onSupport}>
        {text.supportLink}
      </button>
    </p>
  );
}
