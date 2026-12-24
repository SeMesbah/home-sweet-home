/** What the time of day and the weather do to colours and light. The clear night is the drawing as it was. */

import type { Ambient } from '../pixels/light';
import { mix, type Colour } from '../pixels/picture';
import { leaf, type Colours5 } from './base';
import type { Outside, TimeOfDay } from '../mood';

export const CLEAR_NIGHT: Outside = { time: 'night', weather: 'clear' };

/** Hills and trees keep their full colour, so each time of day has its own. */
export interface Land {
  leaves: Colours5;
  edge: Colour;
  bark: Colour;
  /** The light side of a trunk. */
  barkLit: Colour;
  hill: Colour;
  hillTop: Colour;
  far: Colour;
  farTop: Colour;
  farTree: Colour;
  /** What trees far out fade into. */
  gloom: Colour;
  /** Under the trees next to the house. */
  shade: Colour;
  /** Wall, roof, window, its shine on the ground and two puffs of smoke. */
  cottage: readonly [Colour, Colour, Colour, Colour, Colour, Colour];
}

/** The colours of clouds from the lit top to the dark base. */
export type CloudColours = readonly [Colour, Colour, Colour, Colour];

/** Lying snow: sparkle, body, shade and its lower edge. `lit` is the same for what keeps its full colour. */
export interface SnowColours {
  onHouse: readonly [Colour, Colour, Colour];
  onLand: readonly [Colour, Colour, Colour];
}

export interface Look {
  outside: Outside;
  /** The clear night, drawn by its own code. */
  night: boolean;
  /** From the top down: [row, colour]. */
  sky: readonly (readonly [number, Colour])[];
  sun?: { x: number; y: number; r: number; rim: Colour; body: Colour; halo: readonly Colour[] };
  clouds?: { colours: CloudColours; kind: 'puffy' | 'streak' | 'bank'; share: number };
  land: Land;
  /** The chimney's smoke: rim and body. */
  smoke: readonly [Colour, Colour];
  snow?: SnowColours;
  /** The lamps out there and behind the panes seen from outside are on. */
  lanterns: boolean;
  light: {
    outdoors: Ambient;
    /** The cut open house and its walls. */
    house: Ambient;
    earth: Ambient;
    /** Strength of the lamps. */
    outdoorLamps: number;
    indoorLamps: number;
    fire: number;
    moon: number;
    /** What falls in through the windows. */
    window: { colour: Colour; power: number };
    /** The patch of sun on the floor. */
    beam: number;
  };
}

const NIGHT_LAND: Land = {
  leaves: leaf,
  edge: 0x080c1e,
  bark: 0x1c1424,
  barkLit: 0x6a4a50,
  hill: 0x232d5c,
  hillTop: 0x3d4c85,
  far: 0x293565,
  farTop: 0x384678,
  farTree: 0x1c2550,
  gloom: 0x0a1022,
  shade: 0x1e2752,
  cottage: [0x141a3a, 0x1a2146, 0xffc870, 0x8a6a58, 0x46528a, 0x3c4880],
};

const LANDS: Record<TimeOfDay, Land> = {
  night: NIGHT_LAND,
  day: {
    leaves: [0x1f5140, 0x2f7345, 0x4b964b, 0x78bb55, 0xb2dc6c],
    edge: 0x173a35,
    bark: 0x5e3c30,
    barkLit: 0xa87850,
    hill: 0x7cbf7c,
    hillTop: 0xb0dc8e,
    far: 0x92cbb4,
    farTop: 0xbce4cc,
    farTree: 0x579c70,
    gloom: 0x1f5a4c,
    shade: 0x5a9c60,
    cottage: [0xf0dcb8, 0xb85c4c, 0x5a7c94, 0x9ccf84, 0xe8f2f8, 0xd4e8f4],
  },
  dawn: {
    leaves: [0x2c3450, 0x3c4c5c, 0x566a64, 0x8c9470, 0xe0bc88],
    edge: 0x221f3a,
    bark: 0x40283a,
    barkLit: 0xb07868,
    hill: 0x8a78a4,
    hillTop: 0xd8a0a4,
    far: 0xb694b8,
    farTop: 0xf0bcb0,
    farTree: 0x6c6090,
    gloom: 0x3c3c60,
    shade: 0x66588c,
    cottage: [0x5c4a70, 0x7a4a66, 0xffd88c, 0xb88c94, 0xe0b8c4, 0xecc8c8],
  },
  sunset: {
    leaves: [0x1f1a38, 0x302a48, 0x4c4050, 0x82584e, 0xd88850],
    edge: 0x150e28,
    bark: 0x2c1828,
    barkLit: 0xb0604c,
    hill: 0x5c3870,
    hillTop: 0xc0606c,
    far: 0x8e4a7c,
    farTop: 0xf08868,
    farTree: 0x44295c,
    gloom: 0x241a40,
    shade: 0x482c5e,
    cottage: [0x3c2450, 0x502c54, 0xffd070, 0xa85c5c, 0x9c5c88, 0xb46c88],
  },
};

