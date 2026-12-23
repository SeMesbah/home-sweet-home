/**
 * How much of the room is shown, and how large. One pixel of the drawing always covers a whole
 * number of screen pixels, so the art stays sharp in every window. Pure, so it can be tested.
 */

/** The drawn picture of the house. A view may reach beyond it, where sky and earth go on. */
export const WORLD = { width: 480, height: 270 };

/** 'page' is the whole house and leaves earth free for the timer. 'close' is the hall alone. */
export type Framing = 'page' | 'close';

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What always fits into the view. Everything that matters is drawn inside. */
export const CORE: Record<Framing, Area> = {
  page: { x: 28, y: 6, width: 424, height: 214 },
  close: { x: 138, y: 100, width: 204, height: 112 },
};

/** The lowest row a very low window shows: the floor and the boards under it. */
const BELOW_FLOOR = 220;

/** Share of the spare height that goes above the core. The rest is earth, under the timer. */
const ABOVE = 0.35;

export interface View {
  /** Screen pixels for each pixel of the drawing. */
  scale: number;
  /** Size of the view in pixels of the drawing. */
  width: number;
  height: number;
  /** Which point of the picture is at the top left. May be negative. */
  left: number;
  top: number;
}

export function viewFor(deviceWidth: number, deviceHeight: number, framing: Framing): View {
  const core = CORE[framing];
  const fits = Math.min(deviceWidth / core.width, deviceHeight / core.height);
  const scale = Math.max(1, Math.floor(fits));
  const width = Math.max(1, Math.ceil(deviceWidth / scale));
  const height = Math.max(1, Math.ceil(deviceHeight / scale));
  // A window too low for the core loses the roof, never the floor the couple sit on.
  const top =
    height < core.height
      ? BELOW_FLOOR - height
      : Math.round(core.y + (core.height - height) * ABOVE);
  return {
    scale,
    width,
    height,
    left: Math.round(core.x + (core.width - width) / 2),
    top,
  };
}
