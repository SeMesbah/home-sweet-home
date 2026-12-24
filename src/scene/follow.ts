/** Which room the floating window shows, and when it moves on. Pure, so it can be tested. */

import { CHANGE_STEP_MS, CHANGE_STEPS } from './air';
import { ROOM_FRAMES } from './house/map';
import type { LifePicture, RoomName } from './life/picture';
import type { SceneState } from './mood';
import { viewFor, type View } from './view';

/** One room is shown for at least this long. */
export const LINGER_MS = 20_000;

export interface Shot {
  room: RoomName;
  /** While it fades: the room before, and how far the new one has come, from 0 to 1. */
  before?: RoomName | undefined;
  share: number;
  /** For how long this stays. */
  holdMs: number;
}

/**
 * The hall, or the room where both are. It only goes where they stay for a while, and once there it
 * stays until one of them leaves. Focus and guided breathing always bring it back to the hall.
 */
export class Follow {
  private room: RoomName = 'hall';
  private before: RoomName | undefined;
  private since = -Infinity;

  at(
    { mood, breath, calm }: Pick<SceneState, 'mood' | 'breath' | 'calm'>,
    together: LifePicture['together'],
    now: number,
  ): Shot {
    const home = mood === 'focus' || breath !== undefined;
    const goes = together && (together.long || together.room === this.room);
    const wanted = !home && goes ? together.room : 'hall';
    if (wanted !== this.room && (home || now - this.since >= LINGER_MS)) {
      this.before = this.room;
      this.room = wanted;
      this.since = now;
    }
    const step = Math.floor((now - this.since) / CHANGE_STEP_MS) + 1;
    if (calm || step >= CHANGE_STEPS) this.before = undefined;
    const { room, before } = this;
    if (!before) return { room, share: 1, holdMs: Infinity };
    const holdMs = CHANGE_STEP_MS - ((now - this.since) % CHANGE_STEP_MS);
    return { room, before, share: step / CHANGE_STEPS, holdMs };
  }
}

/** The view of one room in the floating window. Small rooms are drawn larger than the hall. */
export function viewOfRoom(deviceWidth: number, deviceHeight: number, room: RoomName): View {
  const { left, top, width, height } = ROOM_FRAMES[room];
  const area = room === 'hall' ? undefined : { x: left, y: top, width, height };
  return viewFor(deviceWidth, deviceHeight, 'close', area);
}