const landOf = (land: Land, change: (c: Colour) => Colour): Land => {
  const all = (list: readonly Colour[]) => list.map(change);
  const { leaves, cottage, ...plain } = land;
  const [wall, roof, pane, ...rest] = cottage;
  return {
    ...(Object.fromEntries(Object.entries(plain).map(([k, c]) => [k, change(c)])) as typeof plain),
    leaves: all(leaves) as unknown as Colours5,
    cottage: [change(wall), change(roof), pane, ...all(rest)] as unknown as Land['cottage'],
  };
};

/** [veil over the land, how thick] in rain and in snow. */
const RAIN_VEIL: Record<TimeOfDay, readonly [Colour, number]> = {
  day: [0x71848e, 0.42],
  dawn: [0x6c6e88, 0.45],
  sunset: [0x54506c, 0.4],
  night: [0x1a2140, 0.35],
};
const SNOW_LAND: Record<TimeOfDay, readonly [Colour, Colour, Colour, Colour, Colour]> = {
  // hill, its top, far hill, its top, veil over the trees
  day: [0xc4d4e6, 0xf4f8ff, 0xd2deec, 0xf0f5fc, 0x4c6c80],
  dawn: [0xb4a8d0, 0xfadcdc, 0xc8b4d4, 0xfae0dc, 0x4c4c74],
  sunset: [0x8468a0, 0xf4a898, 0xa878a4, 0xf8b8a0, 0x3c3058],
  night: [0x3c5088, 0x93abe0, 0x475c96, 0x7e97d0, 0x1c2c50],
};

function landFor({ time, weather }: Outside): Land {
  const land = LANDS[time];
  if (weather === 'clear') return land;
  if (weather === 'rain') {
    const [veil, much] = RAIN_VEIL[time];
    return landOf(land, (c) => mix(c, veil, much));
  }
  const [hill, hillTop, far, farTop, veil] = SNOW_LAND[time];
  return {
    ...landOf(land, (c) => mix(c, veil, 0.45)),
    ...{ hill, hillTop, far, farTop },
    farTree: mix(hill, veil, 0.6),
    shade: mix(hill, veil, 0.25),
  };
}

type Stops = Look['sky'];
const SKIES: Record<TimeOfDay, Record<Outside['weather'], Stops>> = {
  dawn: {
    clear: [
      [-300, 0x5a68ac],
      [0, 0x8c94d0],
      [70, 0xd0a4cc],
      [125, 0xf8b8b4],
      [170, 0xffd4a4],
      [215, 0xffe8b4],
    ],
    rain: [
      [-300, 0x5c6080],
      [0, 0x7c7e9c],
      [110, 0xa49cb0],
      [210, 0xccb8bc],
    ],
    snow: [
      [-300, 0x7c84b0],
      [0, 0x9ca0c8],
      [110, 0xccb8d4],
      [210, 0xf8d8d4],
    ],
  },
  day: {
    clear: [
      [-300, 0x2c78d0],
      [0, 0x4ca0ec],
      [110, 0x86ccf8],
      [215, 0xd4f0fa],
    ],
    rain: [
      [-300, 0x60748c],
      [0, 0x8094a8],
      [110, 0x9cafbe],
      [215, 0xbccad2],
    ],
    snow: [
      [-300, 0x7c98bc],
      [0, 0x94aecc],
      [110, 0xb4c8dc],
      [215, 0xdce6f0],
    ],
  },
  sunset: {
    clear: [
      [-300, 0x241c58],
      [0, 0x483484],
      [55, 0x86489c],
      [110, 0xd45c84],
      [155, 0xf88860],
      [205, 0xffc870],
    ],
    rain: [
      [-300, 0x383450],
      [0, 0x504a6c],
      [110, 0x7c6480],
      [210, 0xb4808c],
    ],
    snow: [
      [-300, 0x4c4480],
      [0, 0x685c98],
      [110, 0xac7ca4],
      [210, 0xf4b0a0],
    ],
  },
  night: {
    clear: [
      [-280, 0x04061a],
      [0, 0x0b0e2c],
      [229, 0x35477e],
    ],
    rain: [
      [-300, 0x0c1024],
      [0, 0x161c36],
      [215, 0x384464],
    ],
    snow: [
      [-300, 0x0a1238],
      [0, 0x15204e],
      [110, 0x2a3c78],
      [215, 0x5470ac],
    ],
  },
};

