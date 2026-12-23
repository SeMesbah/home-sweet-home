/** The clock at the foot of the house, with the few buttons a round needs beside it. */
import type { ReactNode } from 'react';
import { timerConfig, type Nook, type NookState } from '../../app/nook';
import type { SessionView } from '../../app/session';
import { clock } from '../clock';
import { text } from '../strings';

/** During focus, "5 more minutes" only appears near the end. */
const EXTENSION_OFFER_SECONDS = 5 * 60;

export function offersExtension({ timer, remainingSeconds, canExtend }: SessionView): boolean {
  if (timer.phase === 'idle' || !canExtend) return false;
  return timer.phase !== 'focus' || remainingSeconds <= EXTENSION_OFFER_SECONDS;
}

/** How much of the phase is over, from 0 to 100. */
function progress({ view: { timer, remainingSeconds }, settings }: NookState): number {
  if (timer.phase === 'idle') return 0;
  const config = timerConfig(settings);
  const whole = {
    focus: config.focusMs,
    break: config.breakMs,
    longBreak: config.longBreakMs,
  }[timer.phase];
  return Math.round(100 * Math.min(1, Math.max(0, 1 - (remainingSeconds * 1000) / whole)));
}

function rhythm({ settings }: NookState): string {
  if (settings.rhythm !== 'custom') return text.rhythms[settings.rhythm];
  return text.customRhythm(settings.custom.focus, settings.custom.rest);
}

interface TimerBarProps {
  nook: Nook;
  state: NookState;
  /** The two-line box, for views with enough earth under the house. */
  tall: boolean;
  /** The buttons on the left, which are for how you feel and not for the timer. */
  calmButtons: ReactNode;
}

export function TimerBar({ nook, state, tall, calmButtons }: TimerBarProps) {
  const { timer, remainingSeconds } = state.view;
  // Breathing has its own buttons, so only the clock stays.
  const breathing = state.breather !== null;
  const paused = timer.phase !== 'idle' && timer.pausedRemainingMs !== null;
  return (
    <div className={tall ? 'timerbar tall' : 'timerbar'}>
      <div className="side left">{!breathing && calmButtons}</div>
      {timer.phase === 'idle' ? (
        !breathing && (
          <div className="bar idle">
            <button className="primary" onClick={nook.start}>
              {text.start}
            </button>
            <p className="rhythm">{rhythm(state)}</p>
          </div>
        )
      ) : (
        <section className="bar running">
          <h2 aria-live="polite">{paused ? text.paused : text.phase[timer.phase]}</h2>
          <p className="clock" role="timer">
            {clock(remainingSeconds)}
          </p>
          <p className="round">{text.round(timer.round, 4)}</p>
          <svg className="progress" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden>
            <rect width={progress(state)} height="1" />
          </svg>
        </section>
      )}
      <div className="side right">
        {!breathing && timer.phase !== 'idle' && (
          <>
            <button onClick={paused ? nook.resume : nook.pause}>
              {paused ? text.resume : text.pause}
            </button>
            <button onClick={nook.skip}>
              {timer.phase === 'focus' ? text.skipFocus : text.skipBreak}
            </button>
            {offersExtension(state.view) && <button onClick={nook.extend}>{text.extend}</button>}
          </>
        )}
      </div>
    </div>
  );
}
