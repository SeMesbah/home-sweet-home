/** Where things stand on the floor, in the metres of the hall: x goes right, z towards the viewer. */
export interface Point {
  x: number;
  z: number;
}

/** A place to be. `from` is the free floor beside it: furniture is entered and left from there. */
export interface Spot {
  x: number;
  z: number;
  /** Height of the seat, or 0 on the floor. */
  y: number;
  /** Which way to look: 0 is towards the viewer, positive turns to the right. */
  face: number;
  from: Point;
}

const spot = (x: number, z: number, face: number, y = 0, from: Point = { x, z }): Spot => ({
  x,
  z,
  y,
  face,
  from,
});

/** Where the viewer's eye is and what it looks at. */
export const CAMERA = { x: -0.5, y: 3.1, z: 8.2, at: { x: 0, y: 3.75, z: -4 }, fov: 50 };

export const ARMCHAIRS = {
  green: { x: -2.55, z: -0.3, turn: 0.55 },
  blue: { x: 2.35, z: -0.5, turn: -0.5 },
};
export const SOFA = { x: 0, z: -0.58, halfWidth: 0.92, seat: 0.46 };
export const CUSHION = { x: -1.22, z: 0.45 };
export const KETTLE_STAND = { x: 1.75, z: -5.2, height: 0.62 };
export const TEA_TABLE = { x: 0, z: 0.35, top: 0.62 };

const inChair = ({ x, z, turn }: (typeof ARMCHAIRS)['green']) => {
  const ahead = (d: number) => ({ x: x + Math.sin(turn) * d, z: z + Math.cos(turn) * d });
  const seat = ahead(0.02);
  return spot(seat.x, seat.z, turn, 0.78, ahead(1.2));
};

/** On the lap of whoever sits in a chair. The cat jumps up from the side, not from where their feet are. */
const onLap = ({ turn, x, z }: (typeof ARMCHAIRS)['green'], side: 1 | -1) =>
  spot(x + Math.sin(turn) * 0.4, z + Math.cos(turn) * 0.4, turn, 0.98, {
    x: x + Math.sin(turn + side * 0.65) * 1.15,
    z: z + Math.cos(turn + side * 0.65) * 1.15,
  });

export const SPOTS = {
  greenChair: inChair(ARMCHAIRS.green),
  blueChair: inChair(ARMCHAIRS.blue),
  greenLap: onLap(ARMCHAIRS.green, 1),
  blueLap: onLap(ARMCHAIRS.blue, -1),
  besideGreen: spot(-1.35, -0.05, -1.5),
  besideBlue: spot(1.3, -0.1, 1.9),
  sofaLeft: spot(-0.48, SOFA.z, 0.12, SOFA.seat, { x: -1.22, z: -0.75 }),
  sofaRight: spot(0.48, SOFA.z, -0.12, SOFA.seat, { x: 1.22, z: -0.75 }),
  sofaMiddle: spot(0, SOFA.z + 0.08, 0, SOFA.seat, { x: 0, z: -1.35 }),
  sofaLapLeft: spot(-0.48, SOFA.z + 0.34, 0, 0.62, { x: -0.48, z: -1.35 }),
  cushion: spot(CUSHION.x, CUSHION.z, Math.PI / 2, 0.1, { x: -1.35, z: 1.05 }),
  cushionRight: spot(1.2, CUSHION.z, -Math.PI / 2, 0.1, { x: 1.3, z: 1.1 }),
  onBook: spot(-0.3, 0.42, 0.5, 0.64, { x: -0.3, z: 1.15 }),
  brew: spot(1.05, -4.95, 1.85),
  kettle: spot(1.05, -4.95, 1.85),
  shelfLeft: spot(-2.45, -5.75, Math.PI),
  shelfRight: spot(3.4, -5.65, Math.PI),
  shelfCat: spot(-1.95, -4.85, 2.6),
  /** Up on the rungs, where the chair in front does not hide the climber. */
  ladder: spot(-4.5, -5.4, 2.4, 1.45, { x: -4.5, z: -4.7 }),
  globe: spot(-5.15, -1.8, -2.2),
  windowLeft: spot(-2.3, -4.6, 2.75),
  windowRight: spot(-1.65, -4.5, 2.85),
  /** Open floor by the stairs: nothing in front, feet inside the picture, the fire left in sight. */
  meetLeft: spot(3.4, 0, Math.PI / 2),
  meetRight: spot(4.1, 0, -Math.PI / 2),
  /** The cat's places are all in plain sight: not behind the sofa or an armchair. */
  playCat: spot(2.1, 0.7, -1.9),
  rugLeft: spot(-3.4, 0.55, 0.7),
  rugRight: spot(-1.3, -3.4, 1.1),
  hearth: spot(-0.5, -4.9, 1.3),
  byLamp: spot(-3.9, 0.6, 0.9),
  leftOfFire: spot(-1.5, -4.3, 0.6),
  rightOfFire: spot(1.55, -3.3, -0.9),
  outLeft: spot(-6.9, 1.7, -1.6),
  outRight: spot(5.9, 1.7, 1.6),
} satisfies Record<string, Spot>;

export type SpotName = keyof typeof SPOTS;
