/**
 * How much of the room is shown, and how large. One pixel of the drawing always covers a whole
 * number of screen pixels, so the art stays sharp in every window. Pure, so it can be tested.
 */

/** The drawn room. A view may reach beyond it, where the floor, the wall and the dark go on. */
export const WORLD = { width: 640, height: 360 };

/** 'page' fills the browser and leaves floor free for the timer. 'close' is for the floating window. */
export type Framing = 'page' | 'close';

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What always fits into the view. Everything that matters is drawn inside. */
export const CORE: Record<Framing, Area> = {
  page: { x: 128, y: 56, width: 384, height: 216 },
  close: { x: 240, y: 132, width: 160, height: 72 },
};

/** Share of the spare height that goes above the core. The rest is floor, under the timer. */
const ABOVE = 0.35;

export interface View {
  /** Screen pixels for each pixel of the drawing. */
  scale: number;
  /** Size of the view in pixels of the drawing. */
  width: number;
  height: number;
  /** Which point of the room is at the top left. May be negative. */
  left: number;
  top: number;
}

export function viewFor(deviceWidth: number, deviceHeight: number, framing: Framing): View {
  const core = CORE[framing];
  const fits = Math.min(deviceWidth / core.width, deviceHeight / core.height);
  const scale = Math.max(1, Math.floor(fits));
  const width = Math.max(1, Math.ceil(deviceWidth / scale));
  const height = Math.max(1, Math.ceil(deviceHeight / scale));
  return {
    scale,
    width,
    height,
    left: Math.round(core.x + (core.width - width) / 2),
    top: Math.round(core.y + (core.height - height) * ABOVE),
  };
}

/** Things in the room that open a menu, in pixels of the room. */
export const HOTSPOTS: Record<'sound' | 'lookingBack', Area> = {
  sound: { x: 136, y: 132, width: 44, height: 64 },
  lookingBack: { x: 456, y: 128, width: 44, height: 68 },
};