const SUNS: Partial<Record<TimeOfDay, Look['sun']>> = {
  day: {
    ...{ x: 58, y: 33, r: 13, rim: 0xffe27c, body: 0xfff8d4 },
    halo: [0x6cb8f0, 0x94d0f4, 0xc4e6ec],
  },
  dawn: {
    ...{ x: 33, y: 72, r: 14, rim: 0xffd890, body: 0xfff4cc },
    halo: [0xd8acc8, 0xecb8bc, 0xfccca8],
  },
  sunset: {
    ...{ x: 428, y: 78, r: 15, rim: 0xff9c50, body: 0xffd874 },
    halo: [0xa44c94, 0xc85888, 0xec7470],
  },
};

const CLOUDS: Record<TimeOfDay, Record<Outside['weather'], CloudColours>> = {
  day: {
    clear: [0xffffff, 0xf4faff, 0xd8ebfa, 0xb4d6f2],
    rain: [0xa4b2be, 0x94a4b2, 0x8494a4, 0x748698],
    snow: [0xe8eff6, 0xd4dfeb, 0xc0cfdf, 0xa8bcd2],
  },
  dawn: {
    clear: [0xfff0d4, 0xffd4c4, 0xf0b0bc, 0xc894c4],
    rain: [0xb8a8b8, 0xa094ac, 0x88809c, 0x747090],
    snow: [0xfce8e4, 0xe8d0dc, 0xccb8d4, 0xb0a4cc],
  },
  sunset: {
    clear: [0xffcc7c, 0xff9870, 0xd05c84, 0x7c4490],
    rain: [0xa07488, 0x80607c, 0x685470, 0x544864],
    snow: [0xfcc0a8, 0xd898ac, 0xa87ca8, 0x7c689c],
  },
  night: {
    clear: [0x465489, 0x3c4a7c, 0x2c3766, 0x2c3766],
    rain: [0x3c4866, 0x303a58, 0x262f4c, 0x1e2640],
    snow: [0x7084bc, 0x5468a4, 0x3e5088, 0x304074],
  },
};

/** `onHouse` as it is to look in the open; the lamps make it warmer. */
const SNOWS: Record<TimeOfDay, SnowColours> = {
  day: {
    onHouse: [0xffffff, 0xe6eefa, 0xacc0e0],
    onLand: [0xffffff, 0xecf3fc, 0xb4c8e0],
  },
  dawn: {
    onHouse: [0xfff4ee, 0xf0dce8, 0xb0a8d0],
    onLand: [0xfff4ec, 0xf0d8e4, 0xb0a4cc],
  },
  sunset: {
    onHouse: [0xffdcc4, 0xdcacc4, 0x9478b4],
    onLand: [0xffd8bc, 0xd8a4bc, 0x8c70ac],
  },
  night: {
    onHouse: [0xc4d4fc, 0x98a8e4, 0x6478bc],
    onLand: [0xc8d8ff, 0x93aae0, 0x5c74b4],
  },
};

type Light = Look['light'];
const LIGHTS: Record<TimeOfDay, Light> = {
  night: {
    outdoors: [0.55, 0.45, 0.62],
    house: [0.55, 0.45, 0.62],
    earth: [0.55, 0.45, 0.62],
    outdoorLamps: 1,
    indoorLamps: 1,
    fire: 1,
    moon: 1,
    window: { colour: 0, power: 0 },
    beam: 0,
  },
  day: {
    outdoors: [1.62, 1.6, 1.3],
    house: [1.1, 1.06, 1.04],
    earth: [1.35, 1.1, 0.8],
    outdoorLamps: 0,
    indoorLamps: 0.22,
    fire: 0.42,
    moon: 0,
    window: { colour: 0xfff0dc, power: 0.4 },
    beam: 0.85,
  },
  dawn: {
    outdoors: [1.28, 0.98, 1.02],
    house: [0.82, 0.68, 0.76],
    earth: [0.95, 0.75, 0.78],
    outdoorLamps: 0.6,
    indoorLamps: 0.68,
    fire: 0.85,
    moon: 0,
    window: { colour: 0xffc8b0, power: 0.55 },
    beam: 0.6,
  },
  sunset: {
    outdoors: [1.22, 0.78, 0.8],
    house: [0.76, 0.56, 0.62],
    earth: [0.9, 0.62, 0.7],
    outdoorLamps: 0.9,
    indoorLamps: 0.82,
    fire: 0.95,
    moon: 0,
    window: { colour: 0xff9858, power: 0.6 },
    beam: 0.65,
  },
};

