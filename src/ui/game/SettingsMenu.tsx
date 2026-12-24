/** SETTINGS: five tabs in the same frame as the menu. Every change applies at once. */
import type { KeyboardEvent, ReactNode } from 'react';
import { inApp } from '../../app/host';
import type { Nook, NookState } from '../../app/nook';
import { TIME_SETTINGS, WEATHER_SETTINGS } from '../../data/db';
import { canFloat } from '../../pip/floatingWindow';
import { MovementLine, useLessMotion } from '../Movement';
import { text } from '../strings';
import { Check, Choices } from './controls';
import { Frame } from './Frame';
import { Icon, type IconName } from './icons';
import { usePhone } from './phone';
import { SoundSettings } from './SoundSettings';

type Props = { nook: Nook; state: NookState };

const RHYTHMS = ['classic', 'deep', 'custom'] as const;
const CUSTOM_LIMITS = { focus: 180, rest: 60, longRest: 60 } as const;
const MOTIONS = ['on', 'still'] as const;

function RhythmSettings({ nook, state: { settings } }: Props) {
  return (
    <>
      <Choices
        legend={text.rhythm}
        name="rhythm"
        options={RHYTHMS}
        labels={text.rhythms}
        value={settings.rhythm}
        onPick={(rhythm) => nook.change({ rhythm })}
        note={text.rhythmNote}
      />
      {settings.rhythm === 'custom' && (
        <div className="custom">
          {(['focus', 'rest', 'longRest'] as const).map((key) => (
            <label key={key}>
              <span>{text.custom[key]}</span>
              <input
                type="number"
                min="1"
                max={CUSTOM_LIMITS[key]}
                value={settings.custom[key]}
                onChange={(e) => {
                  const typed = Math.round(Number(e.target.value)) || 1;
                  const minutes = Math.min(CUSTOM_LIMITS[key], Math.max(1, typed));
                  nook.change({ custom: { ...settings.custom, [key]: minutes } });
                }}
              />
            </label>
          ))}
        </div>
      )}
    </>
  );
}

function RoomSettings({ nook, state: { settings } }: Props) {
  // Until one is chosen, the room does what the device asks for.
  const unchosen = useLessMotion(window) ? 'still' : 'on';
  return (
    <>
      <Choices
        legend={text.timeOfDay}
        name="timeOfDay"
        options={TIME_SETTINGS}
        labels={text.timesOfDay}
        value={settings.timeOfDay}
        onPick={(timeOfDay) => nook.change({ timeOfDay })}
      />
      <Choices
        legend={text.weather}
        name="weather"
        options={WEATHER_SETTINGS}
        labels={text.weathers}
        value={settings.weather}
        onPick={(weather) => nook.change({ weather })}
        note={text.weatherNote}
      />
      <Choices
        legend={text.motion}
        name="motion"
        options={MOTIONS}
        labels={text.motions}
        value={settings.motion === 'system' ? unchosen : settings.motion}
        onPick={(motion) => nook.change({ motion })}
      />
      <MovementLine nook={nook} motion={settings.motion} host={window} />
    </>
  );
}

function CheckInSettings({ nook, state }: Props) {
  return (
    <div>
      <Check
        label={text.checkIns}
        checked={state.settings.checkIns}
        onChange={(checkIns) => nook.change({ checkIns })}
      />
      <p className="note">{text.checkInsNote}</p>
    </div>
  );
}

function AlertSettings({ nook, state: { settings, alerts } }: Props) {
  const phone = usePhone();
  return (
    <>
      {alerts === 'default' && (
        <button onClick={() => void nook.allowAlerts()}>{text.alertsAsk}</button>
      )}
      {alerts === 'granted' && <p>{text.alertsOn}</p>}
      {alerts === 'denied' && <p>{text.alertsBlocked}</p>}
      {canFloat() ? (
        <Check
          label={text.floatOnStart}
          checked={settings.floatOnStart}
          onChange={(floatOnStart) => nook.change({ floatOnStart })}
        />
      ) : (
        // On phones nobody misses it, and an app is no browser: there is nothing to explain.
        !phone && !inApp() && <p>{text.noFloat}</p>
      )}
    </>
  );
}

export type SettingsTab = keyof typeof text.tabs;

interface Tab {
  id: SettingsTab;
  icon: IconName;
  Content: (props: Props) => ReactNode;
}

const SOUND: Tab = { id: 'sound', icon: 'note', Content: SoundSettings };
const TABS: Tab[] = [
  SOUND,
  { id: 'rhythm', icon: 'hourglass', Content: RhythmSettings },
  { id: 'room', icon: 'house', Content: RoomSettings },
  { id: 'checkIns', icon: 'bubble', Content: CheckInSettings },
  { id: 'alerts', icon: 'bell', Content: AlertSettings },
];

/** Both directions work, because the tabs stand in a row in narrow windows. */
const STEPS: Record<string, (at: number) => number> = {
  ArrowDown: (at) => at + 1,
  ArrowRight: (at) => at + 1,
  ArrowUp: (at) => at - 1,
  ArrowLeft: (at) => at - 1,
  Home: () => 0,
  End: () => -1,
};

interface SettingsMenuProps extends Props {
  calm: boolean;
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  onClose: () => void;
}

export function SettingsMenu({ nook, state, calm, tab, onTab, onClose }: SettingsMenuProps) {
  const { icon: emblem, Content } = TABS.find(({ id }) => id === tab) ?? SOUND;

  const onKeyDown = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const next = TABS.at(step(TABS.findIndex(({ id }) => id === tab)) % TABS.length);
    if (!next) return;
    onTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <Frame label={text.settings} className="settings-menu" calm={calm} onClose={onClose}>
      <div className="tabs" role="tablist" aria-label={text.settings} onKeyDown={onKeyDown}>
        {TABS.map(({ id, icon }) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls="tab-content"
            tabIndex={tab === id ? 0 : -1}
            data-first={tab === id || undefined}
            onClick={() => onTab(id)}
          >
            <Icon name={icon} />
            <span>{text.tabs[id]}</span>
          </button>
        ))}
      </div>
      {tab !== 'sound' && (
        <div className="emblem">
          <Icon name={emblem} />
        </div>
      )}
      {/* A new key, so that every tab starts at its top. */}
      <div key={tab} id="tab-content" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        <Content nook={nook} state={state} />
      </div>
      <button className="close" aria-label={text.close} onClick={onClose}>
        <Icon name="cross" />
        <span>{text.close}</span>
      </button>
    </Frame>
  );
}
