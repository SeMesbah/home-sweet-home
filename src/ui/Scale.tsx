import type { KeyboardEvent } from 'react';

const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

/** The arrow keys only move between the answers. Enter, Space or a click answers. */
function move(e: KeyboardEvent<HTMLElement>) {
  const step = STEPS[e.key];
  if (!step) return;
  const answers = [...e.currentTarget.querySelectorAll('button')];
  const at = answers.findIndex((answer) => answer === e.target);
  if (at < 0) return;
  e.preventDefault();
  answers[(at + step + answers.length) % answers.length]?.focus();
}

/** A row of numbers that answers with one tap, with words at both ends. */
export function Scale(props: {
  from: number;
  to: number;
  ends: readonly string[];
  label: string;
  value?: number | null;
  onPick: (value: number) => void;
}) {
  const values = Array.from({ length: props.to - props.from + 1 }, (_, i) => props.from + i);
  return (
    <div className="scale" role="group" aria-label={props.label}>
      <div className={values.length > 5 ? 'numbers long' : 'numbers'} onKeyDown={move}>
        {values.map((n) => (
          <button
            key={n}
            aria-pressed={props.value === undefined ? undefined : props.value === n}
            onClick={() => props.onPick(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="ends">
        <span>{props.ends[0]}</span>
        <span>{props.ends[1]}</span>
      </div>
    </div>
  );
}
