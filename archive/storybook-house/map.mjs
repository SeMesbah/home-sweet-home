// Numbers for walking, taken from the plan and the rooms.
import { atticCeil, DOORS, FLOORS, LADDERS, ROOMS, STAIR } from './base.mjs';
import { headroom, PERSON } from './proof.mjs';
import { stairX } from './stair.mjs';
const half = PERSON.w / 2;
/** Range for the middle of a person: from wall to wall, in the attic only as far as the roof is high enough. */
function walk(name) { const { x0, x1 } = ROOMS[name]; let a = x0 + half, b = x1 - half; if (name === 'attic') { while (headroom(a, name) < PERSON.h) a++; while (headroom(b, name) < PERSON.h) b--; } return [a, b]; }
export function buildMap(places, lights) {
  const rooms = Object.keys(ROOMS).map((name) => { const w = walk(name); return { name, walkX: w, feetY: ROOMS[name].feet, ceilingY: name === 'attic' ? atticCeil(240) : name === 'balcony' ? null : ROOMS[name].ceil, headroom: name === 'balcony' ? null : headroom(name === 'attic' ? 240 : Math.round((w[0] + w[1]) / 2), name), ...(name === 'attic' ? { ceilingAt: Object.fromEntries([150, 170, 190, 210, 240, 270, 290, 310, 330].map((x) => [x, atticCeil(x)])), headroomAtEnds: w.map((x) => headroom(x, name)), walkXWith44: (() => { let [a, b] = w; while (headroom(a, name) < 44) a++; while (headroom(b, name) < 44) b--; return [a, b]; })() } : {}) }; });
  return {
    note: 'Picture pixels, 480 x 270. walkX is the range for the middle of a person of 16 x 36. feetY is the line under the feet. Neighbouring rooms with a doorway can be walked without a stop.',
    person: PERSON, rooms, groundWalkX: [walk('music')[0], walk('computer')[1]], floors: FLOORS,
    doorways: DOORS.map((d) => ({ between: [d.from, d.to], x: [d.x0, d.x1], topY: d.top, feetY: d.feet, height: d.feet - d.top, width: d.x1 - d.x0 })),
    ladders: Object.values(LADDERS).map((l) => ({ kind: 'ladder', between: [l.from, l.to], x: l.x + (l.w >> 1), width: l.w, fromY: l.y0, toY: l.y1 })),
    stairs: [{ kind: 'stair', between: [STAIR.from, STAIR.to], fromX: STAIR.footX, fromY: STAIR.y0, toX: STAIR.topX, toY: STAIR.y1, hatchX: STAIR.hatch, middle: [Math.round(stairX(150)), 150] }],
    lamps: lights.filter((l) => l.bloom).map(({ room, name, x, y, glow, color }) => ({ room, name, x, y, colour: glow ?? color })),
    places,
  };
}