const times = ([r, g, b]: Ambient, [x, y, z]: Ambient): Ambient => [r * x, g * y, b * z];

function lightFor({ time, weather }: Outside): Light {
  const light = LIGHTS[time];
  if (weather === 'clear') return light;
  if (weather === 'rain') {
    const grey: Ambient = time === 'night' ? [0.86, 0.96, 1.06] : [0.68, 0.74, 0.92];
    return {
      ...light,
      outdoors: times(light.outdoors, grey),
      house: times(light.house, time === 'night' ? [1, 1, 1] : [0.8, 0.82, 0.96]),
      earth: times(light.earth, grey),
      indoorLamps: Math.min(1, light.indoorLamps + 0.28),
      fire: Math.min(1, light.fire + 0.2),
      moon: 0,
      window: { colour: time === 'night' ? 0x6078b0 : 0xb8ccdc, power: 0.34 },
      beam: 0,
    };
  }
  const pale: Ambient = time === 'night' ? [1.09, 1.45, 1.42] : [0.74, 0.82, 1.06];
  return {
    ...light,
    outdoors: times(light.outdoors, pale),
    house: times(light.house, time === 'night' ? [1, 1.04, 1.1] : [0.86, 0.88, 1.02]),
    earth: times(light.earth, pale),
    indoorLamps: Math.min(1, light.indoorLamps + 0.24),
    fire: Math.min(1, light.fire + 0.2),
    moon: time === 'night' ? 0.5 : 0,
    window: { colour: time === 'night' ? 0x7c9cf0 : 0xdce8f8, power: 0.42 },
    beam: 0,
  };
}

const SMOKES: Record<TimeOfDay, Look['smoke']> = {
  night: [0x474f82, 0x6b73a4],
  day: [0xd0e0ec, 0xf0f6fa],
  dawn: [0xb49cc0, 0xe4c4cc],
  sunset: [0x744c84, 0xb87c90],
};

/** What has to be painted so that it looks like the colour wanted once the light is on it. */
function snowFor(time: TimeOfDay, [r, g, b]: Ambient): SnowColours {
  const { onHouse, onLand } = SNOWS[time];
  const part = (v: number, light: number) => Math.min(255, Math.round(v / light));
  const unlit = (c: Colour) =>
    (part(c >> 16, r) << 16) | (part((c >> 8) & 255, g) << 8) | part(c & 255, b);
  return { onHouse: onHouse.map(unlit) as unknown as SnowColours['onHouse'], onLand };
}

export function lookFor(outside: Outside): Look {
  const { time, weather } = outside;
  const night = time === 'night' && weather === 'clear';
  const light = lightFor(outside);
  const sky = SKIES[time][weather];
  const sun = weather === 'clear' ? SUNS[time] : undefined;
  const thin = weather === 'clear' ? 0 : 0.3;
  const [rim, body] = SMOKES[time];
  const behind = sky[1]?.[1] ?? 0;
  return {
    outside,
    night,
    sky,
    ...(sun && { sun }),
    ...(!night && {
      clouds: {
        colours: CLOUDS[time][weather],
        kind: weather !== 'clear' ? 'bank' : time === 'day' ? 'puffy' : 'streak',
        share: weather === 'clear' ? 0.62 : 0.85,
      },
    }),
    land: landFor(outside),
    smoke: [mix(rim, behind, thin), mix(body, behind, thin)],
    ...(weather === 'snow' && { snow: snowFor(time, light.outdoors) }),
    lanterns: time !== 'day',
    light,
  };
}

export const NIGHT_LOOK: Look = lookFor(CLEAR_NIGHT);

/** The colour of the sky at a height, without dithering. For what is seen through the windows. */
export function skyAt({ sky }: Look, y: number): Colour {
  const below = sky.findIndex(([row]) => row >= y);
  const [y1, c1] = sky[below < 0 ? sky.length - 1 : below] as readonly [number, Colour];
  const [y0, c0] = sky[Math.max(0, (below < 0 ? sky.length : below) - 1)] as (typeof sky)[number];
  return y1 === y0 ? c1 : mix(c0, c1, Math.max(0, Math.min(1, (y - y0) / (y1 - y0))));
}
