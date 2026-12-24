/** The controls of the game menus. They look like a game and stay real form fields. */
import { useRef, type CSSProperties } from 'react';
import type { Nook, NookState } from '../../app/nook';
import { text } from '../strings';
import { useTurnedSlider } from './phone';

export function Slider(props: {
  label: string;
  className: string;
  /** From 0 to 1. */
  value: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(props.value * 100);
  const slider = useRef<HTMLInputElement>(null);
  useTurnedSlider(slider, (share) =>
    props.onChange((Math.round((share * 100) / props.step) * props.step) / 100),
  );
  return (
    <label className={props.className}>
      <span>{props.label}</span>
      <input
        ref={slider}
        type="range"
        min="0"
        max="100"
        step={props.step}
        value={percent}
        // How far the track is filled. React sets it as a property, so the page rules allow it.
        style={{ '--fill': `${percent}%` } as CSSProperties}
        onChange={(e) => props.onChange(Number(e.target.value) / 100)}
      />
    </label>
  );
}

export function Volume({ nook, state }: { nook: Nook; state: NookState }) {
  return (
    <Slider
      label={text.volume}
      className="volume"
      step={1}
      value={state.settings.volume}
      onChange={(volume) => nook.change({ volume })}
    />
  );
}

export function Check(props: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <span>{props.label}</span>
    </label>
  );
}

export function Choices<T extends string>(props: {
  legend: string;
  name: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onPick: (value: T) => void;
  note?: string;
}) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="choices">
        {props.options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={props.name}
              checked={props.value === option}
              onChange={() => props.onPick(option)}
            />
            <span>{props.labels[option]}</span>
          </label>
        ))}
      </div>
      {props.note && <p className="note">{props.note}</p>}
    </fieldset>
  );
}
