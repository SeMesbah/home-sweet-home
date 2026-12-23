/** Says why the room stands still when the computer asks for less movement. */
import { useCallback, useSyncExternalStore } from 'react';
import type { Nook } from '../app/nook';
import type { Settings } from '../data/db';
import { LESS_MOTION } from './Room';
import { text } from './strings';

export function useLessMotion(host: Window): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const query = host.matchMedia(LESS_MOTION);
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    [host],
  );
  return useSyncExternalStore(subscribe, () => host.matchMedia(LESS_MOTION).matches);
}

export function MovementLine(props: { nook: Nook; motion: Settings['motion']; host: Window }) {
  const lessMotion = useLessMotion(props.host);
  if (props.motion !== 'system' || !lessMotion) return null;
  return (
    <p className="movement">
      {text.lessMotion}{' '}
      <button className="link" onClick={() => props.nook.change({ motion: 'on' })}>
        {text.letItMove}
      </button>
    </p>
  );
}
