/**
 * How much of the room is shown, and how large. One pixel of the drawing always covers a whole
 * number of screen pixels, so the art stays sharp in every window. Pure, so it can be tested.
 */

/** The drawn picture of the house. A view may reach beyond it, where sky and earth go on. */
export const WORLD = { width: 480, height: 270 };

/** 'page' is the whole house and leaves earth free for the timer. 'close' is one room. */
export type Framing = 'page' | 'close';

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What always fits into the view. Everything that matters is drawn inside. Close: the hall. */
export const CORE: Record<Framing, Area> = {
  page: { x: 28, y: 6, width: 424, height: 214 },
  // from wall to wall; twice as large in the floating window at 125%, which is 400 pixels wide
  close: { x: 140, y: 100, width: 200, height: 112 },
};

/**
 * A page that is only a little too narrow for the next larger scale shows less at the sides: only
 * the bridge and, at the narrowest, a few pixels of the outer walls are cut, never a place where
 * someone sits or stands. `centre` is the middle between those walls. `rows` keeps enough earth
 * under the floor, so that the timer bar stays below the couple.
 */
const NARROW = { width: 400, centre: 242, rows: 340 };

/** The lowest row a very low window shows: the floor and the boards under it. */
const BELOW_FLOOR = 220;

/** The row under the feet of the couple. Nothing of the page may lie above it there. */
const FEET = 212;
/**
 * A low phone may lose this much of the picture at the top, the tip of the roof and the chimney,
 * so that the house can stay large. If more would be cut, the house gets smaller instead.
 */
const ROOF_CUT = 26;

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

/**
 * `room`: another room than the hall, for the close view. `foot`: the height that phones need for
 * the timer under the feet of the couple, in the same pixels as the size.
 */
export function viewFor(
  deviceWidth: number,
  deviceHeight: number,
  framing: Framing,
  room?: Area,
  foot = 0,
): View {
  const core = room ?? CORE[framing];
  const lowest = room ? room.y + room.height : BELOW_FLOOR;
  const fits = Math.min(deviceWidth / core.width, deviceHeight / core.height);
  const whole = Math.max(1, Math.floor(fits));
  const narrow =
    framing === 'page' &&
    deviceWidth / (whole + 1) >= NARROW.width &&
    deviceHeight / (whole + 1) >= NARROW.rows;
  /** The first row of the picture that leaves the foot free. */
  const above = (scale: number) => Math.ceil(FEET + foot / scale - deviceHeight / scale);
  const smaller = foot > 0 && whole > 1 && above(whole) > ROOF_CUT;
  const scale = narrow ? whole + 1 : smaller ? whole - 1 : whole;
  const centre = narrow ? NARROW.centre : core.x + core.width / 2;
  const width = Math.max(1, Math.ceil(deviceWidth / scale));
  const height = Math.max(1, Math.ceil(deviceHeight / scale));
  // A window too low for the core loses the roof, never the floor the couple sit on.
  const usual =
    height < core.height ? lowest - height : Math.round(core.y + (core.height - height) * ABOVE);
  return {
    scale,
    width,
    height,
    left: Math.round(centre - width / 2),
    top: foot > 0 ? Math.max(usual, above(scale)) : usual,
  };
}
