/** The sound tab: the volume, and one sound for focus and one for rest. */
import { Fragment } from 'react';
import type { Nook, NookState } from '../../app/nook';
import {
  CHANNELS,
  FIRES,
  FOCUS_PRESET_IDS,
  FOCUS_PRESETS,
  RAINS,
  REST_PRESET_IDS,
  REST_PRESETS,
  SONGS,
  type Mix,
  type MixChoice,
  type Mood,
} from '../../audio/mix';
import { text } from '../strings';
import { Check, Choices, Slider, Volume } from './controls';

const NOISES = ['brown', 'pink', 'white'] as const;

type Props = { nook: Nook; state: NookState };

function SoundPicker<P extends keyof typeof text.presets>(
  props: Props & {
    mood: Mood;
    legend: string;
    ids: readonly P[];
    presets: Record<P, Mix>;
    choice: MixChoice<P>;
    onChange: (choice: MixChoice<P>) => void;
  },
) {
  const { nook, state, mood, choice, onChange } = props;
  const listening = state.listening === mood;
  const custom = (change: Partial<Mix>) => onChange({ ...choice, ...change, preset: 'custom' });
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="choices">
        {props.ids.map((id) => (
          <label key={id}>
            <input
              type="radio"
              name={mood}
              checked={choice.preset === id}
              // The pulse is a separate switch, so a new preset keeps it.
              onChange={() => onChange({ ...props.presets[id], pulse: choice.pulse, preset: id })}
            />
            <span>{text.presets[id]}</span>
          </label>
        ))}
        {choice.preset === 'custom' && <span className="custom-mix">{text.presets.custom}</span>}
      </div>
      <div className="about">
        <p className="note">{text.presetNotes[choice.preset as P | 'custom']}</p>
        {state.view.timer.phase === 'idle' && (
          <button className="listen" aria-pressed={listening} onClick={() => nook.listen(mood)}>
            {listening ? text.listenStop : text.listen}
          </button>
        )}
      </div>
      <details className="mix">
        <summary>{text.adjust}</summary>
        {CHANNELS.map((channel) => (
          <Fragment key={channel}>
            <Slider
              className="slider"
              label={text.channels[channel]}
              step={5}
              value={choice.levels[channel]}
              onChange={(level) => custom({ levels: { ...choice.levels, [channel]: level } })}
            />
            {channel === 'songs' && (
              <>
                <Choices
                  legend={text.songKind}
                  name={`${mood}-songs`}
                  options={SONGS}
                  labels={text.songKinds}
                  value={choice.songKind}
                  onPick={(songKind) => custom({ songKind })}
                />
                <p className="note">{text.songsNote}</p>
              </>
            )}
            {channel === 'rain' && (
              <Choices
                legend={text.rainKind}
                name={`${mood}-rain`}
                options={RAINS}
                labels={text.rainKinds}
                value={choice.rainKind}
                onPick={(rainKind) => custom({ rainKind })}
              />
            )}
            {channel === 'fire' && (
              <Choices
                legend={text.fireKind}
                name={`${mood}-fire`}
                options={FIRES}
                labels={text.fireKinds}
                value={choice.fireKind}
                onPick={(fireKind) => custom({ fireKind })}
              />
            )}
          </Fragment>
        ))}
        <Choices
          legend={text.noiseKind}
          name={`${mood}-noise`}
          options={NOISES}
          labels={text.noiseKinds}
          value={choice.noise}
          onPick={(noise) => custom({ noise })}
          note={text.noiseNotes[choice.noise]}
        />
        {mood === 'focus' && (
          <div>
            <Check
              label={text.pulse}
              checked={choice.pulse}
              onChange={(pulse) => onChange({ ...choice, pulse })}
            />
            <p className="note">{text.pulseNote}</p>
          </div>
        )}
      </details>
    </fieldset>
  );
}

export function SoundSettings({ nook, state }: Props) {
  const { settings } = state;
  return (
    <>
      <div>
        <Volume nook={nook} state={state} />
        <p className="note">{text.volumeTip}</p>
      </div>
      <SoundPicker
        nook={nook}
        state={state}
        mood="focus"
        legend={text.focusSound}
        ids={FOCUS_PRESET_IDS}
        presets={FOCUS_PRESETS}
        choice={settings.focusMix}
        onChange={(focusMix) => nook.change({ focusMix })}
      />
      <SoundPicker
        nook={nook}
        state={state}
        mood="rest"
        legend={text.breakSound}
        ids={REST_PRESET_IDS}
        presets={REST_PRESETS}
        choice={settings.breakMix}
        onChange={(breakMix) => nook.change({ breakMix })}
      />
    </>
  );
}
